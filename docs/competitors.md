# Competitor analysis

## The landscape

Assistive communication is a mature field with strong, well-tested products. EXPRESS is not a replacement for a dedicated speech-generating device or for a clinician-prescribed AAC system. It is a different bet: that a camera, a microphone and a modern language model can make communication faster and more spontaneous for people whose current tools require them to navigate deep vocabulary hierarchies before they can say anything.

The categories below are described from general knowledge of the field. No competitor was tested for this project, and no feature claims about specific products should be read as verified; product pages change constantly.

### Dedicated AAC apps

Grid-based speech-generating apps such as **Proloquo2Go**, **TouchChat**, **Grid 3**, **Snap Core First** and **CoughDrop** are the clinical standard. They offer mature symbol libraries, motor-planning-friendly layouts, extensive vocabulary sets, switch access, eye-gaze support and years of clinical validation. Their strength is depth and reliability; their weakness, from a newcomer's perspective, is that a new user must learn where words live, and a partner must wait while the user navigates.

**EXPRESS differs** by starting from a small core board plus a camera and a microphone, and by generating sentences from a handful of taps. It does not try to match their vocabulary depth or their device integrations.

### Communication boards and low-tech aids

Paper boards, letter boards and partner-assisted scanning remain widely used because they are cheap, robust and need no power. They work when everything else fails.

**EXPRESS borrows** their principles: a stable core, large targets, a partner who does the hard part. It adds speech output and a way to save new words, but it cannot replace a laminated board in a power cut.

### Text-to-speech and prediction tools

**Predictable**, **Proloquo4Text**, **Speech Assistant AAC** and similar apps provide text entry with prediction for people who can type. They are fast for literate users with reliable motor control.

**EXPRESS differs** by being picture-first, with typing as an optional path in RESPOND, and by offering Malayalam and Hindi as first-class languages rather than translations.

### AI-first communication prototypes

A number of research prototypes and newer apps use language models to expand telegraphic input into full sentences, or to generate answer options from a partner's question. These are the closest ideas to EXPRESS. They are typically English-only and text-first, and few are designed around a camera.

**EXPRESS's contribution** is the combination: vision, speech recognition, sentence generation, lessons and a shared vocabulary in three languages, in a single installable PWA that works offline for its core.

### Translation and learning apps

**Google Translate**, **Duolingo** and similar tools handle language and learning but are not designed for communication disability. Duolingo's gamification (streaks, loss aversion) is the opposite of what a person with aphasia needs.

**EXPRESS's lessons** are short, object-anchored and gentle, and connect directly to the words the person can then use to communicate.

## Where EXPRESS is genuinely different

| Dimension | Typical existing tool | EXPRESS |
|---|---|---|
| Starting point | Navigate a vocabulary grid | Tap a few core pictures, or point the camera |
| Partner's question | Partner adapts, or user navigates to an answer | Question becomes one simple prompt with 2–6 answers |
| Learning | Separate app or clinician session | Lesson about the object in front of the person, using the same words |
| Languages | English-first, others as add-ons | English, Malayalam, Hindi equal, interface and speech independent |
| Hardware | Often a dedicated tablet or device | Any phone or tablet, installable PWA |
| Offline | Usually yes | Yes for core communication; AI features need a connection |
| Personalisation | Clinician edits the grid; usage may reorder pages | Local confirmed-choice graph, context ranking with a factual reason, user can delete links; the core board never rearranges itself |
| Ambiguity | Partner guesses, or user navigates back | Structured repair choices for incomplete messages, plus "say as it is" |
| Partner's long message | Partner simplifies manually | Summary, numbered steps and preserved conditions, original always available |
| Gestures | Dedicated access methods with clinical setup | Experimental personal gestures trained and tested on the device, unknown shapes rejected, confirmation required |

## Where EXPRESS is weaker

- **No clinical validation.** Established AAC products have decades of evidence. EXPRESS has none.
- **No eye gaze, no head tracking, no device integrations** such as wheelchair or environmental control.
- **No clinician dashboard, no data export for therapy planning** beyond a JSON backup.
- **No vocabulary depth.** 175 concepts plus saved words is a starter set, not a full AAC system.
- **English, Malayalam and Hindi only.**
- **Dependence on a network and a paid model** for its differentiating features.

## Positioning

EXPRESS is best understood as a **complementary, situational tool**: fast for the moment when someone needs to say something now, and a bridge into learning the words that a fuller AAC system would organise. A realistic path is partnership with clinicians and AAC vendors rather than competition, with EXPRESS handling the spontaneous, camera-and-conversation moments and established systems handling deep vocabulary and access methods.
