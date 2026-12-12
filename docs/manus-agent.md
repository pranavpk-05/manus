# Manus agent integration

EXPRESS uses the Manus API v2 to run three background agent workflows: a personal lesson for the Learn mode, a communication board ("situation pack") for Speak, and reusable phrase shortcuts proposed from the person's own boards. This document describes how the integration is built, what is sent, what it costs and what is still unproven.

## What is a real agent task here

Each workflow creates a Manus task with `interactive_mode: false`, a short natural-language brief and a strict JSON Schema in `structured_output` and `task_mode: "agent"`. Manus plans the steps itself (it may search, reason, draft and check) and returns a validated object when it stops. EXPRESS does not run a chat completion with a prompt; it starts a task, polls it, cancels it and reads the structured result. The task also has a `task_url` the person can open in Manus to see what the agent did.

## Server side

All API calls happen on the Express server in `server/agents/`. The browser never sees the key.

| File | Responsibility |
|---|---|
| `manusClient.ts` | Typed v2 client: `user.me`, `task.create`, `task.detail`, `task.listMessages`, `task.stop`, `usage.list`. 25 s request timeout, `ManusApiError` with `code` and `request_id` |
| `schemas.ts` | Strict JSON Schemas for the three results (root object, `additionalProperties: false`, every field required, depth ≤ 5) plus zod validation and icon normalisation |
| `prompts.ts` | Short briefs built from counts, labels and consent flags only |
| `runner.ts` | Background job manager: polling, deadline, daily budget, 24 h cache, cancellation |
| `../routers/agent.ts` | tRPC procedures `status`, `usage`, `job`, `cancel`, `lesson`, `pack`, `shortcuts` |

### Endpoints used

| Purpose | Request |
|---|---|
| Check the key | `GET /v2/user.me` with `x-manus-api-key` |
| Start a task | `POST /v2/task.create` with `content`, `structured_output`, `task_mode: "agent"`, `interactive_mode: false`, `hide_in_task_list: true`, `agent_profile` |
| Read progress | `GET /v2/task.listMessages?task_id=…&order=desc&limit=20` |
| Confirm completion | `GET /v2/task.detail?task_id=…` (`has_running_background_jobs`) |
| Cancel | `POST /v2/task.stop` |
| Credits | `GET /v2/usage.list` |

Responses use the `{ok, data}` envelope; errors are `{ok:false, error:{code,message}, request_id}` and are logged server-side with their request id, never shown raw to the person.

### Lifecycle rules

The runner polls every `MANUS_AGENT_POLL_MS` (default 4 s) and treats the task as finished only when the latest status is `stopped` **and** `task.detail` reports `has_running_background_jobs: false`. When the field is missing the job keeps polling, because "unknown" is not "finished". After stopping, the structured output can arrive a few seconds later, so extraction is retried five times.

A task that enters `waiting` is asking a question. EXPRESS runs tasks non-interactively, so it stops the task and reports `needs_input` rather than inventing an answer. `error` status, `success: false`, or a result that fails zod validation all end the job with a specific error code: `task_error`, `extraction_failed`, `invalid_result`, `no_result`, `needs_input`, `timeout`, `cancelled`, `not_configured` or `daily_limit`. Cancellation from the UI calls `task.stop` immediately.

### Polling rather than webhooks

The Manus v2 API supports webhook delivery, but a webhook needs a public HTTPS endpoint that stays reachable for the lifetime of the task. EXPRESS is a self-hosted app that may run on a laptop or a home server, so a public callback URL cannot be assumed. The runner polls instead. The poll interval is configurable and one request every four seconds for a typical one- to three-minute task is a small load; the alternative (webhooks) is listed in the roadmap for deployments that do have a public URL.

## Configuration

| Variable | Default | Meaning |
|---|---|---|
| `MANUS_AGENT_API_KEY` | — | Manus API v2 key, server only. Must be at least 20 characters. Never sent to the browser |
| `MANUS_AGENT_API_URL` | `https://api.manus.ai` | API base |
| `MANUS_AGENT_PROFILE` | `lite` | Agent profile used for tasks |
| `MANUS_AGENT_POLL_MS` | `4000` | Poll interval |
| `MANUS_AGENT_TIMEOUT_MS` | `480000` | Per-task deadline (8 min), then the task is stopped |
| `MANUS_AGENT_DAILY_TASKS` | `6` | Tasks per server process per day |

`MANUS_API_KEY` (the platform proxy key) is a different credential and does not work against `api.manus.ai`; this was verified with `user.me` returning 401. The agent integration reads only `MANUS_AGENT_API_KEY`.

The Settings page shows whether the key is configured, the daily limit and how many tasks are left. When the key is missing the section says so and the rest of the app works unchanged. Requests are refused before any network call when the key is missing or the daily budget is spent, so a missing key never costs credits.

## Privacy: what is sent

Prompts are built in `prompts.ts` from the minimum needed:

- **Personal lesson**: concept labels marked "saved" or "practised", the number of correct and incorrect attempts, the interface language, and the age band. No photos, no transcripts, no names, no device identifiers. Only sent when the person turns on both "Allow background agent tasks" and "Share learning counts" in Settings.
- **Situation pack**: the chosen situation, interface language, label language and any labels the person typed for that request. No history.
- **Shortcuts**: the labels of the person's saved boards and phrases, and how often each phrase was spoken, and only after they press the button.

The Manus task runs under the account that owns the key, so the owner of that account can see the task content. That is stated in Settings next to the toggles. Results are stored on the device (IndexedDB) only after approval; the server keeps results in memory for at most a day for caching and writes no database.

## Limits and costs

Each workflow is one Manus task and is billed by Manus according to the plan behind the key; agent tasks typically cost more than a single chat completion because the agent may take many steps. `usage.list` is exposed through `agent.usage` and the Settings status shows the credits figure the API returns for the period. Before enabling, the operator should check their plan's task price; the daily cap of six tasks bounds the worst case per process. The cap is in memory: restarting the server resets it, and running several server processes multiplies it.

A result is cached in memory for 24 hours under a hash of the request (up to 60 entries), so pressing the same button again does not create a second task.

## Client side

The four-mode home screen is unchanged. The agent lives in existing modes:

- **Settings** holds the two consent switches, the status card and the two builders (situation pack, phrase shortcuts), each with an editable preview. Phrases can be removed or restored before saving; shortcuts are approved one at a time.
- **Learn** adds "Make a personal lesson" to the existing review section. The lesson is previewed, then saved like any other lesson.
- **Speak** adds "Packs" and "Shortcut" tabs next to the core board. The core board is untouched; nothing is rearranged automatically.

While a task runs, the person can keep speaking: the job is polled every 3 seconds in the background and SPEAK never waits for the network. Cancel is available on every running job, and every failure keeps the local fallback (core board, saved words, local lessons) working.

## Tests

`server/agents/schemas.test.ts` (8 tests) checks that valid results pass, that invalid icons fall back to "idea", that out-of-range values are clamped, and that malformed objects are rejected. `server/agents/runner.test.ts` (4 tests, mocked fetch) checks that a stopped task with running background jobs is not treated as finished, that `waiting` stops the task and returns `needs_input`, that cancel calls `task.stop`, and that a missing key refuses before any request.

These tests prove the lifecycle logic against the documented API behaviour. They do not prove that a live key works, which requires a real key and real credits. The live run is recorded in `docs/testing-report.md` when it has been performed.
