import { ICON_KEY_PROMPT } from "../../shared/icons";

/**
 * Prompts for background Manus agent tasks. They carry only the minimum the
 * agent needs: labels, counts and the chosen situation. No photos, raw
 * conversation transcripts, device identifiers or free-form notes are sent.
 */

const COMMON = `You are working inside EXPRESS, an assistive communication app for adults with speech and language difficulties (aphasia, cerebral palsy, autism with complex communication needs).
Rules:
- Use only the information in this message. Do not browse the web and do not invent personal facts.
- Never judge intelligence, effort or ability. Use only the counts provided; never mention speed of answering.
- Address the person as an adult. No childish wording, no diagnosis, no therapy claims.
- Write short sentences. Every explanation must be understandable on its own.
- Pictogram keys must come from this closed list: ${ICON_KEY_PROMPT}.
- Return the result only through the structured output schema supplied with this task. Do not ask questions.`;

export function lessonPrompt(input: {
  lang: string;
  interfaceLang: string;
  focus: { key: string; label: string; status: "saved" | "practised" | "demonstrated" | "due"; attempts: number; correct: number }[];
  savedVocabulary: string[];
}): string {
  const focusLines = input.focus
    .map(f => `- ${f.label} (key: ${f.key}) — ${f.status}; practice attempts: ${f.attempts}; correct answers: ${f.correct}`)
    .join("\n");
  return `${COMMON}

Task: build one short personalised learning lesson.

Language: write all learner-facing text in "${input.lang}" (the screen language is "${input.interfaceLang}"; the lesson text itself must stay in "${input.lang}"). The vocabulary array must contain English, Malayalam and Hindi words for the same concept.

Learning record (consented, summaries only):
${focusLines || "- No practice records yet; build a gentle first lesson about the saved words."}

Saved vocabulary (the person stored these words but has not yet shown understanding):
${input.savedVocabulary.length ? input.savedVocabulary.map(w => `- ${w}`).join("\n") : "- None"}

Distinguish clearly between words that were merely saved and words where understanding was demonstrated (attempts above zero with correct answers). Prefer words with attempts and wrong answers for the focus list, and say in the reason that it is based on the counts. Include 3-5 sections, 2-4 comprehension activities, 2-3 review activities for later spaced practice, and up to 6 vocabulary words.`;
}

const SITUATIONS: Record<string, string> = {
  hospital: "a hospital or clinic visit (waiting room, nurse, doctor, pain, tests, discharge)",
  shopping: "shopping in a shop or market (finding items, prices, paying, asking for help)",
  restaurant: "a restaurant or cafe (ordering, allergies, asking for the bill, leaving)",
  travel: "travel (bus, train, airport, asking directions, tickets, delays)",
  classroom: "a classroom or training session (asking for repetition, materials, breaks, leaving early)",
  social: "a social gathering (greetings, joining a conversation, leaving politely, asking for quiet)",
};

export function packPrompt(input: { situation: keyof typeof SITUATIONS; situationNote?: string; lang: string; personalWords: string[] }): string {
  return `${COMMON}

Task: design one communication board ("situation pack") for ${SITUATIONS[input.situation] ?? input.situation}.${input.situationNote ? ` The person adds: "${input.situationNote.slice(0, 160)}".` : ""}

Language: the screen language is "${input.lang}". Every tile needs English, Malayalam and Hindi labels and complete phrases in all three languages.

Personal words already on the board (reuse them where they fit, do not duplicate the core board):
${input.personalWords.length ? input.personalWords.map(w => `- ${w}`).join("\n") : "- None"}

Build 3-5 groups with 3-6 phrases each: essential needs first, then requests, then social repair ("please say that again", "I need more time"). Add 3-6 likely partner questions with an answer hint, and 2-4 short practice prompts for a conversation rehearsal. Keep every tile label under 30 characters.`;
}

export function shortcutsPrompt(input: {
  lang: string;
  sequences: { labels: string[]; count: number }[];
  frequent: { label: string; count: number }[];
}): string {
  return `${COMMON}

Task: propose reusable phrase shortcuts that reduce the number of selections on a picture communication board.

Language: the screen language is "${input.lang}". Each shortcut needs English, Malayalam and Hindi labels and complete phrases.

Most frequent single selections:
${input.frequent.map(f => `- ${f.label}: ${f.count} times`).join("\n") || "- None"}

Repeated selection sequences (labels in tap order, with how often the sequence occurred):
${input.sequences.map(s => `- ${s.labels.join(" → ")} (${s.count} times)`).join("\n") || "- None"}

Propose at most 6 shortcuts that each replace two or more selections. List the replaced English labels in "replaces". Only use words that appear above. Explain each shortcut from the counts, not from assumptions about the person. Never propose removing or rearranging existing tiles.`;
}
