# EXPRESS

**Communicate. Understand. Learn.**

EXPRESS is an assistive communication and learning PWA for adults with speech and language difficulties — after a stroke, with cerebral palsy, with autism and complex communication needs, or living with a progressive condition. It brings four modules into one loop:

| Module | Question it answers |
|---|---|
| **SPEAK** | *What do I want to say?* Build a sentence from pictures; the sentence is spoken aloud, large, on screen. |
| **SHOW** | *How do I show what I mean?* Point the camera at an object; EXPRESS names it and offers things to say about it. |
| **RESPOND** | *What did they just ask me?* The partner’s words become one simple question with a few answers to choose from. |
| **LEARN** | *What is this?* A lesson about a real object, a page, a document or an everyday topic, with a short comprehension check. |

Everything is in English, Malayalam and Hindi, chosen independently for the screen and for speech.

![EXPRESS home screen](docs/images/home.png)

| SPEAK | SHOW | RESPOND | LEARN |
|---|---|---|---|
| ![Speak](docs/images/speak.png) | ![Show](docs/images/show.png) | ![Respond](docs/images/respond.png) | ![Learn](docs/images/learn.png) |

---

## Status — what is real today

| Area | State | Evidence |
|---|---|---|
| SPEAK board, sentence engine, confirmation overlay | **Implemented and tested** | 12 unit tests in `client/src/lib/sentence.test.ts`; board exercised in the browser |
| Clarification, AI alternatives, repair | **Implemented and tested** | “I want” → suggestions; typed partner question → 6 answers |
| SHOW camera / photo recognition | **Implemented and tested** | Pug photo → “dog”, “shirt”, 5 candidate messages |
| Save recognised word to the board | **Implemented and tested** | Appeared under “My words” and in Settings |
| LEARN from a topic | **Implemented and tested** | “Colours around us” → 4 sections, example, 4 activities, vocabulary |
| LEARN from an object, a page photo, a PDF, pasted text | **Implemented, partially exercised** | Object and topic paths verified; page/PDF/text paths share the same validated lesson pipeline but were not run end to end in the browser during this build |
| RESPOND microphone capture | **Implemented** | `MediaRecorder` path; permission prompts depend on the device |
| RESPOND speech-to-text | **Implemented, tested at API level** | `scribe_v2` transcribed Malayalam; `whisper-1` fallback |
| Recorded multilingual speech (TTS) | **Implemented and tested** | Gemini voices through `/api/tts`; Malayalam sample generated in ~4 s |
| Malayalam / Hindi interface | **Implemented and tested** | Full Malayalam interface rendered in the browser |
| Scanning, keyboard, high contrast, text and tile sizing | **Implemented; scanning and sizing tested** | Highlight observed; switch hardware and screen-reader audit not done |
| Offline board and device-voice speech | **Implemented** | Service worker + IndexedDB; AI features require a connection |
| PWA install | **Implemented** | Manifest, maskable icon, shortcuts, service worker |
| Accounts, sync, clinician tools, eye gaze | **Planned** | See `docs/roadmap.md` |

**Not claimed:** EXPRESS has not been clinically evaluated, has not been audited against WCAG or any assistive-technology test suite, and makes no therapeutic claims. See `docs/evaluation.md`.

---

## Run it

Requirements: Node.js 20+, pnpm 9+.

```bash
pnpm install
cp .env.example .env      # fill in MANUS_API_URL / MANUS_API_KEY (see below)
pnpm dev                  # http://localhost:3000
```

AI vision, AI language help, recorded speech and server-side transcription go through the Manus platform proxy. Without `MANUS_API_URL` and `MANUS_API_KEY` the board, sentences, saved words, lessons and device-voice speech still work; the AI features report that they are unavailable instead of pretending.

Other commands:

```bash
pnpm check    # TypeScript, no emit
pnpm test     # vitest: sentence engine, vocabulary, template tests
pnpm build    # production bundle (client + server)
pnpm start    # run the built server
```

### Deploy

The repository ships a `Dockerfile` and a health endpoint at `GET /api/health`. Any Node host that can run the Docker image works:

```bash
docker build -t express .
docker run -p 3000:3000 -e MANUS_API_URL=... -e MANUS_API_KEY=... express
```

The service worker only registers in production builds, so a deployed instance is installable from the browser’s “Add to Home Screen”.

---

## Project layout

```
client/src/
  pages/          Home, Speak, Show, Respond, Learn, Settings
  components/     AppShell, Tiles, ConceptIcon, QuickBar, MessageOverlay,
                  ScanProvider, CameraCapture
  lib/            concepts.ts (vocabulary), sentence.ts (engine), speech.ts,
                  storage.ts (IndexedDB), i18n.ts, image.ts, pdf.ts
  state/          AppState.tsx — one store for settings, words, lessons, speech
server/
  routers/ai.ts   tRPC procedures
  ai/             service.ts (prompts + zod), llmJson.ts, tts.ts, transcribe.ts,
                  rateLimit.ts
  _core/index.ts  Express app, REST routes (/api/tts, /api/transcribe, /api/health)
shared/icons.ts   closed pictogram vocabulary shared by prompts and renderer
```

More detail: [`architecture.md`](architecture.md); requirements and status: [`requirements.md`](requirements.md).

---

## Documentation

| Document | What it covers |
|---|---|
| [`docs/ai-integration.md`](docs/ai-integration.md) | Every model call, its prompt contract, fallbacks and limits |
| [`docs/privacy-accessibility.md`](docs/privacy-accessibility.md) | Data flow, retention, accessibility features and known gaps |
| [`docs/testing-report.md`](docs/testing-report.md) | Automated tests and browser sessions actually performed |
| [`docs/evaluation.md`](docs/evaluation.md) | What has and has not been evaluated, and how to run a study |
| [`docs/competitors.md`](docs/competitors.md) | How EXPRESS differs from existing AAC tools |
| [`docs/project-description.md`](docs/project-description.md) | The problem, the idea and the build |
| [`docs/pitch.md`](docs/pitch.md) | Three-minute pitch |
| [`docs/demo-script.md`](docs/demo-script.md) | Step-by-step demo with fallbacks |
| [`docs/roadmap.md`](docs/roadmap.md) | Near, mid and long-term work |
| [`docs/attribution.md`](docs/attribution.md) | Libraries, services and assets |

---

## Known limitations

- **Language coverage of the engine.** The rule-based sentence engine covers common pronoun + modal/verb + object + attribute + negation + question combinations. Unusual combinations fall back to a literal label sequence and are flagged, so the UI offers AI alternatives instead of inventing grammar.
- **Malayalam and Hindi grammar is templated**, not a full morphology engine. Locative and dative forms are stored per concept where they differ from the label; new AI-generated vocabulary may read more literally until a caregiver edits it.
- **Vision is probabilistic.** Recognition returns the most plausible objects; it can miss small or unusual items, and it never asserts identity (“this is *your* dog”).
- **Speech recognition depends on the network** and on a usable microphone. Quiet rooms and short utterances work best; recordings are capped at 12 MB.
- **Recorded speech needs a connection.** Offline, the device voice is used, whose Malayalam and Hindi quality varies by platform.
- **No accessibility certification.** ARIA, focus order, target sizes and scanning were implemented deliberately but not audited with assistive technology.
- **Single user per device.** There is no account model, no sync and no role separation beyond the caregiver settings screen.

## Credits

Built with React 19, Tailwind CSS 4, wouter, tRPC 11, pdfjs-dist and lucide icons, on the Manus platform proxy. Full list in [`docs/attribution.md`](docs/attribution.md).
