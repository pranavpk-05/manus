# Attribution

## Platform and runtime

- **Manus platform** — project scaffolding, AI proxy (vision, language, text-to-speech, speech-to-text), hosting tooling. The AI models are called through the platform proxy; their providers' terms apply to those calls.
- **Model families** used through the proxy: Gemini (vision and language), GPT (language fallback), Scribe (speech recognition, `scribe_v2`) and Whisper (`whisper-1` fallback), Gemini voices Kore, Callirrhoe and Aoede for recorded speech.

## Open-source libraries

| Library | Licence | Use |
|---|---|---|
| React 19, React DOM | MIT | UI |
| Vite | MIT | Build and dev server |
| Tailwind CSS 4 | MIT | Styling |
| wouter | ISC | Routing |
| tRPC 11, TanStack Query | MIT | Typed client–server calls |
| superjson | MIT | Serialisation for tRPC |
| Express 4 | MIT | HTTP server |
| Zod | MIT | Input and output validation |
| Drizzle ORM, MySQL driver | Apache-2.0 / MIT | Present in the starter template; no tables are used by EXPRESS yet |
| pdfjs-dist | Apache-2.0 | PDF text extraction in the browser |
| lucide-react | ISC | Icons, including the concept pictograms |
| Vitest | MIT | Tests |
| Radix UI primitives | MIT | Present from the starter template's component set |
| framer-motion | MIT | Present from the template; not used by EXPRESS screens |
| Playwright (Python) | Apache-2.0 | Used only to take documentation screenshots, not shipped |

The pictograms on the board are line icons from **Lucide**, chosen by name and rendered locally. No proprietary symbol set (such as ARASAAC, Mulberry or PCS) is bundled, because those sets carry their own licences. If EXPRESS is developed further, adopting an open symbol library such as **ARASAAC** (Creative Commons BY-NC-SA) would improve symbol transparency, with attribution and licence terms respected.

## Fonts

The interface uses the system font stack. Malayalam and Hindi render with the platform's own fonts (Noto Sans Malayalam and Noto Sans Devanagari on most Linux and Android systems), so no font files are bundled.

## Test assets

- `client/public/test/pug.jpg` — a pug photograph used for recognition testing; source a royalty-free image if this repository is published.
- `client/public/test/ml.wav` — a Malayalam recording used for transcription testing.

## Template

The project began from the Manus web starter (React + Express + tRPC + Drizzle). Unused template components remain in `client/src/components/` and are not referenced by EXPRESS screens.

## Honest note

EXPRESS was built by an AI agent working from a product specification, under human direction. The product decisions, prompts and code are its output; any errors are its own. No third-party code was copied without its licence, and no external product's assets are used.
