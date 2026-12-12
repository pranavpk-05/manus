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
