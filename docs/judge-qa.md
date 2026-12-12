# Judge Q&A — short, defensible answers

**"What is genuinely new here?"**
A local Personal Communication Graph built only from confirmed choices, a deterministic context ranker that explains every suggestion, structured repair for incomplete messages, a bidirectional simplifier that preserves negation/time/safety conditions, and personal gesture recognition with held-out testing in an optional Studio. The four-mode interface is deliberately unchanged.

**"Is the intelligence real or scripted?"**
The ranking, repair and gesture matching are real deterministic code with unit tests; no canned suggestions. `ai.simplify` is a real model call with a zod-validated structured output; one real call preserved a negation, a time limit and a nurse condition. The agent workflows are implemented but not demonstrated live because no agent key is available.

**"Show me the gesture accuracy."**
On 22 public hand photos, using the app's own functions: 15/22 (68.2%) correct first choice, 0 wrong gestures, 7 safe rejections; hiding an entire gesture from the profile rejected 19/22 (86.4%) of its samples; classifier time 0.008 ms mean over 1,000 runs. This is a cross-photo benchmark, not a user study and not live camera accuracy. Gestures remain experimental and always require confirmation.

**"Why only 68%? Is that usable?"**
Not as a primary communication method. It is usable as an experimental, confirmed shortcut. The errors were all rejections, not wrong meanings, which is the safer direction. Personal calibration on one hand should be easier than cross-photo matching, but we have not measured that. Live camera, lighting and tremor are untested.

**"Did context recommendations make communication faster?"**
No, not in our measured scenario. Three hospital messages took 18 actions on the plain board and 19 with context suggestions. The suggestions surface eight relevant choices without a category search, but add one context tap. We report the null result instead of inventing a gain. The earlier static-board comparison (5 selections for "I want water" vs 3 on a 24-word board) still stands.

**"How is this different from Proloquo2Go / Grid / Snap Core?"**
Those are mature clinical AAC systems with deep vocabulary, access methods and funding. EXPRESS does not replace them. It targets spontaneous, context-specific communication in Malayalam, Hindi and English, and adds a local learning loop, repair and partner-message understanding. It has no clinical validation.

**"What happens offline?"**
The board, sentence engine, saved words, lessons, routines, passport, gesture profile, graph and replay log are local; device speech is used. The earlier production build passed a stopped-server test. AI understanding, recorded speech and transcription need a connection and say so explicitly. The new `/studio` route was not re-tested offline in this round.

**"Where does the data go?"**
Settings, vocabulary, routines, gesture samples, associations and replay events stay in IndexedDB. `ai.simplify` sends only the text the person chose to understand; the server forwards it to the model and does not persist it. No audio or images are stored in the replay log. No accounts, no analytics, no diagnosis field.

**"How do you prevent the AI from speaking for the person?"**
Suggestions only add tokens to an editable preview. Repair offers choices and a "say as it is" escape. Understanding always keeps the original text. Gesture recognition shows the meaning and waits for confirmation. The core board is never rearranged automatically.

**"What about accessibility?"**
axe-core reports 0 WCAG 2.1 A/AA violations on `/`, `/speak`, `/respond` and `/studio`; graph nodes are keyboard-operable; 375/768/1280 px layouts have no horizontal overflow; Malayalam and Hindi render. This is automated testing, not testing with disabled users or switch hardware.

**"What is the biggest weakness?"**
No user study. The product is a working prototype with real AI and real safeguards, but it has not been evaluated with people with communication disabilities, clinicians or screen-reader users. That is the next step, with published results whatever they show.

**"What would you do with more time?"**
1. Live camera calibration and a real false-activation measurement. 2. A formative study with AAC users and SLPs. 3. Real Manus agent task execution with a valid key. 4. Offline re-test of Studio and graph data. 5. Native-speaker review of Malayalam/Hindi sentence templates.
