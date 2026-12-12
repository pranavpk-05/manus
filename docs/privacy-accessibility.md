# Privacy and accessibility

EXPRESS is designed for people who may not be able to read a privacy policy, explain their preferences, or notice that a camera is running. Privacy and accessibility are therefore treated as product requirements, not settings.

## Privacy

### What is stored, and where

Everything personal lives in the browser's IndexedDB on the device, under a single database:

| Stored | Examples |
|---|---|
| Settings | interface and speech language, text, button and tile size, scanning speed, contrast, reduced motion, voice choice |
| Personal vocabulary | words saved from SHOW, with a photo thumbnail |
| Saved lessons | generated lessons, with their activities |
| Recent messages | the last sentences spoken, so a person can repeat one |
| Confirmed associations | how often a concept was chosen in a context, and how often it was accepted from a suggestion |
| Replay events | the last 300 meaningful actions with kind, label, context, duration and timestamp; no audio or images |
| Gesture profile | the person's own normalised landmark samples, linked to a meaning |

There is no account, no login, no cookie-based tracking and no analytics SDK. The only cookies are none; session identity is not used because the application has no user model. A person can export everything as a JSON file and delete everything from Settings; deletion asks for a second tap.

### What leaves the device, and when

Only four kinds of data leave the browser, each triggered by an explicit action:

1. **A photo** — when the person taps "Look at this" in SHOW or chooses a page photo in LEARN. The image is resized and re-encoded to JPEG first, which strips EXIF metadata (including location), and sent once to the server, which forwards it once to the vision model. It is not written to disk.
2. **Text** — the selected words for suggestions, the partner's transcribed question, the message for repair, pasted document text, a topic. Sent once per request.
3. **A recording** — only when the person taps the microphone in RESPOND. Held in memory for the duration of the transcription request and discarded. The recording is never played back to the partner, and the app does not keep a copy.
4. **A long partner message** — only when the person taps "Make it simple" in RESPOND. The text is sent once to the simplification procedure; the structured reply is not stored on the server and the original stays on the device.

The server keeps short-lived in-memory caches (recognition results keyed by an image hash, speech files keyed by text hash) so that repeating the same request does not cost a second call. These caches disappear when the process restarts and are never persisted. Server logs contain model names, HTTP status codes and truncated error messages — not images, transcripts or lesson text.

### What is deliberately not done

- **No face recognition, no identity.** The recognition prompt forbids naming people or inferring relationships. A person is described as "a person", never "your son".
- **No always-on camera.** The camera stream is opened by a tap and closed when the capture finishes or the page is left.
- **No silent background uploads.** A progress indicator is shown for every AI call.
- **No advertising, no third-party scripts** beyond the bundled application code.
- **No forced consent wall.** The app works offline for its core communication functions without any network call at all.

### A limitation worth stating

The server sees the photos and text it forwards in order to process them. The Manus platform proxy and the underlying model provider therefore receive the content of each request. EXPRESS minimises what is sent and for how long, but it cannot make a server-side model local. A fully on-device version would require a different model runtime; that is on the roadmap, not in this build.

## Accessibility

### Motor access

- Every interactive element is at least 56 px tall; primary actions ("Say it") are 64 px. Tiles can be set to standard, large or extra-large from Settings.
- **Single-switch scanning**: turning on scanning highlights one `data-scan` element at a time at a settable speed (0.8–3 s) and activates the highlighted element on Space, Enter or a screen tap anywhere. The highlight is a thick, high-contrast outline rather than a colour change alone. The whole page is scanned, so the header (Back, Home, Language, Settings) and the always-available Help/Yes/No/Stop bar are reachable; while a dialog is open, only that dialog is scanned.
- **Keyboard**: Tab order follows reading order and includes the bottom quick bar (Help, Yes, No, Stop); Escape closes the confirmation overlay; the overlay moves focus to "Say it" and returns focus to where it was.
- A tap anywhere during scanning acts as the switch, so a head-pointer, a jelly-bean switch mapped to Space, or a partner pressing the screen all work.
- **Personal gestures (experimental, optional)**: hand landmarks are computed on the device by MediaPipe from the camera stream, and only normalised numbers are classified; no video is uploaded or stored. A gesture must be seen steadily for three frames, ambiguous or unknown shapes are ignored, and nothing is spoken until the person confirms the match.
- **Intelligence Studio**: the optional `/studio` route is linked from Settings, not the home screen. Every graph node is a keyboard-operable button with an accessible name, `aria-pressed` and a visible focus ring; zoom and reset controls have labels; the graph has a text summary and a node detail panel. axe-core reports 0 WCAG 2.1 A/AA violations on `/`, `/speak`, `/respond` and `/studio`.

### Vision

- Text sizes normal / large / extra-large, applied through a root font scale so every screen follows.
- High-contrast mode swaps the warm palette for near-black on white with stronger borders.
- Pictograms are line drawings with consistent stroke weight, paired with words (labels can be hidden for symbol-only use, and shown again for reading support).
- Colour is never the only signal: correct and incorrect answers carry an icon and text as well as colour.

### Hearing

- Every spoken message is also shown as large text in the confirmation overlay.
- Captions are not applicable (there is no video); the partner's speech is transcribed to text in RESPOND, which serves the same purpose for a Deaf partner.

### Cognition and language

- One decision per screen: choose a picture, then confirm, then it is spoken. Nothing auto-advances.
- RESPOND produces one question and at most six answers, each short.
- Lessons use short sentences and a single idea per section; feedback is gentle ("Not quite — the answer is ..."), never punitive, and a wrong answer can be retried.
- Two languages can be mixed: a Malayalam interface with English speech, or the reverse. Switching the interface language never changes what is spoken until the person changes the speech language too.

### Motion and sensory

- Reduced-motion mode disables transitions and the pulsing scan highlight in favour of a static outline.
- No autoplaying sound; audio only follows a tap.
- Optional audio guidance speaks a short prompt when SPEAK opens and names each picture as it is chosen.

### Screen readers

Elements carry accessible names: buttons have visible text or `aria-label`; the quick bar is a labelled `nav`; choice groups use `role="group"` with the setting name; toggles use `aria-pressed`; the confirmation overlay is `role="dialog"` with `aria-modal` and a labelled heading; decorative icons are `aria-hidden`. The live message inside the overlay is an assertive live region, so a screen reader announces the sentence as soon as it is spoken.

**This has not been audited with VoiceOver, TalkBack, NVDA or JAWS.** The markup was written deliberately, but only manual testing with a screen reader can confirm the experience. Treat this section as design intent plus implementation, not certification.

## What the caregiver can and cannot change

Caregivers can add or remove words, edit labels, change languages, sizes, voice and scanning speed, and export or erase data.

Caregivers cannot remove Help, Yes, No, Stop from the quick bar, cannot disable the refusal path, and cannot make the app speak without a confirmation. A person must always be able to say "stop" and to say "no" without a caregiver's permission.
