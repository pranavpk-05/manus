# Production QA audit — December 2026

This audit was performed on the running EXPRESS application, not on a mock-up. The browser tests used Chromium driven by Puppeteer against the source build on port 3000 and the production build on port 3010. Every result below is an observed result. Nothing in this report is a user study or a clinical claim.

## 1. Scope and method

- Inspected all primary routes: `/`, `/speak`, `/show`, `/respond`, `/learn`, `/settings`, `/studio` and the 404 route.
- Ran type checks, the full unit test suite, the production build and the real-photo gesture benchmark.
- Drove real browser workflows: home navigation, board composition, context selection, message confirmation, communication graph, AI simplification, typed conversation, repair panel, Malayalam interface, camera and microphone denial, gesture training, page reload persistence, keyboard navigation and offline production loading.
- Measured console errors, axe WCAG A/AA violations, horizontal overflow at 375, 768 and 1280 px, and AI response latency.
- Fixed critical and high issues immediately, then re-ran the affected checks and the full regression suite.

## 2. Issues found and resolved

| # | Severity | Issue | Reproduction | Root cause | Fix | Verification |
|---|---|---|---|---|---|---|
| 1 | **High — privacy** | The communication replay stored the full AI-generated summary of a partner's long message. | Respond → Understand a longer message → submit text → Studio → Communication replay. The summary text appeared in the log. | `logInteraction("understand", data.summary)` passed message content into a diagnostic log that is designed to store only action labels. | The log now receives the generic action label `eventUnderstand`. | Replayed a simplification and inspected the log; no message content is written. |
| 2 | **High — correctness** | An in-flight AI result could overwrite a newer request or remain visible after the text was edited; “Show the original” then showed new text beside an old result. The client also allowed more than the server's 1,200-character limit. | Submit text, edit the textarea while the request is pending or after it returns. Old summary remained, or a stale response replaced the new one. | No request sequence guard, no result invalidation on edit, no `maxLength`. | Added a monotonic request sequence, cleared the result and error on every edit, ignored stale success/error callbacks, set `maxLength={1200}` and added a live character counter. | Edited text after a result: result disappeared. Submitted a 1,200-character field: browser reports `maxLength = 1200`. Aborted request shows the localized connection message. |
| 3 | **High — language** | The simplified summary and preserved conditions were requested and rendered in the **speech output** language, while the rest of the reading interface used the screen language. | Set interface English and speech Malayalam, then simplify an English message: summary arrived in Malayalam with an English screen. | `ai.simplify` was called with `lang: outLang`, and result text used `lang={outLang}`. | The request now uses the interface language (`lang`); summary and preserved conditions use `lang`. Steps remain multilingual and each step's speaker button still speaks `outLang`. | English request body contained `"lang":"en"`; Malayalam interface request contained `"lang":"ml"`; Malayalam summary rendered with `lang="ml"` and Malayalam script. |
| 4 | **High — honesty** | Studio's “unknown gesture rejection” used deterministic pseudo-random 42-number vectors, not real unseen gestures. With no profile the button did nothing. | Studio → Run the test with zero or one trained gesture. | `evaluateProfile` generated `unrelatedVector()` noise and silently returned when no profile existed. | Rejection now hides one whole real gesture from training and tests that gesture's own recorded samples. With fewer than two trained gestures the test explains that at least two are required. | Zero gestures: “Record at least two gestures…” appears. One trained gesture: the same explicit message appears instead of a fabricated score. Real-photo benchmark still reports 19/22 held-out gestures rejected (86.4%). |
| 5 | **High — gesture capture** | Training pushed one sample on every video frame (about six frames in 0.1 s), so samples were near-duplicates. Gesture history was not cleared when the hand left the frame, and MediaPipe had no CPU fallback. | Record a gesture and inspect the saved samples; move the hand out of view and back. | `SAMPLES_PER_GESTURE` was 6 but there was no time spacing; `historyRef` only reset on confirmation/rejection; only the GPU delegate was attempted. | Samples are spaced by 280 ms, history resets whenever no hand is present, and landmarker creation falls back from GPU to CPU. | Trained a real open-palm photograph through the browser fake camera: 6 samples were stored, the pose was recognised with confirmation, and the profile survived reload. Camera denial shows a visible alert. MediaPipe loaded and ran in Chromium. |
| 6 | **High — silent failure** | The repair panel swallowed microphone and transcription errors; pressing the microphone did nothing visible when permission was denied or audio was empty. | Respond → type a question → choose and say an answer → Repair → Listen to someone with microphone denied. | `RepairPanel.start()` and `stop()` had empty catch paths and ignored unsuccessful transcription results. | Added visible `role="alert"` errors for permission denial, empty recording, transcription failure and unexpected recorder errors. | Denied `getUserMedia`: alert “Microphone permission is needed. You can type instead.” appeared. |
| 7 | **High — personalization integrity** | A concept was written to usage and to the Personal Communication Graph as soon as its tile was tapped, before the person said anything. Removed or abandoned selections still became “recorded choices”. | Speak → Hospital → tap Water → remove it → Say a different message → Studio. Water had a confirmed link. | `addConcept` called `recordUsage` immediately; the graph counts those events. | Usage and associations are now recorded in `sayMessage`, once per distinct concept in the spoken message. The accepted-suggestion flag travels with each token and is recorded only when that message is spoken. | Speak → Hospital → tap Water → remove it → tap Doctor → Say it. Studio showed exactly 1 recorded choice: “Doctor · Hospital · 1 choice · 1 accepted”. Water was absent. The count and link survived reload. |
| 8 | **Medium — navigation** | Home showed three capability cards as buttons that duplicated the four module buttons, adding unnecessary tab stops and two ways to do the same thing. | Tab through Home or click “Express”, “Understand”, “Grow”. | The cards were `<button data-scan onClick={navigate}>`. | Converted them to non-interactive explanatory cards. The four module buttons remain the only navigation. | Capability card has no button ancestor. All four module buttons still navigate to `/speak`, `/show`, `/respond` and `/learn`. |
| 9 | **Medium — localization** | Studio mixed Malayalam/English: hardcoded “concepts”, “gestures”, “packs”, “confirmed choices”, “No context links yet”, “No actions recorded yet”, “Concept icons”, “Output language”, kind labels, event labels and raw context IDs. | Switch interface to Malayalam and open Studio. | English literals in JSX and a raw `item.context` / `node.label`. | Added and used en/ml/hi keys for stats, kinds, events, empty states, recognition labels and choice counts. Context labels now use `CONTEXTS[].key`; output language uses its human-readable name; singular “1 choice” is handled. | Malayalam Studio renders translated labels. English graph link reads “Doctor · Hospital · 1 choice · 1 accepted”. |
| 10 | **High — accessibility regression found during retest** | After localizing context labels, the SVG graph node's accessible name was still the raw English ID (`social, Context`) while its visible text was “With people”, violating `label-content-name-mismatch`. | Run axe on `/studio`. | `aria-label` used `node.label`; visible text used `contextLabel(node.label)`. | Both now use the same localized `label` variable. | axe: 0 violations on `/`, `/speak`, `/respond`, `/studio`. |
| 11 | **Medium — empty state** | Studio's recognition test could show a bare 0% or no feedback when there were too few gestures. | Click Run the test with zero or one gesture. | Early return on missing profile and division by an unknown total. | Explicit “record at least two gestures” state; unknown rejection percentage renders “—” when no held-out samples exist. | Verified with a fresh profile. |
| 12 | **High — repeated speech** | Opening `/speak` repeatedly spoke “What would you like to say?” instead of prompting once. | Open `/speak` with spoken prompts enabled and listen. | The translation function `t` was recreated on every AppState render, so the prompt effect's dependency list changed constantly, cancelling and rescheduling the prompt. | Wrapped `t` in `useCallback` keyed only to the interface language. The prompt effect now runs once on mount and once when the language changes. | Instrumented `HTMLMediaElement.play()` and `speechSynthesis.speak()`: **1 playback in 8 seconds**, not a repeating loop. Type checks and all 69 tests pass. |
| 13 | **High — indefinite loading** | On `/learn`, pressing a topic left the screen on “Making your lesson…” with no result, progress or error. | Open `/learn` → press “Colours around us”; wait. The POST to `ai.lessonFromTopic` returned after about 12–14 s on the deployed build, but the screen gave no indication of activity and had no cancel path. A slow or stalled upstream call had no server deadline, so it could remain pending indefinitely. | `invokeLLM` used `fetch` without an abort signal; `completeJson` had no total deadline; the preferred text model used default deliberation; the generating screen was static and the request had no client watchdog or stale-response guard. | Added an abortable per-request timeout and retry budget to `invokeLLM`; a total structured-completion deadline and low reasoning effort in `completeJson`; 20–30 s deadlines for lesson procedures; a faster text model preference; a 6-hour in-memory cache for repeated topics; a 4 s progress hint, animated indicator, safe Back and a 35 s client watchdog in `Learn.tsx`; and a generation sequence guard so late responses cannot replace the home screen. | Production build: first English topic lesson rendered in **7.7 s**, repeat from cache in **0.006 s**; text lesson **6.7 s**, object lesson **7.7 s**, page-image lesson **6.3 s**; Malayalam **7.5 s**, Hindi **6.5 s**. Browser test reached completion, answered both activities with visible explanations, and confirmed the vocabulary save state. Holding the request open on purpose: Back returned to the topic picker; a second held request stopped at **35.0 s** with the localized timeout message and the home screen available. |

## 3. Regression verification after fixes

| Check | Command or workflow | Result |
|---|---|---|
| TypeScript | `pnpm check` | Pass, no output |
| Unit tests | `pnpm test` | 11 files, **69/69 passing** |
| Production build | `pnpm build` | Pass; client and server bundles produced |
| Console errors | All seven routes, Chromium | Clean on `/`, `/speak`, `/show`, `/respond`, `/learn`, `/settings`, `/studio` |
| axe WCAG A/AA | `/`, `/speak`, `/respond`, `/studio` | **0 violations** on every route |
| Horizontal overflow | 7 routes × 375, 768, 1280 px | **21/21 layouts without horizontal overflow** |
| Home navigation | Click each module button | `/speak`, `/show`, `/respond`, `/learn` all reached |
| Personal graph | Speak with context, reload Studio | 1 genuine recorded choice; link and count persist after refresh |
| Abandoned selection | Tap then remove Water before speaking | Water not recorded; only the spoken Doctor link exists |
| Repair panel | Denied microphone | Visible permission alert, no silent failure |
| AI failure | Abort `/api/trpc/ai.simplify` | Localized connection alert; original text remains readable |
| AI latency | English simplification, live API | **5.7 s** request-to-rendered-result in this sandbox run |
| Learn topic | `/learn` → “Colours around us” on production build | First lesson rendered in **7.7 s**; cached repeat **0.006 s**; both activities showed explanations; completion reached; “Save these words” changed to “Saved to your words” |
| Learn inputs | Text, object and page-image lessons | Text **6.7 s**; object **7.7 s**; page image **6.3 s**; all returned valid structured lessons |
| Learn timeout | Hold `ai.lessonFromTopic` open in Chromium | Progress hint appeared after 4 s; Back returned home immediately; a second held request stopped at **35.0 s** with a localized error and usable home screen |
| Malayalam | Interface switch, Malayalam input | Interface in Malayalam; request `lang=ml`; Malayalam summary with `lang="ml"` |
| Gesture UI | Real hand photo through Chromium fake camera | 6 spaced samples, recognised open palm, confirmation offered, profile persisted after reload |
| Gesture camera denial | Override `getUserMedia` to reject | Visible “camera is not available” alert |
| Keyboard | Tab through Studio graph | Graph nodes focusable; Enter selected “Meal”; detail panel opened |
| Production offline | Stop server, reload `/speak` and `/studio` | Both routes loaded; board composed a message offline |
| Real-photo benchmark | `pnpm benchmark:gesture` | 15/22 correct (68.2%), 0 wrong gestures, 19/22 novel gestures rejected (86.4%), 0.008 ms mean classifier time |

## 4. Remaining limitations

These are known and are not presented as fixed.

1. **No user study.** No person with a communication disability, caregiver or clinician has used this build. The accessibility and usability conclusions are software-test conclusions.
2. **Gesture evidence is small.** The 22-photo benchmark is a cross-photo technical benchmark, not a measurement on a person. Live testing used a prerecorded hand photograph through Chromium's fake camera, not a physical camera, varied lighting, skin tones, tremors or hand sizes.
3. **Studio node details remain English.** The graph's node summary strings (`"Communication context"`, `"N confirmed choices"`, etc.) are still English in Malayalam and Hindi interfaces. The surrounding Studio labels are localized. This is a diagnostic screen, not a core communication screen.
4. **AI latency varies.** In this round simplification took 5.7 s and a first-time topic lesson 7.7 s; repeats are cached. The UI now shows progress after 4 s, allows Back and stops at 35 s, but a live demo should still allow several seconds or pre-open the lesson once.
5. **MediaPipe startup is slow on software graphics.** In headless Chromium the model took roughly 15–35 s to become ready before the fake camera stream started. A physical device with GPU acceleration should be faster, but this was not measured. Demo preparation should open the gesture panel before the presentation.
6. **AI quality is sampled, not benchmarked.** One English and one Malayalam simplification were checked for content and language. This does not establish accuracy across medical, legal or noisy real-world text.
7. **No clinical or WCAG conformance claim.** axe found no automated A/AA violations, but automated checks do not cover every accessibility barrier.

## 5. Verified three-minute demo workflow

This sequence was exercised end to end, with the exceptions noted.

**Preparation (before the room):**

1. Open the deployed app at phone width. English interface and English speech. Volume up.
2. Settings → enable **Personal gestures (experimental)**. Speak → Personal gestures → record one gesture (“Open palm” = “Hello”) and confirm it appears with 6 samples.
3. Speak → Hospital → tap Doctor → Say it. This creates one genuine graph association. Open Studio once to warm the route, then return Home.
4. Keep a typed fallback ready for every microphone step. Do not rely on live microphone permission in the venue.

**0:00–0:20 — Problem and four modes.** Show the four buttons. “A person can understand everything and still not answer. EXPRESS learns what this person actually chooses.”

**0:20–1:00 — SPEAK and the graph.** Speak → Hospital: recommendations with reasons. Tap Water, then Say it; confirm the preview. Open Studio: one recorded choice, the Hospital link and the replay log. Delete a link only if the demo needs to show reversibility.

**1:00–1:40 — RESPOND.** Respond → Understand a longer message. Paste the school/clinic paragraph. Make it simple. Point at the summary, numbered steps, speaker buttons, Conditions kept, and Show the original. “The negation and the time are not lost.”

**1:40–2:10 — REPAIR.** Type “Do you need anything from the shop?” → Show my answers → choose “Yes, I need something” → Say it. In the repair panel type a misunderstood reply and press Clarify; show the structured repair choices. If the AI is slow, use the typed path and explain that the panel is the fallback.

**2:10–2:35 — Personal gestures and honest testing.** Speak → Personal gestures. Hold the trained pose. The meaning appears and waits. Tap Say it. Open Studio → Run the test: with one gesture it says at least two are needed; with two it reports the person's own held-out result and real held-out rejection, not a synthetic score.

**2:35–3:00 — Offline proof.** Turn off Wi-Fi or stop the server. Reload Speak. Compose “I need water” and say it. “The core board, the person's words and the saved phrases do not need a connection. AI features do, and they say so.”

## 6. Verdict

The submission is materially safer and more honest after this round. The most serious defects were not cosmetic: private message content was leaving a trace in the replay log, stale AI results could mislead, the gesture rejection number was partly synthetic, and the graph counted selections the person never spoke. Those are fixed and verified.

The core innovation is demonstrable: a local, person-specific communication graph that changes the board, learns from confirmed choices, supports three languages and keeps essential communication offline. The remaining risks are the absence of real-user testing, the small gesture benchmark and variable AI latency. They should be stated in the pitch, not hidden.
