# Demo script

A five-minute live demo, with fallbacks for every step. Practise it once with the network off to see the fallback paths.

## Before the audience arrives

1. Run the app (`pnpm dev` or the deployed URL) and open it on a phone-sized window or a real phone.
2. Install it to the home screen if you can, and open it from there — it shows better.
3. Set interface language to English, speech language to English.
4. Turn **off** scanning, high contrast and reduced motion for the main demo; you will turn them on deliberately later.
5. Have ready: a pug photo (or any clear object photo) in the photo library, a short PDF, and the partner question written down in case the microphone is unreliable.
6. Check `/api/tts/status` returns enabled, so the recorded voice is used.
7. Turn the phone's volume up. Test "Say it" once.

## The demo, step by step

### 1. The problem (30 s, no screen)

"There is a person in this room who understands everything I am saying and cannot answer me. EXPRESS is for them."

### 2. SPEAK (90 s)

- Open **Speak**. Point at the core board: "Yes, No, Stop, Help are always here, at the bottom, on every screen."
- Tap **I**, **want**, **water**, **cold**. The sentence line builds "I want some cold water."
- Tap **Say it**. The overlay opens large, speaks the sentence, and waits.
- Close it. Tap **I**, **not**, **like**, **food** → "I do not like this food." "The 'not' survives. That is the hard part."
- Tap **More ways to say it** to show AI alternatives — "three different ways to say the same thing, all keeping what I chose."

*Fallback:* if the network is down, the suggestions panel says it is unavailable and the board still works. Say so — it is part of the story.

### 3. SHOW (60 s)

- Open **Show**, choose the pug photo (camera if available).
- Result: "dog — likely", "shirt — possibly". "Note the words *likely* and *possibly*. It is not telling you what your dog is. It is offering possibilities."
- Tap one candidate message to hear it.
- Tap **Save to my words**. Then go to Speak → My words: "dog" is there, with the photo.

*Fallback:* if recognition fails, the error says so and the board is one tap away. Do not improvise a result.

### 4. RESPOND (75 s)

- Open **Respond**. Hand the phone to a colleague and ask them to say, out loud, "Would you like tea or coffee, and would you like sugar?"
- Press the microphone, let them speak, press stop.
- The transcript appears, then one simple question and several answers: "Yes please", "No thank you", "Coffee, no sugar".
- Tap an answer; it is spoken.
- Point out the **repair** panel: "If the partner did not understand, EXPRESS offers ways to say it again, another way, or to ask a yes/no."

*Fallback:* type the question into the text field. Say plainly: "The microphone needs a quiet room and a connection; the typed path is the same."

### 5. LEARN (60 s)

- Open **Learn**, choose topic **Colours around us** (or an object from the board).
- Show the lesson: short sections, an example, four activities.
- Answer one activity **wrong** on purpose. "Not quite — the answer is green, because..." "Gentle. No buzzer. It explains and lets you try again."
- Answer the next one right.

### 6. Language (30 s)

- Open **Settings**, switch interface language to **Malayalam**. The whole interface changes.
- Switch speech language to Malayalam, go back to Speak, tap a saved word, **Say it** — Malayalam speech.
- "Interface in Malayalam, speech in English, or the reverse. Two separate settings, because people mix languages."

### 7. Access (30 s)

- In Settings, turn on **scanning**. Return to the board and let it highlight tiles one at a time; press Space to select.
- Turn on **high contrast** and **large text**.

### 8. Close (30 s)

"What you saw is real: real vision, real speech, real Malayalam. What we have not done is test it with patients and clinicians. That is the next step, and we will publish what we find."

## Questions to have answers ready for

- **"What if the AI is wrong?"** The person confirms before anything is spoken; recognition shows confidence; suggestions preserve the selected words; the board is always available.
- **"Is my photo uploaded?"** Yes, for that one request, stripped of metadata, not stored. Say it directly.
- **"Does it work without internet?"** The board, sentences, saved words and device voice do; the AI features do not.
- **"Is it accessible?"** Large targets, scanning, keyboard, contrast and sizes are built in; it has not been audited with a screen reader yet.
