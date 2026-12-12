# Manus agent integration — working notes

Checkpoint before this work: git tag `checkpoint-pre-agent-v2` at commit `1a8630f`.

## Credential status (verified 2026-12-12)

- `MANUS_API_KEY` in the sandbox is a forge key (`MANUS_API_URL=https://forge.manus.ai`). `https://api.manus.ai/v2/user.me` returns HTTP 401 "invalid api key" with it.
- No saved secrets are available (`manus-config secret search` fails in this environment).
- The integration therefore reads a separate server-only key: `MANUS_AGENT_API_KEY`.
- Live agent execution cannot be demonstrated until that key is provided.

## Files added

- `server/agents/manusClient.ts` — v2 client: task.create/detail/listMessages/stop, usage.list, user.me, timeouts, typed errors.
- `server/agents/schemas.ts` — strict structured-output JSON schemas + zod validation and icon normalisation.
- `server/agents/prompts.ts` — privacy-minimal prompts for lesson, pack and shortcut workflows.
- `server/agents/runner.ts` — background job map, polling every `MANUS_AGENT_POLL_MS` (default 4s), deadline `MANUS_AGENT_TIMEOUT_MS` (8 min), daily budget `MANUS_AGENT_DAILY_TASKS` (6), 24h in-memory result cache, cancellation.
- `server/routers/agent.ts` — status/usage/job/cancel/lesson/pack/shortcuts.
- `client/src/lib/useAgentJob.ts` — polls the job every 3s.
- `client/src/components/AgentStatus.tsx`, `AgentPreviews.tsx`.
- Tests: `server/agents/schemas.test.ts` (8), `server/agents/runner.test.ts` (4, mocked API).

## Lifecycle rules implemented

- stopped + `has_running_background_jobs: false` → read `structured_output_result`; `true` or omitted → keep polling.
- waiting → `task.stop` + error `needs_input` (never invent an answer).
- cancellation → `task.stop`, status cancelled.
- structured result `success:false` → error; zod failure → `invalid_result`.

## UI

- Settings: AI agent status, two consent toggles, situation pack builder + editable preview + saved list, shortcut optimizer + approve list.
- Learn: "Make a personal lesson" from progress (requires learning consent), preview then save as a lesson (`source: "agent"`).
- SPEAK: "Packs" and "Shortcut" tabs; tapping a phrase builds and speaks a fixed utterance; core board unchanged.

## Tests run

`pnpm test`: 8 files, 44 tests pass (includes 12 new agent tests). `pnpm check`: passes.

## Remaining

- Live task run with a real key (lesson, pack, shortcuts), verify polling/usage/cancel.
- Fix pack error message to distinguish "agent off" vs "learning sharing off".
- README/docs status, .env.example, commit and push.
