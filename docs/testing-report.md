# Functional testing report

This report records what was actually run, on what, and what was observed. It separates automated tests from manual browser sessions and states plainly what was not tested.

Environment: Manus cloud sandbox (Ubuntu), Node 20, pnpm 9, Chromium driven through the Manus browser tool and through Playwright for screenshots. The application ran from source with `pnpm dev` on port 3000, with the platform AI proxy configured. Dates: 12 December 2026.

## Automated tests

`pnpm test` — vitest 2.1.9.

```
✓ client/src/lib/sentence.test.ts (12 tests) 33ms
✓ server/auth.logout.test.ts (1 test) 6ms
✓ server/platform.test.ts (7 tests) 32ms
Test Files  3 passed (3)
     Tests  20 passed (20)
```

The 12 sentence-engine tests are the ones written for this project. They cover:

| Case | Input | Expected and observed |
|---|---|---|
| Statement with attribute | I, want, water, cold | "I want some cold water." |
| Negation | I, not, like, food | "I do not like this food." |
| Fixed phrase | pain, head | "I have a headache." |
| Question | where, toilet | "Where is the toilet?" |
| Modal + verb + place | I, want, go, home | "I want to go home." |
| Same in Malayalam | I, want, go, home (ml) | "എനിക്ക് വീട്ടിൽ പോകണം." |
| Different modal | I, need, go, home | "I need to go home." |
| Hindi punctuation | question in Hindi | Danda (।) normalised, no doubled punctuation |
| Single word | Help | "Help." |
| Empty selection | — | Empty string, no crash |
| Fallback | unusual label sequence | Literal labels, flagged as ungrammatical |
| Language independence | same concepts in en/ml/hi | Same structure, language-specific output |

The remaining 8 tests belong to the starter template (logout, platform session binding) and confirm the template was not broken.

`pnpm check` — TypeScript with no emit: passes. `pnpm build` — production build of client and server: exit 0.

## Manual browser sessions

Each row is a session performed in a real browser against the running application. "Observed" means what was on screen or in the network log, not what was intended.

| # | Screen | Action | Observed |
|---|---|---|---|
| 1 | Home | Open the app | Four module cards, quick bar (Help, Yes, No, Stop) pinned at the bottom, language selector |
| 2 | SPEAK | Tap I, then want | Sentence line shows "I want something."; "Say it" enabled; AI suggestions panel offers complete sentences |
| 3 | SPEAK | Switch board to Malayalam | Malayalam labels render; a saved word "പട്ടി" appears under My words |
| 4 | SPEAK | Tap Say it | Confirmation overlay opens with the large sentence and a spoken version; focus moves to Say it; Escape closes |
| 5 | SPEAK | Undo and Clear | Selection removed one tile at a time; Clear empties the sentence and disables Say it |
| 6 | SHOW | Upload pug photo (no camera in sandbox) | "dog" (likely) and "shirt" (possibly); short description; 5 candidate messages |
| 7 | SHOW | Save "dog" to words | Word appears under My words and in Settings; no overlay opens on save |
| 8 | RESPOND | Type partner question "Would you like tea or coffee, and do you want sugar?" | One simplified question; 6 coherent first-person answers including refusal options |
| 9 | RESPOND | Choose an answer | Answer is spoken and shown; repair panel available if the partner replies |
| 10 | LEARN | Topic "Colours around us" | Lesson with 4 sections, a worked example, 4 comprehension activities, vocabulary; wrong answer gives gentle feedback and explanation; correct answer confirmed |
| 11 | LEARN | Leave and return | The saved lesson is still listed and reopens |
| 12 | Settings | Switch interface language to Malayalam | Entire interface switches; speech language stays independently selectable |
| 13 | Settings | Turn on scanning | One element highlighted at a time; highlight visible; speed slider changes interval |
| 14 | Settings | Change text size and tile size | Board tiles and text resize immediately |
| 15 | Settings | High contrast | Palette switches to black on white with stronger borders |

### API-level checks (outside the browser)

| Check | Result |
|---|---|
| Vision with a JPEG data URL | Returned structured JSON with objects, confidence, icon names, options |
| Text completion with JSON schema | Valid JSON matching schema |
| TTS, Malayalam, one sentence | Audio returned in about 4 seconds; plays in browser |
| TTS, English | Audio returned; voice Kore |
| STT, Malayalam recording, `scribe_v2` with `mal` | Correct Malayalam transcript |
| STT, same recording, `whisper-1` | Returned Tamil script — wrong language; confirms the fallback order matters |
| `/api/health` | 200 |
| `/api/tts/status` | Reports whether recorded speech is enabled |
| Rate limit | Exceeding a bucket returns `TOO_MANY_REQUESTS`, not a silent failure |

### Bugs found and fixed during testing

| Bug | Cause | Fix |
|---|---|---|
| Nested `<span>` warning on Home | Invalid markup in module card | Restructured |
| Overlay did not manage focus | Missing focus handling | Focus moves to Say it and is restored on close |
| Saving a word opened the message overlay | Save path called `announce` | Save is silent |
| Lesson generation rejected by schema | Activities max was 3, model returned 4 | Raised to 4, max tokens 3600 |
| AI suggestions returned 2 or 4 sentences | Prompt not strict | Prompt requires exactly 3 complete sentences |
| RESPOND answers in third person | Prompt ambiguity | Prompt requires first-person answers |
| Duplicate Next buttons on activities | Two render paths | Removed one |
| Buttons wrapped text at small widths | No `nowrap` | `.btn` nowrap; min heights 56/64 px |
| Sticky header overlapped content | Offset | `top-[60px]` |
| Lesson error left a blank page | Error state not reset | Returns to the topic picker |
| Repair panel showed English labels in Malayalam | Prop not passed | `lang` prop added |
| Hindi question mark doubled | Danda plus "?" | Normalised |

## What was not tested

- **Camera capture** in a real browser with a physical camera. The sandbox has no camera; the file-upload path uses the same recognition pipeline, but permission handling and the live preview were only inspected in code.
- **Microphone capture in the browser.** Speech recognition was tested by posting a recording to the API; the `MediaRecorder` path was not exercised end to end in the browser because the sandbox has no microphone.
- **PDF and pasted-text lessons end to end.** They share the lesson schema and validation with the verified topic path, but were not run through the UI.
- **Screen readers** (VoiceOver, TalkBack, NVDA, JAWS).
- **Real switch hardware** (a Bluetooth switch mapped to Space). Scanning was tested with keyboard and tap.
- **Installation on iOS and Android home screens.**
- **Offline behaviour with the network actually cut** in a production build. The service worker is only registered in production, and the offline path was reviewed in code.
- **Load, concurrency and long sessions.**

These gaps are the basis for the limitations in the README and for the roadmap.
