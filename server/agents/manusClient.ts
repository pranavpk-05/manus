/**
 * Minimal, server-only client for the Manus API v2.
 *
 * The key never leaves this process: the browser talks to tRPC, the server
 * talks to api.manus.ai. Every call is bounded by a timeout and every failure
 * carries the API's own error code so the UI can explain what happened.
 */

function baseUrl(): string {
  return (process.env.MANUS_AGENT_API_URL ?? "https://api.manus.ai").replace(/\/$/, "");
}

function apiKey(): string {
  return process.env.MANUS_AGENT_API_KEY ?? "";
}
const REQUEST_TIMEOUT_MS = 25_000;

export class ManusApiError extends Error {
  code: string;
  requestId?: string;
  status?: number;

  constructor(message: string, code = "unknown", status?: number, requestId?: string) {
    super(message);
    this.name = "ManusApiError";
    this.code = code;
    this.status = status;
    this.requestId = requestId;
  }
}

export function agentConfigured(): boolean {
  // Manus API keys are long-lived secrets; reject the short forge keys that
  // are used for model completions, which api.manus.ai does not accept.
  return apiKey().trim().length >= 20;
}

export function agentProfile(): string {
  return process.env.MANUS_AGENT_PROFILE ?? "lite";
}

async function call<T>(path: string, init: RequestInit = {}): Promise<T> {
  if (!agentConfigured()) {
    throw new ManusApiError("The Manus API key is not configured on the server.", "not_configured");
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    const response = await fetch(`${baseUrl()}${path}`, {
      ...init,
      signal: controller.signal,
      headers: {
        "content-type": "application/json",
        "x-manus-api-key": apiKey(),
        ...(init.headers ?? {}),
      },
    });
    const text = await response.text();
    let body: any = null;
    try {
      body = text ? JSON.parse(text) : null;
    } catch {
      body = null;
    }
    if (!response.ok || (body && body.ok === false)) {
      const error = body?.error ?? {};
      throw new ManusApiError(
        typeof error.message === "string" ? error.message : `Manus API returned HTTP ${response.status}`,
        typeof error.code === "string" ? error.code : "http_error",
        response.status,
        typeof body?.request_id === "string" ? body.request_id : undefined
      );
    }
    return body as T;
  } catch (error) {
    if (error instanceof ManusApiError) throw error;
    if (error instanceof Error && error.name === "AbortError") {
      throw new ManusApiError("The Manus API did not answer in time.", "timeout");
    }
    throw new ManusApiError(error instanceof Error ? error.message : "The Manus API request failed.", "network_error");
  } finally {
    clearTimeout(timer);
  }
}

export interface CreateTaskInput {
  content: string;
  schema: Record<string, unknown>;
  locale: string;
}

export interface CreatedTask {
  task_id: string;
  task_url?: string;
}

export async function createTask(input: CreateTaskInput): Promise<CreatedTask> {
  const body = await call<{ ok: boolean; data?: { task_id?: string; task_url?: string } }>("/v2/task.create", {
    method: "POST",
    body: JSON.stringify({
      message: { content: input.content },
      structured_output_schema: input.schema,
      locale: input.locale,
      // The agent must finish without asking questions: EXPRESS cannot hold a
      // conversation with it in the middle of a background job.
      interactive_mode: false,
      hide_in_task_list: true,
      agent_profile: agentProfile(),
    }),
  });
  const taskId = body?.data?.task_id;
  if (!taskId) throw new ManusApiError("The Manus API did not return a task id.", "invalid_response");
  return { task_id: taskId, task_url: body?.data?.task_url };
}

export interface TaskDetail {
  task_id: string;
  status?: string;
  agent_status?: string;
  has_running_background_jobs?: boolean;
  task_url?: string;
  message?: string;
  stop_reason?: string;
}

export async function getTask(taskId: string): Promise<TaskDetail> {
  const body = await call<{ ok: boolean; data?: TaskDetail }>(`/v2/task.detail?task_id=${encodeURIComponent(taskId)}`);
  if (!body?.data) throw new ManusApiError("The Manus API returned no task details.", "invalid_response");
  return body.data;
}

export interface TaskEvent {
  id?: string;
  type?: string;
  status_update?: {
    agent_status?: string;
    status_detail?: {
      waiting_for_event_type?: string;
      waiting_description?: string;
    };
    error_message?: string;
  };
  structured_output_result?: {
    success?: boolean;
    value?: unknown;
    error?: string | null;
  };
}

export async function listMessages(taskId: string, order: "asc" | "desc" = "desc", limit = 20): Promise<TaskEvent[]> {
  const body = await call<{ ok: boolean; data?: TaskEvent[] }>(
    `/v2/task.listMessages?task_id=${encodeURIComponent(taskId)}&order=${order}&limit=${limit}`
  );
  return Array.isArray(body?.data) ? body.data : [];
}

export async function stopTask(taskId: string): Promise<void> {
  await call("/v2/task.stop", { method: "POST", body: JSON.stringify({ task_id: taskId }) });
}

export interface UsageRecord {
  credits?: number;
  credit_amount?: number;
  created_at?: string;
  session_id?: string;
  [key: string]: unknown;
}

export async function listUsage(limit = 20): Promise<UsageRecord[]> {
  const body = await call<{ ok: boolean; data?: UsageRecord[] }>(`/v2/usage.list?limit=${limit}`);
  return Array.isArray(body?.data) ? body.data : [];
}

export async function getUser(): Promise<{ user_id?: string; name?: string } | null> {
  const body = await call<{ ok: boolean; data?: { user_id?: string; name?: string } }>("/v2/user.me");
  return body?.data ?? null;
}
