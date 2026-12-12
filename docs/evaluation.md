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
