# Three-minute pitch

*Spoken text, about 420 words, with stage directions. Timings are approximate.*

---

**[0:00 — Open with a question to the audience]**

"Raise your hand if you have ever been in a hospital ward and watched a patient try to tell a nurse something, and fail."

*Pause. Most hands stay down. One or two go up.*

"Now imagine that is every conversation, every day, for the rest of your life."

**[0:25 — The problem]**

"After a stroke, with cerebral palsy, with autism, with ALS — hundreds of thousands of people in India alone understand almost everything and can say almost nothing. We give them communication boards. They work. But they demand training: you must learn where the words live before you can ask for water. And in the moment that matters — the pain that needs describing now — there is no time to learn."

**[0:50 — The idea]**

"We built EXPRESS: adaptive intelligence for human expression. It keeps four familiar moves, and underneath them it learns from what this person actually confirms."

*Show the home screen.*

"**Speak.** Tap a few pictures. A sentence engine builds a real sentence — with the 'not', with the 'cold', with the question mark — and says it aloud. English, Malayalam or Hindi."

*Tap I, want, water, cold; show "I want some cold water."*

"**Show.** Point the camera at something. EXPRESS names it, offers things to say about it, and lets you save the word."

*Show the pug result.*

"**Respond.** Your partner asks a question. EXPRESS hears it, turns it into one simple question, and gives you a few answers to choose from."

*Show the tea-or-coffee result.*

"**Learn.** A lesson about the object in front of you, or a page, or a topic — with a short check and gentle feedback. Learn a word, then use it to speak."

**[1:45 — The new layer]**

"Three things are new this round.

**The board learns the moment.** Choose Hospital and EXPRESS puts pain, water, doctor, nurse and toilet first, each with a plain reason: 'common need here', or 'you chose this here before'. Tap Water and the link is stored only because you confirmed it.

**It asks instead of guessing.** Tap 'Go' and it does not invent a destination. It asks 'Where do you want to go?' and offers places, plus a way to say the message as it is.

**It understands the other direction too.** Paste a partner's long instruction — school bag, breakfast, do not leave before 8, only go if the nurse says it is safe — and EXPRESS returns a short summary, numbered steps and a 'Conditions kept' list. The 'do not' survives. The original is always one tap away."

*Open Settings → Intelligence Studio.*

"This is the optional Studio, not the home screen. It shows the confirmed graph, lets you delete a link, and tests your own gestures on held-out samples. No diagnosis, no hidden score, no inference from how fast you answered."

**[1:45 — Why this is different]**

"Three decisions keep this honest.

It never guesses. It says 'likely dog', not 'this is your dog'.

It never speaks for you without confirmation. Every message goes through a big Say it button.

And it keeps the original. When understanding fails, the partner's words are still there and the board still works."

**[2:10 — What is real]**

"Everything you just saw is running: real vision, speech recognition, Malayalam and Hindi speech, a tested sentence engine and 69 passing tests. The gesture classifier was measured on 22 real hand photos: 68.2% held-out accuracy, zero wrong gestures, 86.4% of unseen gestures rejected. That is why gestures are experimental and always confirmed. On the same kind of three-message hospital task, context suggestions did not reduce taps — 18 versus 19 — so we do not claim they do. Their benefit is recognition and search."

**[2:25 — What is next, honestly]**

"What we have not done is test it with the people it is for. No clinician has reviewed it. No live camera or microphone run was possible in this environment. That is the next step: a formative study with aphasia patients, their caregivers and speech-language pathologists — and we will publish the results, good or bad."

**[2:45 — Close]**

"Communication is not a feature. It is how a person stays a person. EXPRESS adapts to the person — not the other way round."

"Thank you."

---

## Questions to expect

**"Isn't this just ChatGPT with pictures?"**
No. The model is one component. The value is the loop — camera to word, word to lesson, lesson to board, board to sentence — plus the safety rails: confirmation, confidence, fallback and a stable board that never reorders.

**"Why not just use Proloquo2Go?"**
We should, for deep vocabulary and clinical access methods. EXPRESS is for the spontaneous moments those systems are slow at, and for Malayalam and Hindi speakers, who are poorly served today.

**"What about privacy?"**
No accounts, no analytics, data stays on the device, photos are stripped of metadata, audio is never stored. The server does see what it forwards to the model — we say that plainly rather than claiming end-to-end privacy we cannot provide.

**"What does it cost?"**
The model calls are metered. A session of a dozen messages costs a few rupees at current rates. The app itself is a static bundle plus a small server.
