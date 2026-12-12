# Functional testing report

This report records what was actually run, on what, and what was observed. It separates automated tests from manual browser sessions and states plainly what was not tested.

Environment: Manus cloud sandbox (Ubuntu), Node 20, pnpm 9, Chromium driven through the Manus browser tool and through Playwright for screenshots. The application ran from source with `pnpm dev` on port 3000, with the platform AI proxy configured. Dates: 12 December 2026.

## Automated tests

`pnpm test` — vitest 2.1.9, run after the upgrade round.

```
✓ client/src/lib/sentence.test.ts (12 tests) 33ms
✓ client/src/lib/lesson.test.ts (4 tests)
✓ client/src/lib/progress.test.ts (4 tests)
✓ client/src/lib/scene.test.ts (4 tests)
✓ server/auth.logout.test.ts (1 test) 6ms
✓ server/platform.test.ts (7 tests) 32ms
Test Files  6 passed (6)
     Tests  32 passed (32)
```

The 24 project tests cover the sentence engine (12), the lesson step/completion reducer (4), adaptive progress and review scheduling (4) and scene bounding-box normalisation (4). The sentence-engine cases are:

| Case | Input | Expected and observed |
|---|---|---|
| Statement with attribute | I, want, water, cold | "I want some cold water." |
| Negation | I, not, like, food | "I do not like this food." |
| Fixed phrase | pain, head | "I have a headache." |
| Question | where, toilet | "Where is the toilet?" |
| Modal + verb + place | I, want, go, home | "I want to go home." |
| Same in Malayalam | I, want, go, home (ml) | "എനിക്ക് വീട്ടിൽ പോകണം." |
| Different modal | I, need, go, home | "I need to go home." |
| Hindi punctuation | question in Hindi | Danda (।) normalised, no doubled punctuation |
| Single word | Help | "Help." |
| Empty selection | — | Empty string, no crash |
| Fallback | unusual label sequence | Literal labels, flagged as ungrammatical |
| Language independence | same concepts in en/ml/hi | Same structure, language-specific output |

The remaining 8 tests belong to the starter template (logout, platform session binding) and confirm the template was not broken.

`pnpm check` — TypeScript with no emit: passes. `pnpm build` — production build of client and server: exit 0.

## Manual browser sessions

Each row is a session performed in a real browser against the running application. "Observed" means what was on screen or in the network log, not what was intended.

| # | Screen | Action | Observed |
|---|---|---|---|
| 1 | Home | Open the app | Four module cards, quick bar (Help, Yes, No, Stop) pinned at the bottom, language selector |
| 2 | SPEAK | Tap I, then want | Sentence line shows "I want something."; "Say it" enabled; AI suggestions panel offers complete sentences |
| 3 | SPEAK | Switch board to Malayalam | Malayalam labels render; a saved word "പട്ടി" appears under My words |
| 4 | SPEAK | Tap Say it | Confirmation overlay opens with the large sentence and a spoken version; focus moves to Say it; Escape closes |
| 5 | SPEAK | Undo and Clear | Selection removed one tile at a time; Clear empties the sentence and disables Say it |
| 6 | SHOW | Upload pug photo (no camera in sandbox) | "dog" (likely) and "shirt" (possibly); short description; 5 candidate messages |
| 7 | SHOW | Save "dog" to words | Word appears under My words and in Settings; no overlay opens on save |
| 8 | RESPOND | Type partner question "Would you like tea or coffee, and do you want sugar?" | One simplified question; 6 coherent first-person answers including refusal options |
| 9 | RESPOND | Choose an answer | Answer is spoken and shown; repair panel available if the partner replies |
| 10 | LEARN | Topic "Colours around us" | Lesson with 4 sections, a worked example, 4 comprehension activities, vocabulary; wrong answer gives gentle feedback and explanation; correct answer confirmed |
| 11 | LEARN | Leave and return | The saved lesson is still listed and reopens |
| 12 | Settings | Switch interface language to Malayalam | Entire interface switches; speech language stays independently selectable |
| 13 | Settings | Turn on scanning | One element highlighted at a time; highlight visible; speed slider changes interval |
| 14 | Settings | Change text size and tile size | Board tiles and text resize immediately |
| 15 | Settings | High contrast | Palette switches to black on white with stronger borders |

### API-level checks (outside the browser)

| Check | Result |
|---|---|
| Vision with a JPEG data URL | Returned structured JSON with objects, confidence, icon names, options |
| Text completion with JSON schema | Valid JSON matching schema |
| TTS, Malayalam, one sentence | Audio returned in about 4 seconds; plays in browser |
| TTS, English | Audio returned; voice Kore |
| STT, Malayalam recording, `scribe_v2` with `mal` | Correct Malayalam transcript |
| STT, same recording, `whisper-1` | Returned Tamil script — wrong language; confirms the fallback order matters |
| `/api/health` | 200 |
| `/api/tts/status` | Reports whether recorded speech is enabled |
| Rate limit | Exceeding a bucket returns `TOO_MANY_REQUESTS`, not a silent failure |

### Bugs found and fixed during testing

| Bug | Cause | Fix |
|---|---|---|
| Nested `<span>` warning on Home | Invalid markup in module card | Restructured |
| Overlay did not manage focus | Missing focus handling | Focus moves to Say it and is restored on close |
| Saving a word opened the message overlay | Save path called `announce` | Save is silent |
| Lesson generation rejected by schema | Activities max was 3, model returned 4 | Raised to 4, max tokens 3600 |
| AI suggestions returned 2 or 4 sentences | Prompt not strict | Prompt requires exactly 3 complete sentences |
| RESPOND answers in third person | Prompt ambiguity | Prompt requires first-person answers |
| Duplicate Next buttons on activities | Two render paths | Removed one |
| Buttons wrapped text at small widths | No `nowrap` | `.btn` nowrap; min heights 56/64 px |
| Sticky header overlapped content | Offset | `top-[60px]` |
| Lesson error left a blank page | Error state not reset | Returns to the topic picker |
| Repair panel showed English labels in Malayalam | Prop not passed | `lang` prop added |
| Hindi question mark doubled | Danda plus "?" | Normalised |

## Upgrade round — fixes, scenes, adaptive learning, conversations

Starting checkpoint: commit `3b0ba6a`. The same sandbox and browser were used; every row below was performed against the running application with the platform AI proxy configured.

### Critical fixes

| # | Fix | What was run | Observed |
|---|---|---|---|
| 1 | Lesson completion reachable | Generated a Malayalam "Shapes Around Us" lesson, stepped Next from 1/7 to 7/7 | Completion screen appeared with vocabulary; "Save these words" added them to SPEAK; the previous clamp is gone |
| 2 | Per-object SHOW suggestions | Uploaded the pug photo, selected "dog", then "sweater" | The option list changed with the selected object instead of keeping stale suggestions |
| 3 | Separate interface, partner and output languages | Settings: screen English, partner Malayalam, spoken English; generated a lesson | Lesson text and speech used Malayalam, controls stayed English; `/api/tts?lang=ml` returned 200 `audio/wav` (203,600 bytes); the lesson reopened later still in Malayalam |
| 4 | TTS cancellation | Said a sentence, pressed Stop | Speech stopped immediately; the button flipped back from "Stop" to "Say it"; `speaking` returned false; stale audio cannot resume (generation counter + `AbortController`) |
| 5 | Modal focus trapping and restore | Opened the message overlay, pressed Tab repeatedly and Escape | Tab wrapped inside the dialog; Escape closed it. With a trigger that had unmounted (RESPOND preview → Say it) focus landed on `<body>` — see the bug row below; after the fix it lands on the first control in `<main>` |
| 5 | Switch scanning scope and text fields | Enabled scanning, opened the Help overlay, pressed Space inside a textarea | Highlight stayed inside the overlay; Space typed a space in the field without activating a scanned button |
| 5 | Preview before AI speech | Chose a RESPOND answer | A "Check the message" card with Say it / Discard appeared; nothing was spoken before Say it |

### New features

| Feature | What was run | Observed |
|---|---|---|
| A. Visual scenes | Uploaded the pug photo, created a talking picture | AI returned 5 hotspots with normalised boxes; tapping the dog offered 3 messages; added a manual "Food" hotspot, removed it, named the scene "Pug photo", saved and reopened it from My places |
| A. Scene storage | Inspected IndexedDB after saving | Database `express` version 2 with stores `concepts, lessons, progress, results, scenes, settings, usage`; one scene with 5 hotspots |
| B. Adaptive progress | Completed a lesson and answered activities | Concept-level results stored; the due-review chip appeared; answering "Yes, that is right." rescheduled the item and emptied the review list |
| B. Alternative explanation | On a lesson section, requested another explanation | A second, shorter explanation in the lesson language appeared; "Show me" played it |
| B. Vocabulary transfer | "Save these words" → SPEAK → My words | Saved lesson words (plate, tile, sign) appear as SPEAK tiles and speak in the output language |
| C. Consent-based conversation | Started a conversation | Consent screen explains that the microphone is used only during the conversation; no recording is kept |
| C. Multi-turn RESPOND | Typed a partner turn, then another | Turns listed ← walk / → Yes… / ← Where shall we go?; answers changed with the retained history |
| C. Repair and refusal | Used Clarify and the permanent options | Repair panel and "No, thank you" / "Something else" remain available every turn |
| C. Duplicate answers | Ran several questions | Duplicate "No, thank you" / "Something else" tiles that the model also returned are filtered; one of each remains |
| C. Microphone unavailable | Pressed Listen in the headless browser | An error banner now says the microphone could not be used and a typed turn input is offered; nothing pretends to listen |

### Offline check

`pnpm build`, then `NODE_ENV=production node dist/index.js` on port 3010, loaded once online so the service worker installed, then the server was stopped and the pages were reopened.

| Step | Result |
|---|---|
| First attempt, route never opened online | **Failed**: `/show` raised "Failed to fetch dynamically imported module" because lazy chunks were only cached after a visit |
| Fix | Build emits `/asset-manifest.json`; the service worker (cache `express-shell-v2`) precaches every JS/CSS chunk at install |
| After the fix, server stopped | Home, SPEAK, SHOW and LEARN all loaded from cache; tapping Yes on SPEAK built and displayed the message |
| Limits | AI, recorded speech, transcription and scene creation need a connection and fail with a message; data is per browser origin, so the production build on a new port started with no saved words |

### Bug found in this round

| Bug | Cause | Fix |
|---|---|---|
| Focus fell to `<body>` after closing a message opened from a preview whose button unmounts | The overlay effect depended on the `closeOverlay` identity, so it re-ran while open and saved the dialog's own Close button as "previous focus" | Effect depends only on whether a message is open; saved trigger ignores elements inside the dialog; restore falls back to the first control in `<main>`. Retested: focus landed on "Listen again" inside `<main>` |

### Personal gestures (D) deferred in that round

Gesture registration and recognition were **not** built. The request allowed D only if A–C were stable, and the remaining risks were not acceptable in this round: MediaPipe's wasm and model files would need to be vendored for offline use, camera permission and lighting vary widely on the devices this app targets, and no accuracy figure could be established without a real multi-session recording study. Documenting it as planned is more honest than shipping a recogniser whose error rate is unknown. It stays in `docs/roadmap.md`.

(An experimental local version was added in the independence round below, once the wasm and model could be vendored.)

## Manus agent integration

The agent round added two test files. `server/agents/schemas.test.ts` (8 tests) validates the three structured-output schemas: a well-formed pack passes, unknown icons are normalised to "idea", out-of-range phrase counts and oversized strings are clamped, and objects with missing fields or wrong types are rejected before anything reaches the UI. `server/agents/runner.test.ts` (4 tests) runs the job manager against a mocked `fetch`:

| Case | Expected and observed |
|---|---|
| Task reports `stopped` while `has_running_background_jobs: true` | Job stays `running`; no result is read early |
| Task enters `waiting` | `task.stop` is called; job ends `error` with code `needs_input` |
| User cancels a running job | `task.stop` is called; status `cancelled` |
| No `MANUS_AGENT_API_KEY` | Request is refused with `not_configured` before any HTTP call |

`pnpm test` after the round: 8 files, 44 tests, all passing. `pnpm check` and `pnpm build` pass.

In the browser (Settings, localhost:3000), with "Allow background agent tasks" on and the key absent, the status card reads "The agent is not set up on this server yet. Everything else works." and pressing "Make this pack" is refused with a clear message; no request leaves the browser. With the toggle off, the refusal names the toggle. The editable pack preview and shortcut approval list were exercised with hand-made result objects (phrase removed, phrase restored, shortcut approved) and the saved pack appeared in SPEAK's Packs tab.

**Not yet demonstrated:** a live Manus task. The `MANUS_API_KEY` available in this sandbox is a forge.manus.ai proxy key; `GET https://api.manus.ai/v2/user.me` returns 401 with it, and no Manus API v2 key was available. The integration therefore remains "implemented and unit-tested against the documented API", not "demonstrated end to end", until a key is supplied and the three workflows are run for real. Credits were not spent and no task was created.

## Independence round — rehearsal, routines, passport, gestures and fixes

Starting checkpoint: tag `checkpoint-pre-agent-v2` (`1a8630f`), agent integration at `f7a3fa6`. Same sandbox, same browser, `pnpm dev` on port 3000, screen language Malayalam for the language test and English otherwise. Dates: 12 December 2026.

### Automated tests

`pnpm test` after this round: **10 files, 57 tests, all passing**; `pnpm check` passes. Two new files cover the rehearsal builder (`rehearsal.test.ts`) and the gesture normaliser/classifier (`gesture.test.ts`). The classifier tests train on synthetic landmark sets and test on unseen rotations and scales: accuracy above 90%, and an unrelated hand shape is rejected as unknown.

### New features

| Feature | What was run | Observed |
|---|---|---|
| Conversation rehearsal | LEARN → approved pack “Hospital visit (test)” → Start | 2 steps, each with three pack phrases; each phrase gives its own branch reply; no score; “Yes, that felt right” → finish summary; the same choice was offered first after Start again as “Your usual choice”; preference stored in IndexedDB `rehearsal` |
| Daily routines | LEARN → template “My morning” → edit → save → play | 6 steps; Back disabled at step 1; Next, Skip and Repeat work; audio per step; finish summary; routine stored in IndexedDB `routines` and listed after reload |
| Communication passport | Settings → “Open my card” with name “Asha” | Full-screen card showing name, preferred/other languages, two interaction preferences, privacy note and a Print button; no diagnosis field exists in the form, the data type or the card |
| Personal gestures, assets | SPEAK → Personal gestures → Start camera | MediaPipe JS (213 KB), `vision_wasm_internal.wasm` (14.7 MB) and `hand_landmarker.task` (7.8 MB) all returned 200; the panel then reported “The camera is not available. The rest of the board still works.” |
| Personal gestures, detection | Ran `HandLandmarker` in image mode on a real open-palm photo and on the app icon | Hand photo: 1 hand, handedness “Right”, 42 normalised features; icon: 0 hands. This exercises the same model, wasm and normaliser as the camera path |
| Gestures toggle | Settings → Personal gestures (experimental) | Off by default; when on, a “Personal gestures” tab appears in SPEAK |

### Fixes

| Fix | What was run | Observed |
|---|---|---|
| Scanning reaches header and QuickBar | Enabled scanning in Settings | Back, Home, Language and Settings were highlighted in DOM order; all four Help/Yes/No/Stop buttons are scan targets (60 px high, fixed bottom bar) |
| Dialog scanning scope | Opened the passport card while scanning | Only “Print” and “Close” received the highlight across 6 seconds; nothing behind the card was highlighted |
| Interface vs output language | Screen Malayalam, spoken English, partner English; typed “Would you like tea or water?” | Question, answer choices and preview label in Malayalam; the preview's “Will say” line showed “I want tea.” in English |
| Learning score inflation | Answered the circle activity with three rapid taps; answered the square activity wrong; answered the triangle activity correctly | Only one tile stayed selected; the stored lesson result was 2 of 3, not 4 or more |
| Learning score, same-frame taps | Five clicks on the correct tile within one frame | Initially stored 3 of 3 because state had not re-rendered; added a ref guard, repeated the run and stored 2 of 3 as expected |
| Stale AI suggestions | Built “I want”, asked for more ways, immediately added “Yes” | After the request finished, the board read “I want Yes — I want something.” and no suggestion panel appeared; the earlier request could not overwrite the newer board |
| Rehearsal summary wording | Finished a rehearsal | Changed “2 Yes, that felt right” to “2 phrases felt right” (new `feltRightCount` key in all three languages) |
| Passport background | Opened the card | Overlay is now fully opaque (`bg-background`) instead of 95% with a blur |

### Not verified in this round

- **Live camera gesture capture and recognition.** The sandbox has no camera. Training-sample capture, live classification and the confirmation dialog on a video stream were not exercised; only the model, wasm and normaliser were verified with a still photo.
- **Real-world gesture accuracy.** The classifier was measured on synthetic landmarks only. Lighting, distance, skin tone, hand size and tremor are untested.
- **Microphone paths** for RESPOND and conversation, as in earlier rounds.
- **A live Manus agent task**, unchanged from the previous section.

### Storage and data changes

IndexedDB `express` is now version 5 with additional stores `routines`, `rehearsal`, `passport` and `gestures`. The export bundle is version 4 and adds routines, rehearsal preferences, the passport and the gesture profile; older bundles still import. Photos used in routines are stored as data URLs on the device only.

## What was not tested

- **Camera capture** in a real browser with a physical camera. The sandbox has no camera; the file-upload path uses the same recognition pipeline, but permission handling and the live preview were only inspected in code.
- **Microphone capture in the browser.** Speech recognition was tested by posting a recording to the API; the `MediaRecorder` path was not exercised end to end in the browser because the sandbox has no microphone.
- **PDF and pasted-text lessons end to end.** They share the lesson schema and validation with the verified topic path, but were not run through the UI.
- **Screen readers** (VoiceOver, TalkBack, NVDA, JAWS).
- **Real switch hardware** (a Bluetooth switch mapped to Space). Scanning was tested with keyboard and tap.
- **Installation on iOS and Android home screens.**
- **Offline behaviour with a real network cut** (airplane mode / Wi-Fi off). The production server was stopped instead; the browser still had loopback access, so this exercises the service worker cache but not DNS or radio failures.
- **Scene recognition on real rooms.** Only the pug test photo was used; hotspot accuracy in cluttered rooms is unknown.
- **Live gesture recognition.** MediaPipe loading, still-image hand detection and the synthetic classifier were verified; live camera capture, calibration on a person and real recognition accuracy were not.
- **Load, concurrency and long sessions.**

These gaps are the basis for the limitations in the README and for the roadmap.

## Final audit round — 12 December 2026

Starting checkpoint `checkpoint-independence-v1` (`30164a9`), published at `https://express-iadxfcpk.manus.space`. Same sandbox and browser, `pnpm dev` on port 3000 and the production build served on port 3010. All results below were observed; nothing is a user study or a clinical outcome.

### Automated tests and build

`pnpm check` passes. `pnpm test`: **10 files, 59 tests, all passing** (two new sentence tests for Yes/No answers). `pnpm build` succeeds; the production client is about 105 KB for the server bundle plus hashed route chunks.

### Responsive layout

Every route was loaded in a same-origin 375 × 812 iframe with the text scale at **A++ (root font 21 px)** and high contrast on, then measured with `scrollWidth` vs `clientWidth`:

| Route | Before | After |
|---|---|---|
| `/` | 360 / 360 | 360 / 360 |
| `/speak` | 360 / 360 | 360 / 360 |
| `/show` | **398 / 360** | 360 / 360 |
| `/respond` (Malayalam) | **376 / 360** | 360 / 360 |
| `/learn` | 360 / 360 | 360 / 360 |
| `/settings` | 360 / 360 | 360 / 360 |

Fixes: grid children now get `min-width: 0` (one long label was forcing a 382 px track on SHOW); `.btn` labels wrap instead of using `nowrap`, which clipped Malayalam and Hindi button text and pushed RESPOND sideways; header titles no longer truncate on phones and all header buttons are at least 44 × 44 px; Settings remove-word buttons are 44 px tall; the settings page title reads “Settings” instead of “Caregiver settings”. Tablet 768 × 1024 and desktop 1280 × 800 screenshots of all six routes were reviewed: no horizontal overflow, no clipped headings. The SPEAK category strip scrolls horizontally by design and is visibly clipped at the right edge on narrow screens.

### Accessibility

An audit script on all six routes found: no unnamed buttons or links, no image without `alt`, exactly one `h1` per route, `header`/`nav`/`main` landmarks, no duplicate ids, no positive `tabindex`, and no unlabelled inputs (the hidden photo input now has `aria-label="Choose a photo"`). The QuickBar is last in DOM order, so Tab reaches Help/Yes/No/Stop after the page content; the skip link is first. A scripted `Space` press on a highlighted scan target navigated to Settings, confirming scan activation; scan order sampled as Home → Language → Settings → the four module cards → lesson → Help → Yes → No → Stop. In SPEAK, the scan highlight moved onto tiles and selecting one added it to the message bar. The overlay focus trap, Escape handling and focus return were re-checked earlier in this round.

Contrast in high-contrast mode (computed colours converted through a canvas because Tailwind 4 emits oklch): muted text **14.16:1**, primary button text **9.58:1**, QuickBar **19.8:1**. All exceed WCAG AA.

### Language, speech and microphone

| Check | Observed |
|---|---|
| Malayalam and Hindi interface | Full interfaces rendered with correct conjuncts and no overflow at 375 px; settings footer and the six situation-pack names were still English and are now translated (`sitHospital` … `wordsAvailable`) |
| Recorded speech | `POST /api/tts` returned 200 `audio/wav`, 24 kHz mono for English, Malayalam and Hindi; durations 1.44 s, 2.04 s and 2.08 s for “I need water” / “എനിക്ക് വെള്ളം വേണം” / “मुझे पानी चाहिए” |
| Speech intelligibility | Each generated clip was transcribed by an independent speech-to-text service: **exact match in all three languages**, including Malayalam script |
| Microphone permission denied | RESPOND showed “Microphone permission is needed. You can type instead.” and kept the typed question field usable |
| TTS status | `/api/tts/status` → `{"enabled":true}` |

### Workflows

| Workflow | What was run | Observed |
|---|---|---|
| RESPOND typed | “Do you want some water?” → Show my answers | 6 choices: Yes / No / say again / don’t understand / refusal / Something else; choosing one opens the “CHECK THE MESSAGE — This was suggested by AI” preview with Say it and Discard; only Say it speaks; a repair panel follows |
| SHOW photo | Uploaded a 485 KB living-room photo through the file input | Description plus four objects (sofa, table, cup, fireplace); selecting “table” replaced the sofa suggestions with table-specific ones (regression fixed earlier) |
| SHOW scene, AI | “Make a talking picture” → same photo | The scene localiser returned “I could not find objects in this photo. You can add them by hand.” — the object-recognition path worked, the scene path did not on this photo |
| SHOW scene, manual | Tap photo → Water → name “Audit room” → Save | Hotspot saved, scene reopened from My places and the hotspot offered “Water — Help me with this” |
| Camera unavailable | “Make a talking picture” without a camera | “I cannot use the camera” with Choose a photo / Close; no crash |
| LEARN completion | Saved lesson “Shapes Around Us”, 7 steps | Reached 7/7 and the “Lesson finished” screen with circle/square/triangle, Save these words, Use in Speak, Another lesson; the words then appeared in SPEAK’s Learning tab; IndexedDB `progress` stored attempts, correct, ease, interval and due date |
| LEARN score inflation | Repeated clicks on the same wrong option | Fixed: the same wrong option no longer records another attempt; two new unit tests cover Yes/No answers after want/need/like, which previously dropped “Yes” and said “I want something.” |
| Rehearsal | Hospital pack, chose “I need help” | Partner reply, “YOU CHOSE … Will say: I need help, please.”, the caveat “practice example, not a prediction”, and preference feedback (felt right / close / another way), no score |
| Routine | “My morning”, 6 steps | Back disabled at step 1; Next advanced through all six steps; Skip and Repeat present |
| Agent fallback | “Make this pack” with no agent key | Clear message “The agent is not set up on this server yet. Everything else works.”; nothing was created or sent |

### Selection count and time against a static board

Automated, three trials per scenario, 200 ms between selections, measured with `performance.now()` in the same browser. EXPRESS counts include “Say it”; the static boards speak as soon as a tile is tapped. These are technical measurements, **not** user studies, and they exclude visual search, fatigue and learning.

| Message | EXPRESS selections / median time | Static 24-word board | Static 12-phrase board |
|---|---|---|---|
| “I want water.” | 5 / 1.10 s | 3 / 0.60 s | 1 / 0.20 s |
| “Where is the bathroom?” | 5 / 1.16 s | 2 / 0.40 s | 1 / 0.20 s |
| “Please help me.” | 1 (QuickBar Help) / 0.60 s | 1 / 0.20 s | 1 / 0.20 s |

The word-by-word board needs two to five more selections than a phrase-based static board; the QuickBar already matches a phrase board for Help. The agent’s phrase-shortcut workflow is designed to close this gap, but it could not be demonstrated without a working Manus key.

### Offline behaviour — and a defect found

The production build was served on port 3010, loaded online once, then the server was stopped. The first run exposed a real bug: **offline SHOW crashed** with “Failed to fetch dynamically imported module …/Show-Ce9Wn52Q.js”. The service worker kept the previous build’s cache (old hashed chunks) because its cache name was fixed and its script had not changed, so the browser never installed the new precache. Other routes that happened to be cached still loaded, which is why the failure was easy to miss.

The fix: the cache is now named `express-shell-<build version>`, install precaches the manifest’s files with `cache: "no-store"`, activate deletes superseded EXPRESS caches only, and `scripts/stamp-sw.mjs` writes the build version into `dist/public/sw.js` so every build changes the worker bytes. After rebuilding, the browser installed `express-shell-mxkrvjf0` (21 entries, including the current SHOW chunk) and removed the old cache.

With the server stopped again: `/`, `/speak`, `/show`, `/learn` and `/settings` all loaded from cache; “I Want Yes” composed and “Say it” produced “I want that.”; no network request was needed. AI features, recorded TTS and transcription still require a connection, and offline speech uses the device voice.

### Manus agent — availability and cost

The only key in the sandbox is the 22-character proxy key; `GET https://api.manus.ai/v2/user.me` returns **401** (“token contains an invalid number of segments”). No live task was created, no credits were spent, and the three agent workflows remain implemented and unit-tested against the documented API but **not demonstrated end to end**. Runtime cost therefore cannot be measured from this environment; the per-task credit price depends on the Manus plan and the task length, as described in `docs/manus-agent.md`.

---

## Hackathon round — additional verification

### Automated

- `pnpm check`: clean.
- `pnpm test`: **69 / 69** passing in 11 files, including 10 graph/recommendation/ambiguity tests and the existing gesture tests.
- axe-core WCAG 2.1 A/AA: **0 violations** on `/`, `/speak`, `/respond`, `/studio` at 1280 × 900.
- Responsive: no horizontal overflow at 375, 768 and 1280 px on those four routes (headless Chromium, `scrollWidth` check).
- Real-photo gesture benchmark: 22 hand shapes, 15/22 correct (68.2%), 0 wrong gestures, 19/22 novel gestures rejected (86.4%), 0.008 ms classifier time. Method and raw data in `docs/evaluation.md`.

### Browser workflows

| Workflow | Result |
|---|---|
| `/studio` graph | Rendered 7 concepts, 2 confirmed links, 3 replay events after a short session; filters, zoom, reset and node detail worked; labels readable at 1280 px |
| Studio keyboard | Scripted Tab sequence reached “meal, Context”; Enter opened the node detail; focus ring visible; axe clean |
| SPEAK context | Hospital showed 8 suggestions with reasons; accepting Water stored an accepted association and appeared in the graph |
| Repair | “Go” triggered “Where do you want to go?” with Home/Toilet/Outside/Hospital/School/Bus; “Say as it is” dismisses |
| RESPOND understanding | Real `ai.simplify` call preserved a negation, a time limit and a nurse condition; steps were speakable; original toggle worked |
| Routine help | Skipped five steps, finish screen listed all five with return buttons; returning to the first skipped step reopened 1 / 6 |
| Malayalam / Hindi | Context names, recommendation reasons, repair prompts, Studio strings and routine help rendered; longest Malayalam reason stayed inside its tile |
| Mobile 375 px | Home identity + four modules readable; SPEAK context recommendations in two columns; Studio graph and replay usable; no horizontal overflow |

### Defects found and fixed this round

| Defect | Fix |
|---|---|
| Repair panel repeated its own question as a subtitle | Removed the redundant line; aria-label now uses the question |
| Studio graph nodes were mouse-only | Added role, tabIndex, accessible name, aria-pressed, Enter/Space and focus ring |
| Studio zoom/reset labels were English-only | Added en/ml/hi keys |
| Recommendation reason text too small | Raised from 10.4 px to 12 px |
| New UI missing Malayalam/Hindi strings | Added all new keys in three languages |

### Still unverified

Live camera capture/calibration, microphone capture, a live Manus agent task, and production offline behaviour of the recommendation data (the `/studio` route itself was loaded from cache with the server stopped).

---

## Production QA round — December 2026

The detailed issue-by-issue report is `docs/qa-audit.md`. This section records the final verification only.

### Automated

- `pnpm check`: clean.
- `pnpm test`: **69 / 69** passing in 11 files.
- `pnpm build`: production client and server bundles produced.
- axe-core WCAG 2.1 A/AA: **0 violations** on `/`, `/speak`, `/respond` and `/studio`.
- Console: no page errors, console errors or HTTP 4xx/5xx on `/`, `/speak`, `/show`, `/respond`, `/learn`, `/settings`, `/studio`.
- Responsive: no horizontal overflow in **21/21** route-width combinations (7 routes × 375, 768, 1280 px).
- Real-photo gesture benchmark: 22 samples, **15/22 (68.2%)** held-out correct, **0** wrong gestures, **19/22 (86.4%)** unseen gestures rejected, **0.008 ms** mean classifier time. Fresh output in `docs/evaluation/gesture-results.json`.

### Browser workflows after fixes

| Workflow | Observed result |
|---|---|
| Home | Capability descriptions are non-interactive; the four module buttons navigate to `/speak`, `/show`, `/respond` and `/learn` |
| Understand | `maxLength=1200`; character counter; English request `lang=en`; Malayalam request `lang=ml`; Malayalam summary has `lang="ml"`; editing the text clears the old result |
| AI latency | English simplification request-to-render: **7.35 s** |
| AI failure | Aborted simplify request shows “This needs a connection…” and keeps the original text |
| Privacy | Replay stores the generic “Long message simplified” label, not the summary |
| Graph | Hospital + Doctor + Say it produced exactly 1 recorded choice; a Water tile selected then removed produced no link; count and link survived reload |
| Repair | Denied microphone showed “Microphone permission is needed. You can type instead.” |
| Gestures | Real open-palm image through Chromium fake camera produced 6 spaced samples, recognised the pose, offered confirmation and persisted after reload; camera denial showed a visible alert; Studio with zero/one gesture shows “Record at least two gestures…” |
| Keyboard | Tab reached graph nodes; Enter opened the “Meal” detail |
| Offline | Production server stopped: `/speak` and `/studio` loaded, and the board composed a message offline |
| Spoken prompt | Instrumented media playback on `/speak`: **1 prompt in 8 seconds** after stabilizing the translation function; the previous unstable identity caused repeated prompts |

### Limitations updated

- Gesture pipeline was exercised with a **prerecorded hand image through a fake camera**, not a physical camera or a person.
- The 22-photo benchmark is not a user study.
- Studio graph node *detail sentences* remain English in Malayalam/Hindi interfaces; surrounding labels are localized.
- AI latency varies and must be allowed for in a live demo.
- No clinical, WCAG-conformance or population-level claims are made.

---

## Learn reliability round — December 2026

The reported symptom was `/learn` remaining on “Making your lesson…” after a topic was pressed. The live endpoint did return, but only after roughly 12–14 seconds, and the static screen offered no progress, no cancel path and no upper bound if the upstream call stalled.

### Fixes

- `invokeLLM` now accepts an abortable per-attempt timeout and an explicit retry budget; `completeJson` enforces a total deadline and uses low reasoning effort for short interactive work.
- Lesson procedures have 20–30 second deadlines. Repeated everyday topics are cached in memory for six hours.
- Gemini Flash is preferred for text completions; it produced the same structured lesson quality in the sampled runs with lower latency.
- `Learn.tsx` shows an animated busy indicator, a second message after 4 seconds, a working Back button and a 35-second watchdog. A generation sequence guard ignores late responses after Back or a new request.

### Actual results (production build, port 3010)

| Check | Result |
|---|---|
| First “Colours around us” click | Lesson rendered in **7.7 s**; no console errors |
| Second identical click | **0.006 s** from the server cache |
| Full lesson | Stepped through 3 sections and the example, answered 2 activities with visible explanations, reached “Lesson finished” |
| Vocabulary save | “Save these words” changed to “Saved to your words”; the four chips were Red, Blue, Green and Yellow. These colours are also core board concepts, so this confirms the save state rather than a new My-words entry. |
| Text lesson | **6.7 s**, 3 sections, 3 activities |
| Object lesson | **7.7 s**, 3 sections, 2 activities |
| Page-image lesson | **6.3 s**, read the generated textbook page and returned 3 sections |
| Malayalam / Hindi topic | **7.5 s / 6.5 s**; titles, section text and vocabulary were in the requested language |
| Progress and Back | Hint appeared after 4 s; Back returned to the topic picker |
| Held request | Client stopped at **35.0 s**, showed “The lesson took too long, so we stopped. Please try again.” and restored the Learn home screen |
| Regression | `pnpm check` clean; `pnpm test` **69/69**; `pnpm build` successful; simplify **5.7 s** and alternative explanation **5.6 s** |

### Limitation

The first uncached topic still depends on the AI proxy and took about 7.7 seconds in this sandbox. The demo should open the chosen lesson once before presenting or allow for that wait; it can no longer hang without feedback.
