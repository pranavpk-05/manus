import { z } from "zod";
import { ICON_KEYS } from "../../shared/icons";

/**
 * Manus Structured Output uses a strict JSON Schema subset: every object needs
 * `additionalProperties: false` and every property listed in `required`.
 * These schemas are written by hand to satisfy that subset, then the returned
 * value is validated again with zod before it reaches the browser.
 */

const string = (description: string) => ({ type: "string", description });
const bool = (description: string) => ({ type: "boolean", description });
const icon = { type: "string", description: "One pictogram key from the closed list in the prompt" };

const optionSchema = {
  type: "object",
  properties: { label: string("Short answer text"), correct: bool("True for the one right answer"), icon },
  required: ["label", "correct", "icon"],
  additionalProperties: false,
};

const vocabularySchema = {
  type: "object",
  properties: { en: string("English word"), ml: string("Malayalam word"), hi: string("Hindi word"), icon },
  required: ["en", "ml", "hi", "icon"],
  additionalProperties: false,
};

export const LESSON_JSON_SCHEMA = {
  type: "object",
  properties: {
    title: string("Lesson title"),
    objective: string("One sentence describing what the person will be able to do"),
    focus_concepts: {
      type: "array",
      items: {
        type: "object",
        properties: {
          key: string("Concept key copied from the input"),
          label: string("Concept label"),
          reason: string("Why this concept needs practice, based on the provided counts only"),
        },
        required: ["key", "label", "reason"],
        additionalProperties: false,
      },
    },
    sections: {
      type: "array",
      items: {
        type: "object",
        properties: { title: string("Section title"), body: string("Short explanation, at most 60 words"), icon },
        required: ["title", "body", "icon"],
        additionalProperties: false,
      },
    },
    example: string("One worked example sentence"),
    activities: {
      type: "array",
      items: {
        type: "object",
        properties: {
          question: string("Comprehension question"),
          options: { type: "array", items: optionSchema },
          explanation: string("Feedback shown after answering"),
        },
        required: ["question", "options", "explanation"],
        additionalProperties: false,
      },
    },
    review_activities: {
      type: "array",
      items: {
        type: "object",
        properties: {
          question: string("Short spaced-review question"),
          options: { type: "array", items: optionSchema },
          explanation: string("Feedback shown after answering"),
        },
        required: ["question", "options", "explanation"],
        additionalProperties: false,
      },
    },
    vocabulary: { type: "array", items: vocabularySchema },
  },
  required: ["title", "objective", "focus_concepts", "sections", "example", "activities", "review_activities", "vocabulary"],
  additionalProperties: false,
};

const iconZ = z.string().max(40).default("idea");
const optionZ = z.object({ label: z.string().min(1).max(80), correct: z.boolean(), icon: iconZ });
const activityZ = z.object({
  question: z.string().min(1).max(200),
  options: z.array(optionZ).min(2).max(4),
  explanation: z.string().max(240).default(""),
});

export const LessonAgentSchema = z.object({
  title: z.string().min(1).max(90),
  objective: z.string().min(1).max(200),
  focus_concepts: z
    .array(z.object({ key: z.string().max(120), label: z.string().max(80), reason: z.string().max(200) }))
    .max(6),
  sections: z.array(z.object({ title: z.string().max(60), body: z.string().min(1).max(360), icon: iconZ })).min(1).max(5),
  example: z.string().max(280),
  activities: z.array(activityZ).min(1).max(4),
  review_activities: z.array(activityZ).max(4),
  vocabulary: z.array(z.object({ en: z.string().min(1).max(60), ml: z.string().max(80), hi: z.string().max(80), icon: iconZ })).max(8),
});
export type LessonAgentResult = z.infer<typeof LessonAgentSchema>;

/* ------------------------------- Situation packs ------------------------------- */

const packPhraseSchema = {
  type: "object",
  properties: {
    label_en: string("Short English tile label"),
    label_ml: string("Malayalam tile label"),
    label_hi: string("Hindi tile label"),
    icon,
    phrase_en: string("Complete English message spoken when chosen"),
    phrase_ml: string("Complete Malayalam message"),
    phrase_hi: string("Complete Hindi message"),
  },
  required: ["label_en", "label_ml", "label_hi", "icon", "phrase_en", "phrase_ml", "phrase_hi"],
  additionalProperties: false,
};

export const PACK_JSON_SCHEMA = {
  type: "object",
  properties: {
    title: string("Pack title, e.g. Hospital visit"),
    summary: string("One sentence describing when to use this pack"),
    groups: {
      type: "array",
      items: {
        type: "object",
        properties: {
          name: string("Group name, e.g. Pain"),
          phrases: { type: "array", items: packPhraseSchema },
        },
        required: ["name", "phrases"],
        additionalProperties: false,
      },
    },
    likely_questions: {
      type: "array",
      items: {
        type: "object",
        properties: {
          question_en: string("A question the partner is likely to ask, in English"),
          question_ml: string("The same question in Malayalam"),
          question_hi: string("The same question in Hindi"),
          answer_hint: string("How the person can answer with this pack"),
        },
        required: ["question_en", "question_ml", "question_hi", "answer_hint"],
        additionalProperties: false,
      },
    },
    practice: {
      type: "array",
      items: {
        type: "object",
        properties: {
          prompt_en: string("A practice prompt in English"),
          prompt_ml: string("The same prompt in Malayalam"),
          prompt_hi: string("The same prompt in Hindi"),
        },
        required: ["prompt_en", "prompt_ml", "prompt_hi"],
        additionalProperties: false,
      },
    },
  },
  required: ["title", "summary", "groups", "likely_questions", "practice"],
  additionalProperties: false,
};

const packPhraseZ = z.object({
  label_en: z.string().min(1).max(40),
  label_ml: z.string().max(60),
  label_hi: z.string().max(60),
  icon: iconZ,
  phrase_en: z.string().min(1).max(160),
  phrase_ml: z.string().max(200),
  phrase_hi: z.string().max(200),
});

export const PackAgentSchema = z.object({
  title: z.string().min(1).max(60),
  summary: z.string().max(200),
  groups: z
    .array(z.object({ name: z.string().min(1).max(40), phrases: z.array(packPhraseZ).min(1).max(8) }))
    .min(1)
    .max(6),
  likely_questions: z
    .array(
      z.object({
        question_en: z.string().min(1).max(160),
        question_ml: z.string().max(200),
        question_hi: z.string().max(200),
        answer_hint: z.string().max(160),
      })
    )
    .max(8),
  practice: z
    .array(z.object({ prompt_en: z.string().min(1).max(160), prompt_ml: z.string().max(200), prompt_hi: z.string().max(200) }))
    .max(6),
});
export type PackAgentResult = z.infer<typeof PackAgentSchema>;

/* ----------------------------- Communication optimizer ----------------------------- */

export const SHORTCUTS_JSON_SCHEMA = {
  type: "object",
  properties: {
    summary: string("One sentence describing the pattern found"),
    shortcuts: {
      type: "array",
      items: {
        type: "object",
        properties: {
          label_en: string("Short English tile label"),
          label_ml: string("Malayalam tile label"),
          label_hi: string("Hindi tile label"),
          icon,
          phrase_en: string("Complete English phrase"),
          phrase_ml: string("Complete Malayalam phrase"),
          phrase_hi: string("Complete Hindi phrase"),
          replaces: { type: "array", items: { type: "string", description: "An English tile label this shortcut replaces" } },
          reason: string("Why this shortcut saves selections, based on the provided counts"),
        },
        required: ["label_en", "label_ml", "label_hi", "icon", "phrase_en", "phrase_ml", "phrase_hi", "replaces", "reason"],
        additionalProperties: false,
      },
    },
  },
  required: ["summary", "shortcuts"],
  additionalProperties: false,
};

export const ShortcutsAgentSchema = z.object({
  summary: z.string().max(240),
  shortcuts: z
    .array(
      z.object({
        label_en: z.string().min(1).max(40),
        label_ml: z.string().max(60),
        label_hi: z.string().max(60),
        icon: iconZ,
        phrase_en: z.string().min(1).max(160),
        phrase_ml: z.string().max(200),
        phrase_hi: z.string().max(200),
        replaces: z.array(z.string().max(40)).max(8),
        reason: z.string().max(200),
      })
    )
    .max(8),
});
export type ShortcutsAgentResult = z.infer<typeof ShortcutsAgentSchema>;

const ICON_SET = new Set<string>(ICON_KEYS);

/** Unknown pictograms fall back to a neutral symbol instead of a blank tile. */
export function normalizeIcon(value: string | undefined): string {
  return value && ICON_SET.has(value) ? value : "idea";
}

export function normalizeLesson(result: LessonAgentResult): LessonAgentResult {
  return {
    ...result,
    sections: result.sections.map(s => ({ ...s, icon: normalizeIcon(s.icon) })),
    activities: result.activities.map(a => ({ ...a, options: a.options.map(o => ({ ...o, icon: normalizeIcon(o.icon) })) })),
    review_activities: result.review_activities.map(a => ({
      ...a,
      options: a.options.map(o => ({ ...o, icon: normalizeIcon(o.icon) })),
    })),
    vocabulary: result.vocabulary.map(v => ({ ...v, icon: normalizeIcon(v.icon) })),
  };
}

export function normalizePack(result: PackAgentResult): PackAgentResult {
  return {
    ...result,
    groups: result.groups.map(g => ({ ...g, phrases: g.phrases.map(p => ({ ...p, icon: normalizeIcon(p.icon) })) })),
  };
}

export function normalizeShortcuts(result: ShortcutsAgentResult): ShortcutsAgentResult {
  return { ...result, shortcuts: result.shortcuts.map(s => ({ ...s, icon: normalizeIcon(s.icon) })) };
}
