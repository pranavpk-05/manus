# EXPRESS — requirements

EXPRESS is an assistive communication and learning app for adults with speech and language difficulties (aphasia after stroke, cerebral palsy, motor speech disorders, autism with complex communication needs, progressive conditions). It is built around one loop: **Discover → Understand → Remember → Communicate → Apply**.

This file records what the product must do and how the implementation answers each requirement. The status column uses four honest levels:

- **Implemented** — code exists and works end to end in the running app.
- **Tested** — exercised in the cloud browser and/or by automated tests during this build; results in `docs/testing-report.md`.
- **Partial** — works for the common case, with known gaps listed in `README.md`.
- **Planned** — designed but not built.

## 1. Communication modules

| # | Requirement | Status | Where |
|---|---|---|---|
| R1 | Four modules: SPEAK (express), SHOW (show something), RESPOND (understand someone), LEARN (learn about something) | Implemented, tested | `client/src/pages/{Speak,Show,Respond,Learn}.tsx` |
| R2 | Every module follows Select → Confirm → Communicate; nothing is spoken or sent without an explicit confirm | Implemented, tested | Tile selection → preview → “Say it” → full-screen message overlay |
| R3 | Board layout stays stable; personal suggestions are separate from the fixed board | Implemented, tested | “Often used” strip above the board; board order never reshuffles |
| R4 | Message construction is semantic: order, negation, attributes and question form survive | Implemented, tested | `client/src/lib/sentence.ts`, 12 unit tests |
| R5 | Optional clarification (e.g. pain → which body part) without forcing a follow-up | Implemented, tested | Clarification panel with a “Just say this” escape |
| R6 | AI offers alternative sentences, never replaces the person’s choice | Implemented, tested | `ai.suggest` + “More ways to say it” |
| R7 | Repair when a partner misunderstands | Implemented (unit-level AI verified via typed input) | `ai.repair` + repair panel in Respond |
| R8 | Always-available Help / Yes / No / Stop bar that no setting can disable | Implemented, tested | `client/src/components/QuickBar.tsx` |

## 2. Vision (SHOW / LEARN)

| # | Requirement | Status | Notes |
|---|---|---|---|
| R9 | Real camera capture on mobile, file picker everywhere | Implemented, tested | `CameraCapture.tsx` (getUserMedia, rear camera), labelled file input fallback |
| R10 | Real vision model identifies plausible objects, offered as possibilities | Implemented, tested | Pug photo → “dog”, “shirt” + 5 candidate messages |
| R11 | Save a recognised object as a personal word with the photo | Implemented, tested | “Save to my words”, appears on the board and in Settings |
| R12 | Lessons from a photographed object, a page, a PDF or pasted text | Implemented, tested (topic + object); PDF/text path implemented, not yet exercised in-browser | `ai.lessonFromObject`, `ai.lessonFromImagePage`, `ai.lessonFromText`, `pdf.ts` (pdfjs-dist) |

## 3. Speech (RESPOND)

| # | Requirement | Status | Notes |
|---|---|---|---|
| R13 | Real microphone capture with a visible recording state and timer | Implemented, tested (browser recording path exercised; permission dialog behaviour depends on device) | `startRecording()` in `speech.ts` |
| R14 | Real speech-to-text, Malayalam-aware | Implemented, tested at API level | `scribe_v2` with ISO-3 language hint, `whisper-1` fallback |
| R15 | Partner’s words simplified into an accessible question plus answer choices | Implemented, tested | Typed “tea or coffee, sugar?” → 6 coherent choices |
| R16 | Typed fallback when the microphone is unavailable or unwanted | Implemented, tested | Respond start screen |
| R17 | Repair loop after an answer | Implemented | Repair panel reuses `ai.repair` |

## 4. Learning

| # | Requirement | Status | Notes |
|---|---|---|---|
| R18 | Lessons from everyday topics with sections, an example, comprehension activities and vocabulary | Implemented, tested | “Colours around us” → 4 sections, 4 activities, gentle feedback |
| R19 | Feedback never says “wrong”; a second miss reveals the answer and an explanation | Implemented, tested | Dashed tile + “Not quite” + explanation |
| R20 | Vocabulary flows back into communication | Implemented, tested | “Save words” → board tab “My words” |

## 5. Language

| # | Requirement | Status | Notes |
|---|---|---|---|
| R21 | English, Malayalam, Hindi for interface and output, chosen independently | Implemented, tested | Settings → Screen language / Spoken language |
| R22 | Shared language-independent vocabulary (pictures, not translations of the UI) | Implemented | 175 core concepts with three labels and pictogram keys |
| R23 | Natural Malayalam and Hindi, not word-by-word translation | Implemented for core templates (reviewed by construction), AI prompts instruct natural forms | `sentence.ts`, `service.ts` prompts |

## 6. Accessibility

| # | Requirement | Status | Notes |
|---|---|---|---|
| R24 | Single-switch scanning with a clear highlight | Implemented, tested (highlight observed; switch hardware not tested) | `ScanProvider.tsx`, `.scan-focus` |
| R25 | Full keyboard operation with visible focus | Implemented | Native buttons, `:focus-visible` outline, skip link |
| R26 | Screen-reader semantics: landmarks, labels, live regions, pressed states | Implemented, not formally audited | ARIA attributes throughout; no assistive-technology audit yet |
| R27 | Targets ≥ 56 px | Implemented | `.btn` 56 px, `.btn-lg` 64 px, tiles 96–150 px |
| R28 | Adjustable text (3 sizes), tile size (3), buttons per row (2/3/4), high contrast, reduced motion | Implemented, tested (text/tile/row) | `index.css` data attributes, Settings |
| R29 | Spoken guidance and labels on demand | Implemented | `audioGuidance`, per-tile speech |

## 7. Offline and privacy

| # | Requirement | Status | Notes |
|---|---|---|---|
| R30 | Installable PWA | Implemented | `manifest.webmanifest`, icons, service worker, shortcuts |
| R31 | Essential communication works offline | Implemented, partial | Board, sentences, saved words, lessons, settings and device speech work offline; AI vision/language help and server voice need a network |
| R32 | No forced login; data stays on the device | Implemented | IndexedDB only; no accounts; export/erase in Settings |
| R33 | Secrets only on the server | Implemented | All model calls go through the server proxy |

## 8. Caregiver tools

| # | Requirement | Status | Notes |
|---|---|---|---|
| R34 | Add familiar photo words with AI-translated labels | Implemented, tested (translation path), photo-add path implemented | Settings → My words |
| R35 | Settings can never remove Help/refusal | Implemented | Quick bar is unconditional |
| R36 | Export and erase all data | Implemented | Settings → Save a copy / Delete all saved data |

## 9. Out of scope for this build

Accounts, cloud sync between devices, clinician dashboards, insurance or clinical claims, eye-gaze input, and any statement of clinical benefit. These are listed in `docs/roadmap.md`.
