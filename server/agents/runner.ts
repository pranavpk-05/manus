import { createHash } from "crypto";
import { ManusApiError, agentConfigured, createTask, getTask, listMessages, stopTask, type TaskEvent } from "./manusClient";

/**
 * Background job manager for Manus agent tasks.
 *
 * A tRPC call only creates the task and returns a job id; polling happens here
 * so SPEAK, SHOW, RESPOND and LEARN stay responsive while the agent works.
 * Results are cached in memory for a day so repeated requests do not spend
 * credits twice. Jobs are per-process; a restart forgets running jobs (the
 * Manus task itself still exists and can be opened from its task_url).
 */

export type AgentKind = "lesson" | "pack" | "shortcuts";
export type AgentJobStatus = "running" | "waiting" | "done" | "error" | "cancelled";

export interface AgentJob {
  id: string;
  kind: AgentKind;
  status: AgentJobStatus;
  createdAt: number;
  updatedAt: number;
  taskUrl?: string;
  result?: unknown;
  error?: string;
  errorCode?: string;
  cached?: boolean;
}

interface InternalJob extends AgentJob {
  taskId?: string;
  cancelRequested?: boolean;
  deadline: number;
}

const POLL_INTERVAL_MS = Number(process.env.MANUS_AGENT_POLL_MS ?? 4000);
const MAX_JOB_MS = Number(process.env.MANUS_AGENT_TIMEOUT_MS ?? 8 * 60_000);
const CACHE_TTL_MS = 24 * 60 * 60_000;
const CACHE_LIMIT = 60;
const JOB_RETENTION_MS = 3 * 60 * 60_000;
const DAILY_LIMIT = Math.max(1, Number(process.env.MANUS_AGENT_DAILY_TASKS ?? 6));

const jobs = new Map<string, InternalJob>();
const cache = new Map<string, { at: number; result: unknown }>();
let daily = { day: new Date().toDateString(), count: 0 };

function today(): string {
  return new Date().toDateString();
}

function usedToday(): number {
  if (daily.day !== today()) daily = { day: today(), count: 0 };
  return daily.count;
}

function prune(): void {
  const now = Date.now();
  for (const [id, job] of jobs) {
    if (now - job.updatedAt > JOB_RETENTION_MS) jobs.delete(id);
  }
  for (const [key, entry] of cache) {
    if (now - entry.at > CACHE_TTL_MS) cache.delete(key);
  }
}

export interface AgentBudget {
  configured: boolean;
  dailyLimit: number;
  usedToday: number;
  remaining: number;
}

export function agentBudget(): AgentBudget {
  const used = usedToday();
  return { configured: agentConfigured(), dailyLimit: DAILY_LIMIT, usedToday: used, remaining: Math.max(0, DAILY_LIMIT - used) };
}

export function cacheKeyFor(kind: AgentKind, payload: unknown): string {
  return createHash("sha256").update(`${kind}:${JSON.stringify(payload)}`).digest("hex");
}

function sanitize(job: InternalJob): AgentJob {
  return {
    id: job.id,
    kind: job.kind,
    status: job.status,
    createdAt: job.createdAt,
    updatedAt: job.updatedAt,
    taskUrl: job.taskUrl,
    result: job.result,
    error: job.error,
    errorCode: job.errorCode,
    cached: job.cached,
  };
}

export function getJob(id: string): AgentJob | null {
  const job = jobs.get(id);
  return job ? sanitize(job) : null;
}

export function activeJobCount(): number {
  return [...jobs.values()].filter(j => j.status === "running" || j.status === "waiting").length;
}

export class AgentError extends Error {
  code: string;
  constructor(message: string, code = "agent_error") {
    super(message);
    this.code = code;
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

function latestStatus(events: TaskEvent[]): { status?: string; waitingType?: string; waitingText?: string; error?: string } {
  for (const event of events) {
    if (event.type === "status_update" && event.status_update) {
      return {
        status: event.status_update.agent_status,
        waitingType: event.status_update.status_detail?.waiting_for_event_type,
        waitingText: event.status_update.status_detail?.waiting_description,
        error: event.status_update.error_message,
      };
    }
  }
  return {};
}

function findStructured(events: TaskEvent[]): TaskEvent["structured_output_result"] | undefined {
  for (const event of events) {
    if (event.type === "structured_output_result" && event.structured_output_result) return event.structured_output_result;
  }
  return undefined;
}

export interface StartJobInput {
  kind: AgentKind;
  content: string;
  schema: Record<string, unknown>;
  locale: string;
  cachePayload: unknown;
  /** Validates and normalises the structured result; throws on bad data. */
  parse: (value: unknown) => unknown;
}

export async function startAgentJob(input: StartJobInput): Promise<AgentJob> {
  if (!agentConfigured()) {
    throw new AgentError("The Manus API key is not configured on the server.", "not_configured");
  }
  prune();
  if (usedToday() >= DAILY_LIMIT) {
    throw new AgentError(`The daily agent limit of ${DAILY_LIMIT} tasks is used up. It resets tomorrow.`, "daily_limit");
  }

  const key = cacheKeyFor(input.kind, input.cachePayload);
  const cached = cache.get(key);
  if (cached) {
    const job: InternalJob = {
      id: `job_${createHash("sha1").update(`${key}:${Date.now()}`).digest("hex").slice(0, 16)}`,
      kind: input.kind,
      status: "done",
      createdAt: Date.now(),
      updatedAt: Date.now(),
      deadline: Date.now(),
      result: cached.result,
      cached: true,
    };
    jobs.set(job.id, job);
    return sanitize(job);
  }

  const created = await createTask({ content: input.content, schema: input.schema, locale: input.locale });
  daily.count += 1;

  const job: InternalJob = {
    id: `job_${createHash("sha1").update(`${created.task_id}:${Date.now()}`).digest("hex").slice(0, 16)}`,
    kind: input.kind,
    status: "running",
    createdAt: Date.now(),
    updatedAt: Date.now(),
    taskId: created.task_id,
    taskUrl: created.task_url,
    deadline: Date.now() + MAX_JOB_MS,
  };
  jobs.set(job.id, job);
  void poll(job, key, input.parse);
  return sanitize(job);
}

async function finishWithError(job: InternalJob, message: string, code: string): Promise<void> {
  job.status = "error";
  job.error = message;
  job.errorCode = code;
  job.updatedAt = Date.now();
}

async function poll(job: InternalJob, cacheKey: string, parse: (value: unknown) => unknown): Promise<void> {
  const taskId = job.taskId;
  if (!taskId) return;

  while (Date.now() < job.deadline) {
    if (job.cancelRequested) {
      job.status = "cancelled";
      job.updatedAt = Date.now();
      return;
    }
    await sleep(POLL_INTERVAL_MS);
    if (job.cancelRequested) {
      job.status = "cancelled";
      job.updatedAt = Date.now();
      return;
    }

    try {
      const events = await listMessages(taskId, "desc", 20);
      const status = latestStatus(events);
      job.updatedAt = Date.now();

      if (status.status === "error") {
        await finishWithError(job, status.error || "The agent task failed.", "task_error");
        return;
      }

      if (status.status === "waiting") {
        // EXPRESS runs tasks non-interactively. A question or confirmation
        // cannot be answered safely from a background job, so it is stopped
        // and the person is told instead of inventing an answer.
        await stopTask(taskId).catch(() => undefined);
        await finishWithError(
          job,
          status.waitingText
            ? `The agent needed more information: ${status.waitingText}`
            : "The agent needed more information and was stopped.",
          "needs_input"
        );
        return;
      }

      if (status.status !== "stopped") continue;

      const detail = await getTask(taskId);
      // A stopped main run can still have background work. Only read results
      // when the API explicitly says there is none; an omitted field is unknown.
      if (detail.has_running_background_jobs === true || detail.has_running_background_jobs === undefined) continue;

      let structured = findStructured(events);
      if (!structured) {
        // Extraction is a post-processing step; give it a few seconds.
        for (let attempt = 0; attempt < 5 && !structured; attempt++) {
          await sleep(2000);
          structured = findStructured(await listMessages(taskId, "desc", 20));
        }
      }

      if (!structured) {
        await finishWithError(job, "The agent finished without a usable structured result.", "no_result");
        return;
      }
      if (structured.success === false) {
        await finishWithError(job, structured.error || "The agent could not produce a valid result.", "extraction_failed");
        return;
      }

      try {
        const result = parse(structured.value);
        job.result = result;
        job.status = "done";
        job.updatedAt = Date.now();
        if (cache.size >= CACHE_LIMIT) {
          const oldest = cache.keys().next().value;
          if (oldest) cache.delete(oldest);
        }
        cache.set(cacheKey, { at: Date.now(), result });
      } catch (error) {
        await finishWithError(job, error instanceof Error ? error.message : "The result did not match the expected format.", "invalid_result");
      }
      return;
    } catch (error) {
      if (error instanceof ManusApiError && (error.code === "unauthenticated" || error.code === "permission_denied")) {
        await finishWithError(job, error.message, error.code);
        return;
      }
      // Transient network or rate-limit errors: keep polling until the deadline.
      job.updatedAt = Date.now();
    }
  }

  await stopTask(taskId).catch(() => undefined);
  await finishWithError(job, "The agent task took too long and was stopped.", "timeout");
}

export async function cancelAgentJob(id: string): Promise<AgentJob | null> {
  const job = jobs.get(id);
  if (!job) return null;
  if (job.status === "done" || job.status === "error" || job.status === "cancelled") return sanitize(job);
  job.cancelRequested = true;
  if (job.taskId) await stopTask(job.taskId).catch(() => undefined);
  job.status = "cancelled";
  job.updatedAt = Date.now();
  return sanitize(job);
}
