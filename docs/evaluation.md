# Evaluation

## What has been evaluated

EXPRESS has been tested as software: the sentence engine against 12 unit tests, the AI features against live API calls, and the screens in a browser. Those results are in `docs/testing-report.md`.

## What has not been evaluated

**No user study has been conducted.** No person with aphasia, cerebral palsy, autism or any other communication disability has used EXPRESS in this build. No speech-language pathologist or occupational therapist has reviewed it. No caregiver has been interviewed.

Therefore this project makes **no claims** of clinical benefit, no claims of improved communication outcomes, no claim of reduced caregiver burden, and no claim of accessibility conformance (WCAG or otherwise). Any statement in the pitch or README about who the product is *for* describes the intended audience, not a validated one. Where the documentation says a feature works, it means "works in software testing".

The AI features were tested with a handful of images and recordings, not with a benchmark. Recognition of a pug photo and transcription of one Malayalam recording say very little about accuracy across users, accents, lighting or object types.

## Why this matters for assistive technology

AAC software that works in a demo can fail a real user in ways a demo never shows: a person with hemiplegia tapping with the side of a hand, a person with apraxia whose attempts at speech are misrecognised, a person with visual field loss who cannot see the right edge of the board, a partner who talks over the device. These are not edge cases; they are the use case. Testing with the intended users, in their homes and care settings, is the only way to know whether the design works.

## A study that would be worth running

A small, mixed-methods study with three groups, run with a partner clinic or a caregiver network:

**Participants.** 8–12 adults with acquired communication difficulties (for example post-stroke aphasia), 6–8 caregivers or communication partners, and 3–5 speech-language pathologists. Recruited through a clinical partner with ethics approval; no participant data leaves the study site.

**Design.** Within-subject, counterbalanced. Each participant completes the same three communication tasks with their current method and with EXPRESS: (1) requesting something specific, (2) answering an open question from a partner, (3) asking for clarification after a misunderstanding. Tasks are video-recorded with consent.

**Measures.**
- *Efficiency*: time to a comprehensible message; number of partner guesses; number of repair turns.
- *Success*: proportion of messages the partner understood on the first attempt, judged by an independent rater blind to condition.
- *Satisfaction*: a pictogram-based rating scale the participant can complete with a partner's help, plus a short caregiver interview.
- *Workload*: NASA-TLX adapted for pictorial administration.
- *Errors and breakdowns*: every instance where the device said something the person did not mean, or failed to respond, logged and categorised.

**Analysis.** Paired comparisons per participant with effect sizes and confidence intervals; qualitative thematic analysis of interviews and breakdown logs. Report negative results as well as positive ones.

**Duration.** Six to eight weeks including recruitment, two sessions per participant, and analysis.

## Formative testing before that

Cheaper, faster steps that should come first:

1. **Five-user think-aloud** with people who use AAC daily, on the board and the confirmation overlay only.
2. **Caregiver diary study** over two weeks, with the export function used to collect anonymised logs of which words were used and which were abandoned.
3. **Clinician review** of the sentence engine's output for Malayalam and Hindi, with a native-speaking SLT correcting the templates.
4. **Assistive-technology audit** with VoiceOver on iOS, TalkBack on Android and NVDA on Windows, plus one switch device.
5. **Recognition benchmark** on 100 images across the categories the board covers, measuring top-1 and top-3 accuracy and false confidence.

## Honest summary

EXPRESS is a working prototype with real AI, real speech and a real sentence engine. It is ready for formative testing with users and clinicians. It is not ready for deployment as a medical or assistive device, and this document exists so that no one mistakes the first for the second.

---

# Hackathon round measurements (automated, not a user study)

All numbers below are automated technical measurements. They do not change the "no user study" position above.

## Personal gesture recognition on held-out real hand shapes

**Method.** Twenty-two public photographs of four hand shapes were processed once with MediaPipe `HandLandmarker` (fist 7, open palm 4, thumbs up 5, peace 6). One open-palm photo was rejected by MediaPipe and excluded. Landmarks are stored in `docs/evaluation/hand-landmarks.json`; images are not redistributed. `scripts/gesture-benchmark.ts` uses the same `normalizeHand`, `thresholdFromSamples` and `classifyGesture` functions as the app. For each sample, the profile is every other sample and the threshold is recomputed, so each test is genuinely held out.

**Results.** 15 / 22 correct first choice (**68.2%**), **0 wrong gestures**, 7 safe rejections. Novel-gesture rejection (hide one gesture, present all its samples): 19 / 22 (**86.4%**). Per gesture: fist 5/7, open palm 4/4, thumbs up 5/5, peace 5/6. Classifier latency: **0.008 ms** mean over 1,000 runs with a 22-sample profile.

**Interpretation.** The classifier never confused gestures; every error was a rejection, the safer failure for assistive use. 68.2% is not good enough to claim reliable communication. This benchmark is harsher than personal use (different people and cameras) and weaker than real use (no video, motion, lighting change, occlusion or tremor). Gestures remain experimental and always require confirmation.

**Browser pipeline check (production QA round).** A public open-palm photograph was looped through Chromium's fake camera at 640 × 480. The real MediaPipe model loaded, six samples were captured at 280 ms spacing, the same pose was recognised, the confirmation card appeared, and the trained profile survived a page reload. This verifies the capture, persistence and recognition plumbing, not physical-camera accuracy; no physical camera, tremor, skin-tone variation or multi-user study has been run.

## Context recommendations versus the plain board

A scripted Chromium session composed three hospital-visit messages ("I need a doctor", "I want water", "Where is the toilet") with real DOM clicks and 180 ms pacing. Actions include tile/category selections, Say it and Clear.

| Run | Actions | Scripted wall time |
|---|---|---|
| Plain board | 18 | 3.86 s |
| With context recommendations | 19 | 4.15 s |

**The recommendations did not reduce taps in this scenario.** They add one context selection; they save category navigation only when a suggested word is not already reachable from the current tab. The defensible benefit is recognition and search: eight likely hospital words appear in one place with a factual reason, instead of the person remembering which category holds "nurse" or "medicine". We report the null result rather than claim an efficiency gain we did not measure.

The earlier static-board comparison still stands: "I want water" costs 5 selections / 1.10 s in EXPRESS versus 3 / 0.60 s on a 24-word static board and 1 / 0.20 s on a 12-phrase board; QuickBar Help already matches a phrase board.

## Bidirectional understanding

One real `ai.simplify` call on: "Before we leave for school, make sure you finish your breakfast and put everything you need into your school bag. Do not leave before 8 am, and only go if the nurse says it is safe." The reply returned a summary, four ordered steps and three preserved conditions, including the negation and the nurse condition; the original stayed available behind a toggle. Single functional check, not an accuracy benchmark.

## Accessibility and responsiveness

- axe-core WCAG 2.1 A/AA: **0 violations** on `/`, `/speak`, `/respond`, `/studio` at 1280 × 900.
- Studio graph nodes are keyboard-operable (`role="button"`, `tabIndex=0`, accessible name, `aria-pressed`, Enter/Space, visible focus). A scripted Tab sequence reached "meal, Context" and Enter opened its detail.
- No horizontal overflow at 375, 768 or 1280 px on the four routes. Malayalam and Hindi new UI rendered; the longest Malayalam recommendation reason wrapped inside its tile.
- This is not testing with screen-reader users, switch hardware or people with cognitive disabilities.

## Unverified in this round

A physical camera and a real person using gestures; microphone capture on a real device (permission denial and typed paths were tested); a live Manus agent task (proxy key 401, no agent key). Production offline behaviour was rechecked in the QA round: `/speak` and `/studio` loaded with the server stopped and the board composed a message. Studio graph node detail sentences remain English in Malayalam and Hindi interfaces.
