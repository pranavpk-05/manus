# Project description

**EXPRESS — Adaptive Intelligence for Human Expression**
Manus Fellow Event | Water Metro Edition — TechX CogniCraft 2026 · Track 01 Software · Theme Intelligence × Humanity

## The problem

Hundreds of thousands of people in India alone live with a communication disability after a stroke, with cerebral palsy, with autism, or with a progressive condition such as ALS. They understand far more than they can express. Existing communication aids are powerful but demand training: a user must learn where words live in a grid before they can ask for water. In the moment that matters — the ward round, the family dinner, the pain that needs describing now — that training time is exactly what is missing.

The people around them struggle too. A caregiver asks an open question ("what would you like?") and gets a shrug, not because the person has nothing to say but because the answer space is too large.

## The idea

EXPRESS turns the phone in the caregiver's pocket into a communication partner with four moves:

1. **SPEAK** — the person taps a few pictures. A sentence engine assembles them into a grammatical sentence with negation, attributes and questions preserved, and speaks it aloud in English, Malayalam or Hindi.
2. **SHOW** — the person points the camera at something. EXPRESS names it, offers ways to talk about it, and lets the person save the word to their board.
3. **RESPOND** — the partner's question is heard, simplified into one question, and turned into a few answers the person can choose from. If the answer is misunderstood, repair options are offered.
4. **LEARN** — a lesson about the object in front of the person, a page, a document or a topic, with a short comprehension check and gentle feedback.

The loop that ties them together: **discover → understand → remember → communicate → apply**. A word found through the camera becomes a lesson, then a tile on the board, then a sentence in a real conversation.

Under that loop sits a newer layer, built for this hackathon:

- **A Personal Language Engine.** Personal gestures are trained on the device from MediaPipe landmarks, normalised for hand position, size and rotation, and matched against the person's own samples. Unknown or ambiguous movements are rejected; a recognised meaning is shown and must be confirmed. The optional Intelligence Studio tests the profile on held-out samples and reports the result honestly.
- **A Personal Communication Graph.** Only confirmed choices are stored: which concept the person chose in which context, and how often they accepted it from a suggestion. Context suggestions are ranked deterministically and carry a factual reason. The graph can be inspected and edited in Studio; it is not a diagnosis and is not used to infer intelligence.
- **Bidirectional understanding.** A partner's long instruction becomes a summary, numbered steps and a "conditions kept" list that preserves negation, time, quantities and safety warnings. The original is always one tap away.
- **Communication repair and adaptive routines.** Incomplete messages trigger structured choices instead of a guess. A routine offers repeat, ask-someone and leave-for-later, and lists skipped steps with a way back.

## The design decisions that matter

**A stable board, not a shifting one.** The core board never reorders itself. AI suggestions and personal words live in their own areas, so motor memory is never broken by a clever algorithm.

**Confirm before speaking.** Every message passes through a large overlay with the sentence and a Say it button. Nothing is spoken on the person's behalf without their confirmation.

**Possibilities, not assumptions.** Recognition returns "likely dog", "possibly shirt", not "this is your dog". Confidence is shown, and the person chooses.

**Real AI, or an honest fallback.** Every AI call has a typed failure path with a human message and a route back to the board. There are no canned detections and no simulated recognition.

**Two languages at once.** A Malayalam interface with English speech, or the reverse. Interface language and speech language are separate settings.

**Core communication works offline.** The board, the sentence engine, saved words, lessons, routines, gesture profile, graph and device-voice speech work without a network.

**No hidden model of the person.** No response-speed score, no diagnosis field, no automatic reordering of the core board, no speaking without confirmation. The graph records what the person did, not who they are.

## The build

A React 19 + TypeScript + Tailwind 4 PWA with a wouter router and a tRPC server on Express. The sentence engine is deterministic and tested; the AI features are server-side, validated with strict JSON schemas and zod, rate-limited, cached, and honest about failure. Vocabulary is 175 concepts across ten categories in three languages. IndexedDB version 6 adds confirmed associations and a bounded replay log alongside settings, words, lessons, routines, rehearsal, passport and gesture samples. The optional Studio is a separate route linked from Settings, not a new home-screen button. A service worker, manifest, maskable icon and shortcuts make it installable.

## What it is not

Not a medical device. Not clinically validated. Not a replacement for a prescribed AAC system. Not yet tested with the people it is for. It is a working prototype that demonstrates a different approach, built to be tested next with users, clinicians and caregivers.
