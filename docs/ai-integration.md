# AI integration

EXPRESS uses four AI capabilities: image understanding (SHOW), language understanding (RESPOND, clarification, repair), lesson generation (LEARN), and recorded speech (text-to-speech and speech-to-text). This document describes every call, the contract it must satisfy, what happens when it fails, and the limits that protect both the user and the running cost.

All calls leave the browser only through the EXPRESS server. The browser never sees an API key. The server reaches the Manus platform proxy at `MANUS_API_URL` with `MANUS_API_KEY`; nothing is called directly from the client.

## Model selection

`server/ai/llmJson.ts` asks the proxy for the list of callable models once per process and picks the first available from a preference list:

| Kind | Preference order |
|---|---|
| Text | `gpt-6-luna`, `gemini-3.8-flash`, `gpt-6-sol`, `gemini-3-flash-preview` |
| Vision | `gemini-3-flash-preview`, `gemini-3.8-flash`, `gpt-6-sol` |

If the catalogue cannot be read, the first entry of the list is used and the call simply fails soft if that model is not available. Model names are data, not code — changing the proxy's catalogue does not require a code change, only the list order.

## Structured output, and what happens when it breaks

Every text and vision call is a single system prompt plus one user message, with a **strict JSON schema** response format. The schemas live in `server/ai/service.ts` and are also parsed with zod after the fact. `completeJson()` makes two attempts:

1. With `response_format: json_schema`.
2. Without a response format, relying on the prompt and a JSON extractor that strips code fences or surrounding prose.

If both attempts fail, the function returns `null`. The tRPC procedure then throws a typed error (`BAD_GATEWAY`) with a human message, and the UI shows that message with a route back to the picture board. **There is no simulated result path.** If the model cannot answer, the user is told so.

## Calls

| Procedure | Used by | Input | Output schema | Max tokens | Limit / minute / IP |
|---|---|---|---|---|---|
| `ai.recognize` | SHOW | JPEG data URL (≤ 6 MB), language, optional context | `recognize` | 3500 | 12 |
| `ai.suggest` | SPEAK “More ways to say it” | selected labels (1–12), language, context | `suggest` | 1000 | 20 |
| `ai.respond` | RESPOND | transcript (≤ 1200 chars), language, up to 60 known words | `respond` | 1400 | 15 |
| `ai.repair` | RESPOND repair | sent message, partner reply, language | `repair` | 900 | 12 |
| `ai.lessonFromObject` | LEARN from a recognised object | English object label | `lesson` | 3600 | 8 |
| `ai.lessonFromImagePage` | LEARN from a page photo | JPEG data URL | `lesson` | 3500 | 8 |
| `ai.lessonFromText` | LEARN from PDF or pasted text | 40–12 000 characters | `lesson` | 3000 | 8 |
| `ai.lessonFromTopic` | LEARN from a topic | 3–300 characters | `lesson` | 3600 | 8 |
| `ai.translateConcept` | Saving a new word | English label, target language | `concept` | 500 | 15 |
| `POST /api/tts` | Speech button | text (≤ 500 chars), language | audio file | — | 90 |
| `POST /api/transcribe` | RESPOND microphone | audio ≤ 12 MB | transcript | — | 40 |

Limits are a fixed one-minute window per IP and per scope (`server/ai/rateLimit.ts`). Exceeding one returns `TOO_MANY_REQUESTS` with “Please wait a moment before trying again.” They are deliberately generous for one person using the app and tight enough that a script cannot drain credits.

Two in-memory caches reduce repeat cost: recognition results are keyed by a hash of the image prefix and length (40 entries), and speech files by a hash of voice, language and text (120 entries). Both are per-process and lost on restart.

## Prompt contracts

**Recognise.** The prompt asks for one to three likely objects with a confidence of low/medium/high, each with an English label, a label in the user's language, and an icon name chosen from a closed list in `shared/icons.ts`. The model is told explicitly not to identify people, not to guess names or relationships, and to say “unclear” rather than invent. It also returns a short description and 3–5 candidate messages the person could say about the object. The confidence values are the model's own estimates, and the UI labels them as such (“likely”, “possibly”) rather than as facts.

**Suggest.** Given the selected labels, return exactly three complete, first-person sentences that preserve what was selected — including negation. The prompt forbids adding objects the person did not choose.

**Respond.** The partner's sentence is rewritten as one short question, plus 2–6 answers in the first person. The prompt requires the answers to be jointly sensible (if tea is offered, “no thank you” is an answer, not “I want tea”). Each answer is capped at 12 words.

**Repair.** Given the message EXPRESS spoke and the partner's reply, return a short restatement of what the partner seems to be asking and three repair options (repeat, say it another way, yes/no).

**Lesson.** One schema serves objects, pages, documents and topics: title, 3–4 short sections, one worked example, 2–4 comprehension activities (multiple choice or true/false) each with 3–4 options, the correct index, an explanation shown after answering, and 3–6 vocabulary items with definitions. The prompt sets a reading level for an adult with aphasia: short sentences, one idea each, no jargon, no baby talk. Activities are capped at four because earlier attempts with more were rejected by the schema validator.

**Translate.** For a newly saved word, return the label in the target language plus the forms the sentence engine needs (plural, locative, dative where relevant) and an icon from the closed list.

## Speech

**Text-to-speech** (`server/ai/tts.ts`) posts a task to `/v1/audio/speech/tasks` with one voice per language — Kore (English), Callirrhoe (Malayalam), Aoede (Hindi) — a BCP-47 language tag (`en-IN`, `ml-IN`, `hi-IN`) and the style “clear, warm, unhurried”. It polls the task up to 18 times, about 18 seconds in total, and returns the audio bytes. A Malayalam sentence took roughly four seconds in testing. The service first checks `/v1/audio/voices` for `enabled` (cached 10 minutes); if speech generation is not enabled on the plan, `/api/tts/status` reports it and the client falls back to the device's speech synthesiser. The browser plays the returned audio through a single reusable `Audio` element, and the server sets `Cache-Control: private, max-age=86400` so a repeated phrase does not need a round trip.

**Speech-to-text** (`server/ai/transcribe.ts`) sends the recording once, as multipart form data, to `/v1/audio/transcriptions`. The primary model is `scribe_v2` with an ISO 639-3 language code (`eng`, `mal`, `hin`); if it fails, `whisper-1` is tried with a language hint in the prompt. In testing, `scribe_v2` transcribed a Malayalam recording correctly, while `whisper-1` returned Tamil script — which is why the order is fixed. Bracketed non-speech annotations are stripped and whitespace collapsed. Audio is held in memory for the duration of the request and never written to disk.

## Data handling

- Images are resized and re-encoded to JPEG in the browser (`client/src/lib/image.ts`) before upload, which also strips EXIF metadata such as location.
- PDFs are parsed in the browser with pdfjs-dist; only the first pages' text is sent, and only when the person asks for a lesson.
- The server does not log images, transcripts or lesson content. Logs contain model names, HTTP status and truncated error text.
- No AI feature runs without an explicit action by the person using the app. The camera is not continuously analysed.

## Known limits

- The proxy's latency for a vision call is typically a few seconds; the UI shows a progress state rather than a fake instant answer.
- Language quality for Malayalam and Hindi is better on shorter outputs; long lessons occasionally contain a literal translation, which the caregiver settings allow editing around.
- Rate limits are per IP, so several devices behind one hospital network share a bucket.
- The model catalogue is checked once at start-up; a model removed mid-session produces the fallback path, not a silent wrong answer.
