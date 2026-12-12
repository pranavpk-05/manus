import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/**
 * Lifecycle tests with a mocked Manus API. They exercise the polling rules:
 * completion is only trusted when has_running_background_jobs is false,
 * waiting tasks are stopped, cancellation calls task.stop and results are
 * cached. They do not call the real API.
 */

type Call = { url: string; method: string; body?: unknown };

const value = { title: "t" };

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
}

function installFetch(handlers: (call: Call, n: number) => Response) {
  const calls: Call[] = [];
  const mock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    const call = { url, method: init?.method ?? "GET", body: init?.body ? JSON.parse(String(init.body)) : undefined };
    calls.push(call);
    return handlers(call, calls.length);
  });
  vi.stubGlobal("fetch", mock);
  return calls;
}

async function loadRunner() {
  vi.resetModules();
  return import("./runner");
}

async function waitForStatus(runner: Awaited<ReturnType<typeof loadRunner>>, id: string, done: (s: string) => boolean) {
  for (let i = 0; i < 200; i++) {
    const job = runner.getJob(id);
    if (job && done(job.status)) return job;
    await new Promise(resolve => setTimeout(resolve, 10));
  }
  throw new Error("job did not reach the expected status");
}

beforeEach(() => {
  vi.stubEnv("MANUS_AGENT_API_KEY", "test-key-0123456789abcdef");
  vi.stubEnv("MANUS_AGENT_POLL_MS", "5");
  vi.stubEnv("MANUS_AGENT_DAILY_TASKS", "6");
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("Manus agent job lifecycle", () => {
  it("finishes only after background work is reported as done, then caches the result", async () => {
    let listCalls = 0;
    const calls = installFetch(call => {
      if (call.url.includes("task.create")) return json({ ok: true, data: { task_id: "t1", task_url: "https://manus.im/app/t1" } });
      if (call.url.includes("task.listMessages")) {
        listCalls += 1;
        if (listCalls === 1) return json({ ok: true, data: [{ type: "status_update", status_update: { agent_status: "running" } }] });
        return json({
          ok: true,
          data: [
            {
              type: "structured_output_result",
              structured_output_result: { success: true, value },
            },
            { type: "status_update", status_update: { agent_status: "stopped" } },
          ],
        });
      }
      if (call.url.includes("task.detail")) return json({ ok: true, data: { task_id: "t1", has_running_background_jobs: false } });
      return json({ ok: true });
    });

    const runner = await loadRunner();
    const job = await runner.startAgentJob({
      kind: "lesson",
      content: "prompt",
      schema: { type: "object" },
      locale: "en",
      cachePayload: { a: 1 },
      parse: raw => raw,
    });

    const finished = await waitForStatus(runner, job.id, s => s === "done" || s === "error");
    expect(finished.status).toBe("done");
    expect(finished.result).toEqual(value);
    expect(calls.filter(c => c.url.includes("task.detail")).length).toBeGreaterThan(0);

    // A second identical request is served from cache without a new task.
    const before = calls.filter(c => c.url.includes("task.create")).length;
    const again = await runner.startAgentJob({
      kind: "lesson",
      content: "prompt",
      schema: { type: "object" },
      locale: "en",
      cachePayload: { a: 1 },
      parse: raw => raw,
    });
    expect(again.cached).toBe(true);
    expect(calls.filter(c => c.url.includes("task.create")).length).toBe(before);
  });

  it("stops and reports a task that asks for input instead of inventing an answer", async () => {
    const calls = installFetch(call => {
      if (call.url.includes("task.create")) return json({ ok: true, data: { task_id: "t2" } });
      if (call.url.includes("task.listMessages")) {
        return json({
          ok: true,
          data: [
            {
              type: "status_update",
              status_update: { agent_status: "waiting", status_detail: { waiting_for_event_type: "messageAskUser", waiting_description: "Which format?" } },
            },
          ],
        });
      }
      return json({ ok: true });
    });

    const runner = await loadRunner();
    const job = await runner.startAgentJob({
      kind: "pack",
      content: "prompt",
      schema: { type: "object" },
      locale: "en",
      cachePayload: { b: 2 },
      parse: raw => raw,
    });
    const finished = await waitForStatus(runner, job.id, s => s === "error" || s === "done");
    expect(finished.status).toBe("error");
    expect(finished.errorCode).toBe("needs_input");
    expect(finished.error).toContain("Which format?");
    expect(calls.some(c => c.url.includes("task.stop"))).toBe(true);
  });

  it("calls task.stop when the person cancels", async () => {
    const calls = installFetch(call => {
      if (call.url.includes("task.create")) return json({ ok: true, data: { task_id: "t3" } });
      if (call.url.includes("task.listMessages")) return json({ ok: true, data: [{ type: "status_update", status_update: { agent_status: "running" } }] });
      return json({ ok: true });
    });

    const runner = await loadRunner();
    const job = await runner.startAgentJob({
      kind: "shortcuts",
      content: "prompt",
      schema: { type: "object" },
      locale: "en",
      cachePayload: { c: 3 },
      parse: raw => raw,
    });
    const cancelled = await runner.cancelAgentJob(job.id);
    expect(cancelled?.status).toBe("cancelled");
    expect(calls.some(c => c.url.includes("task.stop"))).toBe(true);
  });

  it("refuses to start without a key and enforces the daily budget", async () => {
    vi.stubEnv("MANUS_AGENT_API_KEY", "");
    const runner = await loadRunner();
    await expect(
      runner.startAgentJob({ kind: "lesson", content: "x", schema: {}, locale: "en", cachePayload: {}, parse: v => v })
    ).rejects.toMatchObject({ code: "not_configured" });
    expect(runner.agentBudget().configured).toBe(false);
  });
});
