# EXPRESS — hackathon engineering report

**Event:** Manus Fellow Event | Water Metro Edition — TechX CogniCraft 2026
**Theme:** Intelligence × Humanity · **Track:** 01 Software
**Positioning:** EXPRESS — Adaptive Intelligence for Human Expression

## 1. Why this is not another AAC grid

Most communication boards are static: the same words in the same places, chosen by a clinician, for an imagined average user. EXPRESS keeps a stable four-mode interface but changes what sits underneath it. The person's own confirmed choices become a local communication graph; the board can suggest what is likely *here and now* and explain why; incomplete messages trigger structured repair rather than a guess; a partner's long instruction is turned into short steps without dropping the conditions; routines wait and offer help instead of deciding for the person; and personal gestures are trained, tested and confirmed on the device.

The design rule is consistent across every feature: **suggest, show the reason, let the person confirm, and keep the original.** That is the "Intelligence × Humanity" claim in product form.

## 2. What changed in this round

| Capability | Implementation | Status |
|---|---|---|
| Personal Language Engine | `lib/gesture.ts`, `GesturePanel.tsx`, `Studio.tsx` | Experimental; classifier and real-photo benchmark pass, live camera untested |
| Personal Communication Graph | `lib/graph.ts`, IndexedDB `associations`, `/studio` | Implemented and tested |
| Context-aware recommendations | `Speak.tsx`, `graph.ts` | Implemented and tested; null result on tap reduction reported |
| Communication Repair Agent | `detectAmbiguity`, repair panel in `Speak.tsx` | Implemented and tested |
| Bidirectional understanding | `ai.simplify`, `UnderstandPanel` in `Respond.tsx` | Implemented and tested with a real model call |
| Adaptive routines | `RoutinePlayer.tsx` | Implemented and tested |
| Communication Replay Lab | `events` store, Studio timeline | Implemented and tested |
| Intelligence Studio | `/studio`, linked from Settings | Implemented and tested; axe 0 violations |
| Homepage identity | `Home.tsx` | Implemented; four modules unchanged |

Preserved from earlier rounds: four-mode home, 175 core concepts, deterministic sentence engine, visual scene boards, adaptive lessons, rehearsal, situation packs, routines, passport, scanning, high contrast, multilingual interface and speech, offline shell.

## 3. Intelligence architecture

```mermaid
flowchart LR
  subgraph Perception
    CAM[Camera / photo] --> MP[MediaPipe HandLandmarker]
    MP --> NORM[normaliseHand 42 features]
  end
  subgraph Intent
    TAP[Picture taps] --> SENT[sentence.ts deterministic]
    NORM --> NN[nearest neighbour + margin]
    SENT --> REPAIR[detectAmbiguity]
  end
  subgraph Context
    GRAPH[(associations: confirmed context→concept)]
    USE[(usage + progress)]
    GRAPH --> RANK[recommendForContext + reason]
    USE --> RANK
  end
  subgraph Understanding
    TEXT[Partner message] --> SIMPLIFY[ai.simplify structured]
    SIMPLIFY --> STEPS[summary + steps + preserved conditions]
  end
  subgraph Verification
    NN --> CONFIRM[show meaning, require confirmation]
    STEPS --> ORIGINAL[original text always available]
    REPAIR --> CHOICE[structured choices, never a guess]
  end
  subgraph Personalisation
    CONFIRM --> GRAPH
    CHOICE --> GRAPH
    TAP --> EVENTS[(bounded replay log)]
    GRAPH --> STUDIO[Studio graph + tests]
  end
```

The immediate path is local and synchronous. Only `simplify` and the older lesson/scene procedures call the network, and each has an offline message that keeps the original content usable.

## 4. Feature detail

### 4.1 Context-aware recommendations

Six contexts: meal, hospital, classroom, travel, home, with people. Ranking combines confirmed choices in that context, recency, acceptance from earlier suggestions, global use and learning progress. Each tile carries one factual reason: "Common need here", "You often choose this here", "You chose this here before", "Used recently", "Ready to practise" or "You have practised this". Suggestions can be hidden for the session. Accepting one is stored as a confirmed association.

The engine is deterministic and unit-tested; no model is called to rank words, so the board stays fast and explainable offline. A suggestion never speaks on its own: it adds a token to the message preview, which the person can edit or discard.

### 4.2 Communication Repair Agent

`detectAmbiguity` recognises three under-specified patterns:

- a destination verb without a place ("Go") → Home, Toilet, Outside, Hospital, School, Bus;
- a want/need without an object ("I want") → food and drink choices;
- a reason question without a reason ("Why?") → structured reason choices.

The panel offers "Say as it is" to dismiss it and keep the literal message. Every repair choice is logged. This is a rules engine, not an LLM: it is fast, predictable and cannot invent a destination.

### 4.3 Bidirectional understanding

`ai.simplify` returns a zod-validated object: `summary`, ordered `steps` with icon hints, and `conditions` that must survive. The prompt forbids adding facts and explicitly requires preserving negation, time, quantity and safety conditions. The UI shows the summary first, then numbered steps with per-step speech, then "Conditions kept", then the original behind a toggle. On failure it says the helper is unavailable and leaves the original message intact.

Verified once on a school-morning instruction with a time limit, a negation and a nurse condition; all three survived. This is a functional check, not an accuracy benchmark.

### 4.4 Personal gesture recognition

MediaPipe HandLandmarker runs locally from `/mediapipe` wasm and `/models/hand_landmarker.task`. Landmarks are translated to the wrist, scaled by hand size and rotated so the wrist-to-middle-knuckle axis is upright. The profile is the person's own samples; classification is nearest-neighbour with a threshold derived from their between-sample distances and a margin rule that returns `unknown` when two gestures are close. Recognition requires several stable frames, then shows the meaning and waits for confirmation. The optional link to a board concept means the confirmed meaning is spoken in the output language, not the interface language.

Measured on 22 real hand photographs: 68.2% held-out accuracy, 0 wrong gestures, 86.4% novel-gesture rejection, 0.008 ms classifier time. See `docs/evaluation.md`.

### 4.5 Adaptive routines

The routine player always shows Back, Next, Skip and Repeat. "I cannot find what I need" opens three options: hear the step again, ask someone for help (speaks a help phrase), or leave the step for later. Skipped steps are listed on the finish screen with a direct return, so leaving something for later is reversible. The routine never marks a skipped step as done.

### 4.6 Communication Replay Lab and Studio

The replay log records kind, label, context, duration and timestamp for meaningful actions, capped at 300. Studio computes average and maximum measured durations and can clear the log. The graph explorer shows contexts, concepts, packs, gestures and preferences with filters, zoom, pan, keyboard-operable nodes and confirmed-link deletion. The recognition test runs leave-one-out on the person's own gesture samples and a novel-shape rejection test. The limits section states that this is a small personal sample, not a clinical measure.

### 4.7 Homepage identity

"Technology that learns your language." with three cards — Express (say what you mean, your way), Understand (make sense of what others say), Grow (build everyday independence) — above the unchanged four large modules. The home screen still has exactly four module buttons; the identity strip is explanatory text and small cards, not new navigation.

## 5. Audit fixes in this round

| Issue | Fix |
|---|---|
| Repair panel repeated "Do you mean more?" under its own question | Removed the redundant subtitle; section label now uses the question |
| Studio graph nodes were mouse-only `<g onClick>` elements | `role="button"`, `tabIndex=0`, accessible name, `aria-pressed`, Enter/Space, visible focus ring; verified by scripted Tab + Enter |
| Recommendation reason text was 10.4 px | Raised to 12 px (`text-xs`); longest Malayalam reason still wraps inside the tile |
| Routine help could feel like a dead end | Added repeat, ask-someone and leave-for-later; skipped steps listed with return |
| New UI had no Malayalam/Hindi strings | Added en/ml/hi keys for contexts, reasons, repair, Studio, recognition, replay, identity and routine help |
| Studio zoom/reset labels were English-only | Added `zoomIn`, `zoomOut`, `resetView` in all three languages |
| Icon-only controls in Studio had no accessible name | All three zoom/reset controls now have labels; axe reports 0 violations |

## 6. Verification performed

- `pnpm check` clean; `pnpm test` 69/69 passing across 11 files.
- Browser workflows: `/studio` graph, filters, zoom, recognition panel and replay; SPEAK context chips, recommendations, accepted association stored, repair choices; RESPOND `ai.simplify` with negation/time/condition; routine skip → finish → return to skipped step; Malayalam and Hindi new UI.
- axe-core WCAG 2.1 A/AA: 0 violations on `/`, `/speak`, `/respond`, `/studio`.
- Responsive: no horizontal overflow at 375, 768, 1280 px on the four routes.
- Real-photo gesture benchmark: 22 samples, 68.2% held-out accuracy, 86.4% novel rejection.

## 7. Privacy and responsible AI

- Gesture samples, associations and replay events never leave the device.
- No audio or images are stored in the replay log.
- `ai.simplify` sends only the text the person chose to understand; the response is not persisted on the server.
- No diagnosis field, no inferred intelligence, no response-speed score, no automatic rearrangement of the core board.
- AI failure is explicit; the original message and the offline board remain.
- Gestures are labelled experimental and require confirmation.

## 8. Limitations and honest gaps

- **Live camera capture and calibration were not exercised** in the sandbox. The model and classifier were tested on real still photos, not a live person.
- **No user study, clinical evaluation or screen-reader/switch-hardware test** has been run. The 0 axe violations are automated, not a substitute.
- **The Manus agent workflows are not demonstrated live.** The configured proxy key returns 401 and no agent key is available; the three workflows remain implemented and unit-tested against a mocked lifecycle.
- **Context recommendations did not reduce taps** in the measured hospital scenario (18 vs 19 actions). Their benefit is recognition and search, not selection count.
- **Offline behaviour of the new `/studio` route and recommendation data** was not re-tested after this round's changes; the earlier production build passed the stopped-server test.

## 9. How to run

```bash
pnpm install
pnpm dev          # http://localhost:3000
pnpm check
pnpm test
pnpm build
pnpm benchmark:gesture
```

Environment: `MANUS_API_URL`, `MANUS_API_KEY` for AI/speech; optional `MANUS_AGENT_API_KEY` for agent workflows. No key is exposed to the browser.
