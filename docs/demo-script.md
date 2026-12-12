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
- Tap an answer; a preview card appears ("CHECK THE MESSAGE"), showing exactly what will be said. Only **Say it** speaks.
- Point out the **repair** panel: "If the partner did not understand, EXPRESS offers ways to say it again, another way, or to ask a yes/no."

*Fallback:* type the question into the text field. Say plainly: "The microphone needs a quiet room and a connection; the typed path is the same."

### 5. LEARN (60 s)

- Open **Learn**, choose topic **Colours around us** (or an object from the board).
- Show the lesson: short sections, an example, four activities.
- Answer one activity **wrong** on purpose. "Not quite — the answer is green, because..." "Gentle. No buzzer. It explains and lets you try again."
- Answer the next one right.

### 5a. A personalised pack, and the four modes joined up (45 s)

Before the demo, save a pack in **Settings → Situation packs** (for example "Hospital visit") and add one word from SHOW and one word from LEARN to the board.

- In **Speak → Packs**, open "Hospital visit". Show that its phrases use the person's own saved words and language.
- From the pack, go to **Learn → Rehearsal** and pick "Hospital visit". Choose a phrase, hear the partner's reply, and show the feedback: "That felt right" / "Close" / "Another way" — no score, because this is practice, not a test.
- Back in **Speak**, point at the saved word from SHOW and the three words from the lesson, now on the Learning tab. "Camera to word, word to lesson, lesson to board, board to sentence — that is the loop."

*Be honest about the agent:* "This pack was produced by the Manus agent workflow and saved on this device. I cannot generate a new one live today because this deployment has no working Manus API key — the Settings card says exactly that, and the fallback is the editable manual pack you just saw." Do **not** claim a live agent task. If a key is configured before the demo, generate a pack on stage instead, approve it, and save it, then run the rehearsal from it.

### 5b. Offline proof (40 s)

- Turn Wi-Fi and mobile data **off** (airplane mode) in front of the audience.
- Reload the app. It opens. Build "I want water" and press **Say it** — the device voice speaks.
- Open **Show** and **Learn** once each to prove every core screen still loads from the service worker.
- Say: "The board, saved words, sentences, lessons, routines, scenes and device speech work with no network. The AI features do not, and they say so instead of pretending."

*Fallback:* if the deployed app was not opened online once on this device, the service worker has nothing cached. Open it online before the demo. If speech is silent, check the device volume and that a system voice is installed for the chosen language.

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

## Three-minute version

When there is no time for the full walkthrough, cut in this order and keep the loop and the offline proof:

1. **0:00** The opening question, then one sentence of problem framing (from the pitch).
2. **0:20** SPEAK: build "I want water" and say it. Mention Yes/No/Stop/Help are always on screen.
3. **0:50** SHOW: upload the prepared photo, tap one object, save the word. "Camera to word."
4. **1:15** LEARN: finish a two-step check and press **Use in Speak**; the word is now on the board. "Word to lesson, lesson to board."
5. **1:40** RESPOND: type the partner's question, choose an answer, show the confirmation preview before it speaks. "Nothing is spoken without confirmation."
6. **2:10** Open the saved situation pack and the rehearsal built from it. State the agent limitation in one sentence.
7. **2:30** Airplane mode, reload, say "I want water" with the device voice. "This is the part that has to work when everything else fails."
8. **2:45** Close with the pitch's last two lines.

The four modes, the saved pack and the offline proof are non-negotiable; the language switch and scanning demonstration move to the question-and-answer section if time runs short.
