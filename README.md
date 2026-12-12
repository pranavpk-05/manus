# EXPRESS

**Adaptive Intelligence for Human Expression**

*Manus Fellow Event | Water Metro Edition — TechX CogniCraft 2026 · Track 01 Software · Theme Intelligence × Humanity*

EXPRESS is an assistive communication and learning PWA for adults with speech and language difficulties — after a stroke, with cerebral palsy, with autism and complex communication needs, or living with a progressive condition. It brings four modules into one loop:

| Module | Question it answers |
|---|---|
| **SPEAK** | *What do I want to say?* Build a sentence from pictures; the sentence is spoken aloud, large, on screen. |
| **SHOW** | *How do I show what I mean?* Point the camera at an object; EXPRESS names it and offers things to say about it. |
| **RESPOND** | *What did they just ask me?* The partner’s words become one simple question with a few answers to choose from. |
| **LEARN** | *What is this?* A lesson about a real object, a page, a document or an everyday topic, with a short comprehension check. |

Everything is in English, Malayalam and Hindi, chosen independently for the screen and for speech.

### Three capabilities, one loop

| Capability | What it means in the product |
|---|---|
| **EXPRESS** | Build and speak a message from pictures, a photo scene, an approved phrase pack or a personal gesture. Context-aware suggestions put the likely words first and say why they are there. |
| **UNDERSTAND** | Turn a partner's long or complex message into a short summary, numbered steps and the conditions that must be kept — negation, time, quantities and safety warnings included — then answer with simple choices. |
| **GROW** | A local Personal Language Engine and Personal Communication Graph learn which words this person actually uses, in which situation, from their own confirmed choices. Gestures are trained on the device; the optional Intelligence Studio shows the graph, tests recognition on held-out samples and replays measured interactions. |

The core promise is deliberately narrow: **the person stays in charge of meaning.** EXPRESS suggests, asks and confirms; it never invents what someone meant, never infers intelligence from response speed, and never needs an account or a connection for essential communication.

![EXPRESS home screen](docs/images/home-hackathon.png)

![Intelligence Studio](docs/images/studio.png)

| SPEAK | SHOW | RESPOND | LEARN |
|---|---|---|---|
| ![Speak](docs/images/speak.png) | ![Show](docs/images/show.png) | ![Respond](docs/images/respond.png) | ![Learn](docs/images/learn.png) |

---

## Status — what is real today

| Area | State | Evidence |
|---|---|---|
| SPEAK board, sentence engine, confirmation overlay | **Implemented and tested** | 12 unit tests in `client/src/lib/sentence.test.ts`; board exercised in the browser |
| Clarification, AI alternatives, repair | **Implemented and tested** | “I want” → suggestions; typed partner question → 6 answers |
| Visual scene boards (photo → hotspots) | **Implemented and tested; AI localisation is not reliable on every photo** | Pug photo → 5 AI hotspots; a 485 KB living-room photo returned “I could not find objects in this photo” and fell back to manual hotspots, which worked end to end (tap → Water → name → save → reopen) |
| Adaptive progress, review dates, alternative explanations, vocabulary transfer | **Implemented and tested** | Concept results persisted in IndexedDB v2; due-review chip rescheduled after a correct answer; lesson words saved into SPEAK |
| Consent-based multi-turn conversation | **Implemented and tested with typed turns** | Turn history retained; answers change with context; repair and refusal options on every turn |
| Partner language detection | **Implemented** | Stored per conversation turn; not evaluated for accuracy |
| Preview before AI-generated speech | **Implemented and tested** | “Check the message” card with Say it / Discard; no automatic announcement |
| Manus agent: personal lesson (Learn) | **Implemented; mocked lifecycle tests pass; live task not yet demonstrated** | Requires `MANUS_AGENT_API_KEY`; see `docs/manus-agent.md` and the testing report |
| Manus agent: situation packs (hospital, shopping, restaurant, travel, classroom, social) | **Implemented; mocked lifecycle tests pass; live task not yet demonstrated** | Editable preview, per-phrase approval, saved locally for offline use |
| Manus agent: phrase shortcuts from your own boards | **Implemented; mocked lifecycle tests pass; live task not yet demonstrated** | One-tap approval; the core board is never rearranged |
| Agent task lifecycle (polling, cancellation, daily cap, cache) | **Implemented and unit-tested against the documented API** | 4 runner tests with mocked API; real-key behaviour pending |
| Conversation rehearsal in LEARN | **Implemented and tested** | Pack-based branching steps built from an approved pack; each choice gives a different practice reply, no score; “felt right / close / another way” feedback; the usual choice is offered first next time (IndexedDB `rehearsal`) |
| Daily routines | **Implemented and tested** | 5 built-in guides in English, Malayalam and Hindi; edit steps, add personal photos, reorder; player with Back/Next/Skip/Repeat and speech; finish summary; stored offline (IndexedDB `routines`) |
| Communication passport | **Implemented and tested** | Self-filled name, languages, interaction and assistance preferences, contact; full-screen card, print button and print stylesheet; a field allow-list strips anything else, and no diagnosis field exists |
| Personal gesture recognition (MediaPipe) | **Experimental — pipeline exercised with a real hand image through Chromium’s fake camera; no physical-camera or multi-user study** | MediaPipe wasm (14.7 MB) and `hand_landmarker.task` (7.8 MB) load from `/mediapipe` and `/models`; six training samples are spaced 280 ms apart; GPU falls back to CPU; a real open-palm image produced 6 samples, a recognised match with confirmation, and a profile that survived reload; camera denial shows a visible alert |
| Context-aware recommendations | **Implemented and tested** | Six contexts (meal, hospital, classroom, travel, home, with people); each suggestion carries a factual reason (“Common need here”, “You chose this here before”); usage and confirmed associations are written only when the person presses **Say it**, not on a tile tap; hide/show control; deterministic ranking in `graph.ts` with 10 unit tests |
| Personal Communication Graph | **Implemented and tested** | IndexedDB v6 `associations` stores confirmed context→concept counts; the optional `/studio` explorer renders contexts, concepts, packs, gestures and preferences as an SVG graph with filters, zoom, keyboard-operable nodes, link deletion and no hidden inference |
| Communication Repair Agent | **Implemented and tested** | Incomplete messages trigger structured choices instead of guessing: “I want …” → food/drink; “Where …?” → place; “Go” → destination; “Why?” → reason; “Say as it is” dismisses the prompt; repair choices are logged |
| Bidirectional understanding | **Implemented and tested** | `ai.simplify` returns a summary, ordered steps and preserved conditions; verified on a school-morning instruction with a time limit, a negation and a nurse condition — all three survived; original text always available; offline failure keeps the original message |
| Adaptive routine help | **Implemented and tested** | “I cannot find what I need” offers repeat, ask someone (speaks a help phrase) or leave for later; skipped steps are listed on the finish screen with a direct return; no automatic decision |
| Communication Replay Lab | **Implemented and tested** | Bounded local event log (300 actions) records selections, accepted suggestions, repairs, say actions and measured durations; Studio shows average/maximum times and clears on request; no audio or images are stored |
| Intelligence Studio | **Implemented and tested** | `/studio` linked from Settings, not the home screen; graph explorer, leave-one-out personal gesture test, held-out real-gesture rejection test, replay timeline, and an explicit “what this does not claim” section; axe WCAG A/AA scan: 0 violations |
| Homepage identity | **Implemented and tested** | “Technology that learns your language.” with Express / Understand / Grow cards above the unchanged four modules; mobile 375 px, tablet and desktop layouts checked with no horizontal overflow |
| Response choices in the screen language, speech in the spoken language | **Implemented and tested** | Malayalam screen with English speech: choices and previews render in Malayalam, the preview shows “Will say: I want tea.” |
| Scanning reaches the header and QuickBar | **Implemented and tested** | Header Back/Home/Language/Settings and the Help/Yes/No/Stop bar are in the scan order; with the passport card open, only its Print and Close controls are highlighted |
| One answer per learning activity | **Implemented and tested** | Three rapid taps on the correct tile counted once; a lesson with one deliberate wrong answer stored 2 of 3 |
| Stale AI replies are discarded | **Implemented and tested for suggestions** | Asking for alternatives and then adding a word leaves no stale suggestion panel; sequence guards also cover RESPOND analysis/repair and SHOW analysis |
| SHOW camera / photo recognition | **Implemented and tested** | Pug photo → “dog”, “shirt”, 5 candidate messages |
| Save recognised word to the board | **Implemented and tested** | Appeared under “My words” and in Settings |
| LEARN from a topic | **Implemented and tested** | “Colours around us” → 4 sections, example, 4 activities, vocabulary |
| LEARN from an object, a page photo, a PDF, pasted text | **Implemented, partially exercised** | Object and topic paths verified; page/PDF/text paths share the same validated lesson pipeline but were not run end to end in the browser during this build |
| RESPOND microphone capture | **Implemented** | `MediaRecorder` path; permission prompts depend on the device |
| RESPOND speech-to-text | **Implemented, tested at API level** | `scribe_v2` transcribed Malayalam; `whisper-1` fallback |
| Recorded multilingual speech (TTS) | **Implemented and tested** | `/api/tts` returned 24 kHz WAV for English, Malayalam and Hindi; each clip was transcribed back **exactly** by an independent speech-to-text service |
| Malayalam / Hindi interface | **Implemented and tested** | Full Malayalam interface rendered in the browser |
| Scanning, keyboard, high contrast, text and tile sizing | **Implemented and tested** | Audit of all six routes: one `h1`, landmarks, no unnamed controls or missing `alt`, no duplicate ids, no positive `tabindex`; QuickBar last in tab order; header, board and QuickBar all scan; Space activates the highlighted control; contrast 14.16:1 muted / 9.58:1 primary / 19.8:1 QuickBar in high-contrast mode |
| Offline board and device-voice speech | **Implemented and tested with the server stopped** | Production build: `/`, SPEAK, SHOW, LEARN and Settings load from a per-build precached chunk manifest; the cache is versioned so a rebuild cannot leave stale chunks; AI and recorded speech need a connection |
| PWA install | **Implemented** | Manifest, maskable icon, shortcuts, service worker |
| Accounts, sync, clinician tools, eye gaze | **Planned** | See `docs/roadmap.md` |

**Not claimed:** EXPRESS has not been clinically evaluated, has not been tested with screen readers or real switch hardware, and makes no therapeutic claims. See `docs/evaluation.md` and the audit section of `docs/testing-report.md`.

### Measured this round

These are automated technical measurements, not user studies. Full method and raw data: `docs/evaluation.md`.

| Measurement | Result | How it was measured |
|---|---|---|
| Personal gesture recognition, held-out accuracy | **15 / 22 (68.2%)** | 22 hand shapes extracted by MediaPipe from public photos of four gestures; each sample tested against the other 21 with the app's own `normalizeHand` and nearest-neighbour classifier. No misclassifications: all 7 errors were safe rejections. This is a cross-photo benchmark, not the person's own calibration. |
| Novel gesture rejection | **19 / 22 (86.4%)** | Each gesture hidden entirely from the profile, then its samples presented; a safe recogniser should reject all of them. |
| Classifier latency | **0.008 ms mean** over 1,000 runs (22-sample profile) | `performance.now()` in Node; excludes camera and MediaPipe inference. |
| Context recommendations vs plain board | **18 actions baseline vs 19 with context** for a three-message hospital visit | Scripted browser clicks including Say it and Clear. Recommendations did **not** reduce taps in this scenario; their measured benefit is surfacing 8 relevant choices without a category search, at the cost of one context tap. |
| Static-board comparison (earlier round) | “I want water” 5 selections / 1.10 s vs 3 / 0.60 s on a 24-word static board | Automated, 200 ms pacing; excludes visual search and fatigue. |
| Accessibility | **0 axe WCAG 2.1 A/AA violations** on `/`, `/speak`, `/respond`, `/studio` | axe-core in headless Chromium at 1280 px; graph nodes additionally verified focusable and operable with Enter. |
| Responsive layout | No horizontal overflow at 375, 768 and 1280 px on `/`, `/speak`, `/respond`, `/studio` | Headless Chromium full-page captures and `scrollWidth` check. |

**Honest gap:** the gesture pipeline was exercised with a prerecorded hand image through Chromium’s fake camera, not a physical camera or a person; microphone denial and typed conversation paths were exercised, but live speech capture depends on the device; a real Manus agent task still requires `MANUS_AGENT_API_KEY`. The gesture numbers use real hand photographs, not a live person.

---

## Run it

Requirements: Node.js 20+, pnpm 9+.

```bash
pnpm install
cp .env.example .env      # fill in MANUS_API_URL / MANUS_API_KEY (see below)
pnpm dev                  # http://localhost:3000
```

To enable the optional agent workflows, also set `MANUS_AGENT_API_KEY` (a Manus API v2 key, separate from the proxy key) and see [`docs/manus-agent.md`](docs/manus-agent.md).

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
                  MessagePreview, SceneBoard, ScanProvider, CameraCapture
  lib/            concepts.ts (vocabulary), sentence.ts (engine), speech.ts,
                  storage.ts (IndexedDB), i18n.ts, image.ts, pdf.ts,
                  lesson.ts (lesson steps), progress.ts (adaptive review)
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
| [`docs/manus-agent.md`](docs/manus-agent.md) | Manus API v2 agent tasks: endpoints, lifecycle, privacy, limits and costs |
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
- **Multi-turn conversation needs a microphone.** When none is available the conversation falls back to typing each partner turn; it never pretends to have heard anything.
- **Scene hotspots are estimates.** AI boxes are normalised to the photo and can be corrected or added by hand, but accuracy in cluttered rooms has not been measured. On one ordinary living-room photo the localiser returned no objects at all; the manual path is the fallback and was verified.
- **Word-by-word boards need more selections than phrase boards.** In automated measurements, “I want water” took 5 selections in EXPRESS versus 1 on a 12-phrase static board (3 on a 24-word board). QuickBar Help is already one selection. Phrase shortcuts are meant to narrow the gap but could not be demonstrated without a Manus key.
- **Personal gestures are experimental.** Training and recognition run locally, unknown movements are rejected, and nothing is spoken without confirmation. Accuracy depends on camera, lighting and how many samples were recorded. The classifier was benchmarked on 22 real hand photos (15/22 correct, 0 wrong gestures, 19/22 unseen gestures rejected), and the browser pipeline was exercised with a prerecorded hand image; no physical camera, tremor, skin-tone or multi-user study has been run. Leave the toggle off unless a caregiver can test it with the person first.
- **Recorded speech needs a connection.** Offline, the device voice is used, whose Malayalam and Hindi quality varies by platform.
- **No accessibility certification.** ARIA, focus order, target sizes and scanning were implemented deliberately but not audited with assistive technology.
- **Single user per device.** There is no account model, no sync and no role separation beyond the caregiver settings screen.

## Credits

Built with React 19, Tailwind CSS 4, wouter, tRPC 11, pdfjs-dist and lucide icons, on the Manus platform proxy. Full list in [`docs/attribution.md`](docs/attribution.md).
