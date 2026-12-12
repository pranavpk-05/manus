# Roadmap

Ordered by what would most improve the product for real users, not by what is easiest to build.

## Next (0–3 months): prove it with people

| # | Work | Why it comes first |
|---|---|---|
| 1 | **Formative user study** — five people who use AAC daily, think-aloud on SPEAK and the confirmation overlay | Nothing else is worth polishing until real users have broken it; see `docs/evaluation.md` |
| 2 | **Assistive-technology audit** — VoiceOver, TalkBack, NVDA, one switch device, one eye-gaze-compatible setup | The accessibility work is designed but unverified |
| 3 | **Clinician review of Malayalam and Hindi output** — a native-speaking SLT corrects sentence templates and lesson reading level | Templated grammar is the weakest part of the multilingual story |
| 4 | **Finish testing the untested paths** — real camera capture, real microphone capture, PDF and pasted-text lessons, offline mode with the radio off (the service worker was verified with the server stopped, not with DNS/radio failure) | These are implemented but were not exercised end to end |
| 5 | **Recognition benchmark** — 100 images across the board's categories, top-1 and top-3 accuracy, false-confidence rate, published | “Real AI” needs a number attached to it |
| 6 | **Edit anything** — caregivers can edit a lesson, a word's label and its grammar forms, not only delete them | Correction is how a caregiver makes the board truly personal |

Two findings from the final audit belong before the rest:

- **A working Manus API key and one measured task.** The three agent workflows are implemented and unit-tested, but no live task has ever run: the only key in the environment is rejected with 401. Until a key is supplied, phrase shortcuts (the feature meant to close the selection-count gap against phrase boards) cannot be demonstrated, and runtime credit cost cannot be reported.
- **Scene localisation that fails gracefully by default.** On one ordinary living-room photo the localiser returned no objects; the manual hotspot path worked but only after a dead end. When the model returns no usable boxes, the UI should open manual placement immediately, and the localiser should be tested on at least twenty rooms before it is described as reliable.

## Soon (3–9 months): make it dependable

| # | Work | Why |
|---|---|---|
| 7 | **On-device or edge inference** for vision and speech | Core features would work without a network, and photos would never leave the device |
| 8 | **Caregiver and clinician mode** — a separate PIN-protected area for vocabulary management and a therapy-plan view | Personalisation without changing the person's screens |
| 9 | **Better grammar** — a morphology layer for Malayalam and Hindi (case, agreement, verb forms) replacing templates | Correct grammar is the difference between communication and translation |
| 10 | **More languages** — Tamil, Telugu, Bengali, Kannada, with the same three-way split of interface, speech and vocabulary | Malayalam and Hindi are a start, not a market |
| 11 | **Personal vocabulary from photos** — a family member's photo with a caregiver-supplied name, never inferred | The words people most need are the most personal |
| 12 | **Print mode** — export the personal board as a printable, laminated low-tech backup | Paper still works when the battery does not |

## Later (9–18 months): extend the reach

| # | Work | Why |
|---|---|---|
| 13 | **Partner app** — the conversation partner's own screen | The phone should not have to be handed back and forth |
| 14 | **Environmental control** — lights, calling a nurse, through a supported smart-home bridge | Communication and control are the same need |
| 15 | **Longitudinal data for clinicians** — opt-in, anonymised usage summaries, never sold | Therapists need to see what happens between sessions |
| 16 | **Offline lessons** — a small bundled library for common objects and topics | The first hour with the app should not need a connection |
| 17 | **Eye-gaze tuning** — dwell times, larger targets, a calibration flow | Eye gaze is the access method for the people with the least motor control |
| 18 | **Regional pilot** — partnership with a hospital or NGO, ethics approval, local-language support | Scale without evidence is noise |
| 19 | **Personal gestures — an experimental first version is in the build** (MediaPipe landmarks, personal samples, nearest-sample classifier, unknown rejection, confirmation). A real-photo benchmark now reports 68.2% held-out accuracy, 0 wrong gestures and 86.4% novel-gesture rejection. Remaining work: live camera accuracy across lighting, skin tones and hand sizes, false activations per hour, a tremor calibration flow, and trained-sample management | Some people communicate more reliably with a hand than with a button. The current number is a cross-photo technical benchmark, not performance on a person |
| 20 | **Context recommendations need a fair efficiency test** — the measured hospital scenario used 18 actions on the plain board versus 19 with suggestions. Test whether a persistent or auto-inferred context, or phrase-level suggestions, reduces selections without breaking a stable board | The feature currently helps recognition and search, not tap count; do not claim an efficiency gain until measured |
| 21 | **Repair and routine-help testing with users** — structured choices and leave-for-later are implemented and browser-tested, but the wording and number of choices need cognitive-accessibility review | More options can be less accessible, not more |

## Explicitly not planned

EXPRESS will not add gamified streaks or badges that could make a person feel they are failing at communicating, will not send messages to contacts without confirmation, will not use face recognition or infer identity, age or emotion, will not sell or share usage data, and will not present itself as a medical device without regulatory work.

## How this list will change

Every item above is a hypothesis until a user, a caregiver or a clinician says otherwise. The next version of this document should be written after the formative study and should record what that study changed.
