# Three-minute demo — Intelligence × Humanity

**Goal:** show one person's language becoming visible, useful and reversible — without pretending the AI is always right.

**Before the room:** open the deployed app on a phone-sized window; English interface and speech; scanning off; volume up; **Settings → Personal gestures (experimental) enabled**; one saved gesture, one hospital association and one approved pack already present. Create the association by actually speaking a Hospital message: selections are recorded only after **Say it**. Keep a typed fallback for every microphone step.

## 0:00–0:20 — The problem

No slides. Point at the four buttons.

> "A person can understand everything in this room and still not be able to answer. Most communication apps give them a fixed grid built for an average user. EXPRESS starts from a different question: what has *this* person actually chosen, here, before?"

## 0:20–1:00 — SPEAK: the board learns, and asks when unsure

- Open **Speak**. Tap **Hospital**. Eight suggestions appear with reasons: "Pain — common need here", "Water — you chose this here before".
- Tap **Water**. The message preview builds; nothing is spoken until **Say it**.
- Clear, then tap **Go**. The repair panel asks *"Where do you want to go?"* with Home, Toilet, Outside, Hospital, School, Bus.

> "It did not guess a destination. It offered structured choices and a way to say the message as it is."

- Tap **Hospital** from the repair panel, then **Say it**. The large overlay speaks the sentence.
- Open **Settings → Intelligence Studio**. Point at the graph: contexts, concepts, two confirmed links, the replay timeline with measured times.

> "These links exist because the person confirmed them. Delete one and it is gone. No diagnosis, no hidden score, no inference from how fast they answered."

## 1:00–1:40 — RESPOND: understanding without losing the conditions

- Open **Respond → Understand a longer message**. Paste:
  *"Before we leave for school, finish your breakfast and put everything in your school bag. Do not leave before 8 am, and only go if the nurse says it is safe."*
- Tap **Make it simple**. The summary appears, then four numbered steps with speaker buttons.
- Scroll to **Conditions kept**: the negation, the time and the nurse condition are all there. Open **Show the original**.

> "A summary that drops 'do not' is worse than no summary. The original is always one tap away."

## 1:40–2:10 — SHOW and LEARN: the same vocabulary travels

- Open **Show**, choose the pug photo. Result: "dog — likely", with candidate messages.
- Tap **Save to my words**, then **Speak → My words**: the word is there.
- Open **Learn**, choose **Colours around us**, answer one activity wrong on purpose: "Not quite — green, because…". No buzzer.

> "The four modes share one vocabulary and one person's progress. SHOW puts a word on the board; LEARN practises it; SPEAK uses it."

## 2:10–2:40 — Personal gestures and the Studio test

- **Speak → Personal gestures**. Show the trained gesture ("Open hand = Hello"). Hold it; the meaning appears and waits for confirmation. Tap confirm; it speaks in the output language.
- Open **Studio → Recognition test**, run it. Report the person's own leave-one-out result and the held-out real-gesture rejection: one whole gesture is hidden from training, then its own samples are tested. With fewer than two gestures the screen says so instead of inventing a score.

> "On 22 real hand photos the same classifier scored 68.2% held out, with zero wrong gestures and 86.4% of unseen gestures rejected. That is why gestures are experimental and always confirmed — not a claim of clinical accuracy."

## 2:40–3:00 — Offline proof and close

- Turn off Wi-Fi. Tap **Yes**, **Help**, **Stop**; say a message with **Say it** (device voice). Open **Settings** and back.

> "Essential communication never needs a server. AI understanding needs a connection; when it fails, it says so and keeps the original."

> "EXPRESS — intelligence that adapts to the person, not the other way round."

## Fallbacks

| Failure | What to do | What to say |
|---|---|---|
| Microphone denied | Type the partner question | "The typed path is the same; the microphone is an input, not the product." |
| `ai.simplify` unavailable | Show the original text and the steps panel error | "The helper is offline; the original message is untouched." |
| Camera unavailable | Choose a photo from the library | "Every camera path has a labelled file fallback." |
| Gesture not recognised | Show the Studio test instead | "Unknown shapes are rejected on purpose; confirmation is required." |
| Studio graph empty | Use the pre-seeded profile or create one link live | "Only confirmed links are stored; an empty graph is honest." |
