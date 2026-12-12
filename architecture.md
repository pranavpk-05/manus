# EXPRESS — architecture

## Shape of the system

EXPRESS is a single-page React application served by a small Express server, built as an installable PWA. Everything that can work on the device does; the server exists for three jobs: holding the platform credentials, calling AI and speech services, and serving the app shell.

The intelligence is deliberately split between **immediate local decisions** (ranking, repair, gesture matching, routine state, graph persistence) and **optional asynchronous understanding** (message simplification and lesson generation). No AI call sits on the path to saying a word or stopping speech.

```
┌──────────────────────────── browser (PWA) ────────────────────────────┐
│ React 19 + wouter + tRPC client                                        │
│                                                                        │
│  Home ── Speak ── Show ── Respond ── Learn ── Settings ── /studio      │
│         │        │        │         │                                  │
│  perception      intent           context              verification    │
│  Camera/MediaPipe  sentence.ts    graph.ts             GesturePanel     │
│  hand landmarks    repair rules   associations        confirm + Studio │
│                                                                        │
│  state/AppState (settings, speech, overlay, usage, graph, events)      │
│  lib/sentence  lib/concepts  lib/graph  lib/gesture                    │
│  lib/storage (IndexedDB v6)  lib/speech  components/ScanProvider       │
│  service worker (per-build app shell cache)                            │
└───────────────┬────────────────────────────────────────────────────────┘
                │ tRPC /api/trpc  ·  REST /api/tts, /api/transcribe
┌───────────────┴────────────────────────────────────────────────────────┐
│ Express (server/_core/index.ts)                                        │
│  routers/ai.ts  →  ai/service.ts (prompts + zod) → ai/llmJson.ts        │
│  recognize · respond · repair · suggest · simplify · lessons · scene   │
│  ai/tts.ts (cached speech)   ai/transcribe.ts (scribe_v2 → whisper-1)  │
│  ai/rateLimit.ts (per-IP fixed window)                                 │
└───────────────┬────────────────────────────────────────────────────────┘
                │ OpenAI-compatible Manus platform proxy (server credentials only)
                ▼
        chat completions · vision · /v1/audio/transcriptions · /v1/audio/speech
```

## Client

- **Routing** — wouter with one page per module. `App.tsx` mounts `ScanProvider`, the tRPC provider and the router.
- **State** — `state/AppState.tsx` is the single store: settings, custom and learned concepts, saved lessons, usage ranking, online status, speech state, the full-screen message overlay and the current interface/output languages. Persistence goes through `lib/storage.ts`.
- **Vocabulary** — `lib/concepts.ts` holds 175 core concepts: id, grammatical role (`pronoun`, `modal`, `verb`, `noun`, `attr`, `feeling`, `particle`, `question`), category, pictogram key, labels in English/Malayalam/Hindi, optional grammatical forms (locative, feeling, attribute) and optional fixed utterances (“Please help me.”).
- **Sentence engine** — `lib/sentence.ts` is deterministic and rule-based. It detects the subject, negation, modal, verb, question word, attributes and objects, then emits one sentence per language. It never guesses: when a combination is outside the templates it returns a literal label sequence with `confident: false`, which is the signal to offer AI alternatives. Twelve unit tests pin the behaviours from the spec.
- **Speech** — `lib/speech.ts` records with `MediaRecorder`, uploads to `/api/transcribe`, and speaks through `/api/tts` first, falling back to `speechSynthesis` when the server voice is unavailable, disabled or offline.
- **Scanning** — `ScanProvider` walks every `[data-scan]` element in DOM order on a timer (default 1.6 s), highlights it with a thick amber outline plus halo, and activates it on Space/Enter.
- **Camera** — `CameraCapture` requests the rear camera with `getUserMedia`, shows a live preview and returns a JPEG data URL; every place that captures a photo also exposes a labelled file input, so a camera failure is never a dead end.
- **Personal Language Engine** — `lib/gesture.ts` turns 21 MediaPipe landmarks into a wrist-centred, scale-normalised, rotation-normalised 42-number vector. A personal profile stores several samples per gesture. Classification is nearest-neighbour with a threshold derived from the person's own between-sample distances and a margin rule: if two gestures are nearly equally close, it returns `unknown` rather than guessing. Nothing is trained on a server and no sample leaves the device.
- **Personal Communication Graph** — `lib/graph.ts` keeps only confirmed data: how often a concept was chosen in a context, how often it was accepted from a suggestion, global use and learning progress. `recommendForContext` ranks deterministically and returns a factual reason for each item. `detectAmbiguity` supplies structured repair choices for incomplete sentences. `buildCommunicationGraph` turns the same records into nodes and weighted edges for the Studio.
- **Communication Replay Lab** — a bounded local event log (300 entries) records the kind, label, context, duration and timestamp of meaningful actions. It powers measured average/maximum times in Studio and can be cleared by the person; it stores no audio, images or partner speech.
- **Studio** — an optional `/studio` route linked from Settings. It renders the graph as SVG with keyboard-operable nodes, filters, zoom/pan, confirmed-link deletion, a leave-one-out personal gesture test, a novel-shape rejection test and the replay timeline. It is not on the home screen and is not required for communication.

## Server

- **tRPC procedures** (`routers/ai.ts`): `status`, `recognize`, `respond`, `repair`, `suggest`, `simplify`, `lessonFromObject`, `lessonFromText`, `lessonFromImagePage`, `lessonFromTopic`, `translateConcept`. Each validates input with zod, throttles per IP, and maps model failures to actionable messages rather than generic errors. `simplify` returns a summary, ordered steps and preserved conditions; the original text is never replaced in storage.
- **Prompts** (`ai/service.ts`): one shared rule block (adult register, short sentences, no invented facts, possibilities not conclusions, preserve negation, natural Malayalam/Hindi, closed icon vocabulary) plus a task-specific block per procedure. Responses are requested as strict JSON schemas and validated again with zod; rejected payloads are logged with the failing paths.
- **Model selection** (`ai/llmJson.ts`): the callable model list is read once from the platform proxy, then preferences are applied (`gemini-3-flash-preview` for vision, fast text models otherwise). A failed attempt is retried once without the JSON-schema constraint.
- **Speech synthesis** (`ai/tts.ts`): Gemini voices per language, a SHA-256 keyed cache of 120 entries, graceful `UNAVAILABLE` when the service is disabled.
- **Transcription** (`ai/transcribe.ts`): 12 MB cap, MIME allow-list, `scribe_v2` with an ISO-3 language hint first (it transcribed Malayalam correctly where `whisper-1` returned Tamil script), `whisper-1` with a language prompt as fallback. Audio is forwarded once and never written to disk.
- **Rate limits** — fixed windows per IP and scope: recognize 12, respond 15, repair 12, suggest 20, lessons 8, translate 15 per window.

## Data

All personal data lives in IndexedDB (`express`, version 6) on the device: settings, custom photo words, learned words, saved lessons, routines, rehearsal preferences, the passport, gesture samples, confirmed `associations`, the bounded `events` log and the usage counter that drives “Often used”. No table is required for the product; the template’s optional user table is untouched. Settings offers a JSON export (bundle version 5 includes associations) and a full erase.

The graph is a record of **behaviour the person confirmed**, not a model of who they are. There is no diagnosis field, no inferred intelligence, no response-speed score and no hidden ranking target.

## Offline behaviour

The service worker caches the app shell and hashed assets, and never caches `/api/*`. Offline the board, sentence engine, saved words, lessons, settings and device-voice speech keep working; AI features show a clear “needs a connection” message instead of failing silently.

## Security boundaries

- The browser never sees a model or speech credential.
- Uploaded photos are sent only to the vision procedure; they are not persisted server-side.
- Recognised results are cached in memory by a hash of the image bytes to keep repeated taps cheap, never on disk.
