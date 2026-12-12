import { z } from "zod";
import { ICON_KEY_PROMPT } from "../../shared/icons";
import { completeJson } from "./llmJson";

/** Languages EXPRESS speaks. */
export const LANGS = ["en", "ml", "hi"] as const;
export type Lang = (typeof LANGS)[number];

const LANG_NAME: Record<Lang, string> = { en: "English", ml: "Malayalam", hi: "Hindi" };

export const MessageOptionSchema = z.object({
  text_en: z.string().min(1).max(160),
  text_ml: z.string().min(1).max(240),
  text_hi: z.string().min(1).max(240),
  icon: z.string().max(40).default("idea"),
});
export type MessageOption = z.infer<typeof MessageOptionSchema>;

const OptionsEnvelope = z.object({ options: z.array(MessageOptionSchema).min(1).max(6) });

const optionJson = {
  type: "object",
  properties: { text_en: { type: "string" }, text_ml: { type: "string" }, text_hi: { type: "string" }, icon: { type: "string" } },
  required: ["text_en", "text_ml", "text_hi", "icon"],
  additionalProperties: false,
} as const;

const RecognizeSchema = z.object({
  description: z.string().max(400),
  objects: z
    .array(
      z.object({
        label_en: z.string().min(1).max(60),
        label_ml: z.string().min(1).max(80),
        label_hi: z.string().min(1).max(80),
        icon: z.string().max(40),
        category: z.enum(["object", "food", "person", "place", "activity", "body", "clothing", "learning"]),
        options: z.array(MessageOptionSchema).min(2).max(4),
      })
    )
    .min(1)
    .max(4),
  options: z.array(MessageOptionSchema).min(2).max(5),
});
export type RecognizeResult = z.infer<typeof RecognizeSchema>;

const SceneSchema = z.object({
  description: z.string().max(300),
  hotspots: z
    .array(
      z.object({
        label_en: z.string().min(1).max(60),
        label_ml: z.string().min(1).max(80),
        label_hi: z.string().min(1).max(80),
        icon: z.string().max(40),
        category: z.enum(["object", "food", "person", "place", "activity", "body", "clothing", "learning"]),
        box: z.tuple([z.number().min(0).max(1), z.number().min(0).max(1), z.number().min(0.01).max(1), z.number().min(0.01).max(1)]),
        options: z.array(MessageOptionSchema).min(2).max(3),
      })
    )
    .min(1)
    .max(8),
});
export type SceneResult = z.infer<typeof SceneSchema>;

const ExplainSchema = z.object({ text: z.string().min(1).max(700) });

const RespondSchema = z.object({
  question_type: z.enum(["choice", "yes_no", "open", "instruction", "statement"]),
  simplified_en: z.string().max(200),
  simplified_ml: z.string().max(300),
  simplified_hi: z.string().max(300),
  options: z.array(MessageOptionSchema).min(2).max(6),
});
export type RespondResult = z.infer<typeof RespondSchema>;

const RepairSchema = z.object({
  options: z.array(MessageOptionSchema).min(2).max(4),
});
export type RepairResult = z.infer<typeof RepairSchema>;

const SimplifySchema = z.object({
  summary: z.string().min(1).max(240),
  steps: z
    .array(
      z.object({
        text_en: z.string().min(1).max(160),
        text_ml: z.string().min(1).max(240),
        text_hi: z.string().min(1).max(240),
        icon: z.string().max(40).default("idea"),
        important: z.boolean().default(false),
      })
    )
    .min(1)
    .max(7),
  preserved: z.array(z.string().max(120)).max(6).default([]),
});
export type SimplifyResult = z.infer<typeof SimplifySchema>;

const LessonSchema = z.object({
  title: z.string().min(1).max(90),
  objective: z.string().min(1).max(200),
  sections: z
    .array(
      z.object({
        title: z.string().max(60),
        body: z.string().min(1).max(360),
        icon: z.string().max(40).default("idea"),
      })
    )
    .min(1)
    .max(6),
  example: z.string().max(280),
  activities: z
    .array(
      z.object({
        question: z.string().min(1).max(200),
        options: z
          .array(z.object({ label: z.string().min(1).max(60), correct: z.boolean(), icon: z.string().max(40).default("idea") }))
          .min(2)
          .max(4),
        explanation: z.string().max(240),
      })
    )
    .min(1)
    .max(4),
  vocabulary: z
    .array(z.object({ en: z.string().min(1).max(60), ml: z.string().min(1).max(80), hi: z.string().min(1).max(80), icon: z.string().max(40).default("idea") }))
    .max(8),
});
export type LessonResult = z.infer<typeof LessonSchema>;

const TranslateSchema = z.object({
  label_ml: z.string().min(1).max(80),
  label_hi: z.string().min(1).max(80),
  icon: z.string().max(40),
  category: z.enum(["object", "food", "person", "place", "activity", "body", "clothing", "learning"]),
  actions: z.array(z.string().max(40)).max(4),
});
export type TranslateResult = z.infer<typeof TranslateSchema>;


/** Validate a model response and log why it was rejected, so failures are diagnosable. */
function parseOrNull<T>(schema: z.ZodType<T>, raw: unknown, tag: string): T | null {
  const parsed = schema.safeParse(raw);
  if (parsed.success) return parsed.data;
  console.warn(`[ai] ${tag} response rejected:`, JSON.stringify(parsed.error.issues.slice(0, 3)));
  return null;
}

const BASE_RULES = `You power EXPRESS, an assistive communication app for people with speech and language difficulties (aphasia, cerebral palsy, autism with complex communication needs, and similar conditions).
Rules that always apply:
- The person you help may be an adult. Never use childish language, never talk down, never mention disability or diagnosis.
- Use short, clear, natural everyday language. One idea per sentence.
- Never invent facts, symptoms, locations, quantities, names or intentions that were not stated or clearly visible.
- Every option you write is a POSSIBILITY the person will review and confirm, never a decision made for them.
- Preserve negation exactly. If the input is negative, the output must stay negative.
- Malayalam and Hindi must be natural, respectful spoken forms (use നിങ്ങൾ/ഞാൻ naturally, avoid overly literary words), not word-by-word translations.
- Icons must come only from this list: ${ICON_KEY_PROMPT}.`;

function langLine(lang: Lang) {
  return `The user's interface language is ${LANG_NAME[lang]}. Write option labels in all three languages (en, ml, hi) so they can be read aloud in any of them.`;
}

export async function recognizeImage(imageDataUrl: string, lang: Lang, context?: string): Promise<RecognizeResult | null> {
  const raw = await completeJson({
    kind: "vision",
    system: `${BASE_RULES}
You look at a photo taken by a person who could not find the right words or picture. Identify the 1-4 most relevant visible objects (prefer the object the camera is centred on and objects a person might be asking about). For EACH object, write 2-4 short messages that make sense about THAT object specifically — asking for it, asking about it, wanting to learn about it, declining it — as possibilities, not conclusions. Never reuse the same messages across different objects. Also return 2-5 overall messages about the scene as a fallback. ${langLine(lang)}${context ? `\nContext the user provided: ${context}` : ""}
Return JSON only.`,
    content: [
      { type: "text", text: "Describe and interpret this photo for an assistive communication app." },
      { type: "image_url", image_url: { url: imageDataUrl, detail: "low" } },
    ],
    schemaName: "recognize",
    schema: {
      type: "object",
      properties: {
        description: { type: "string" },
        objects: {
          type: "array",
          items: {
            type: "object",
            properties: {
              label_en: { type: "string" },
              label_ml: { type: "string" },
              label_hi: { type: "string" },
              icon: { type: "string" },
              category: { type: "string", enum: ["object", "food", "person", "place", "activity", "body", "clothing", "learning"] },
              options: { type: "array", items: optionJson },
            },
            required: ["label_en", "label_ml", "label_hi", "icon", "category", "options"],
            additionalProperties: false,
          },
        },
        options: {
          type: "array",
          items: optionJson,
        },
      },
      required: ["description", "objects", "options"],
      additionalProperties: false,
    },
    maxTokens: 3500,
  });
  return parseOrNull(RecognizeSchema, raw, "RecognizeSchema");
}

export async function respondTo(transcript: string, lang: Lang, knownWords: string[], history?: string): Promise<RespondResult | null> {
  const raw = await completeJson({
    system: `${BASE_RULES}
A communication partner just spoke to the user. Turn the partner's words into accessible choices.
- First simplify the message without changing its meaning (keep names, numbers, dates, negation and conditions). Keep it addressed to the user in the second person ("you"), exactly as someone would say it to them — never rewrite it in the first person.
- Detect the communication type: a choice question, a yes/no question, an open question, an instruction, or a statement.
- Then write 2-6 short answers the user could give. For a choice question, include each offered choice as its own option plus a refusal or "something else" style option. For a yes/no question include yes, no, and 1-2 useful repairs (e.g. "explain more slowly", "show me a picture"). For an open question, offer relevant everyday answers using the user's known words where natural.
- Answers must be first person, short, and speakable aloud.
${langLine(lang)}
${knownWords.length ? `The user's familiar words: ${knownWords.slice(0, 40).join(", ")}.` : ""}
${history ? `This is a continuing conversation. Earlier turns (oldest first):\n${history.slice(0, 1600)}\nKeep the answers consistent with what was already said, and do not repeat a question that was already answered.` : ""}
Return JSON only.`,
    content: `The partner said: "${transcript.slice(0, 1200)}"`,
    schemaName: "respond",
    schema: {
      type: "object",
      properties: {
        question_type: { type: "string", enum: ["choice", "yes_no", "open", "instruction", "statement"] },
        simplified_en: { type: "string" },
        simplified_ml: { type: "string" },
        simplified_hi: { type: "string" },
        options: {
          type: "array",
          items: {
            type: "object",
            properties: { text_en: { type: "string" }, text_ml: { type: "string" }, text_hi: { type: "string" }, icon: { type: "string" } },
            required: ["text_en", "text_ml", "text_hi", "icon"],
            additionalProperties: false,
          },
        },
      },
      required: ["question_type", "simplified_en", "simplified_ml", "simplified_hi", "options"],
      additionalProperties: false,
    },
    maxTokens: 1400,
  });
  return parseOrNull(RespondSchema, raw, "RespondSchema");
}

export async function suggestRepair(sentMessage: string, partnerReply: string, lang: Lang): Promise<RepairResult | null> {
  const raw = await completeJson({
    system: `${BASE_RULES}
The user said something, and the partner's reply suggests a possible misunderstanding. Propose 2-4 clarification options the user might want to say. Treat the misunderstanding as a possibility only: one option should usually confirm the partner's interpretation, the others should clarify what the user actually meant. Keep them short and first person. ${langLine(lang)}
Return JSON only.`,
    content: `User said: "${sentMessage.slice(0, 400)}"\nPartner replied: "${partnerReply.slice(0, 600)}"`,
    schemaName: "repair",
    schema: {
      type: "object",
      properties: {
        options: {
          type: "array",
          items: {
            type: "object",
            properties: { text_en: { type: "string" }, text_ml: { type: "string" }, text_hi: { type: "string" }, icon: { type: "string" } },
            required: ["text_en", "text_ml", "text_hi", "icon"],
            additionalProperties: false,
          },
        },
      },
      required: ["options"],
      additionalProperties: false,
    },
    maxTokens: 900,
  });
  return parseOrNull(RepairSchema, raw, "RepairSchema");
}

export async function simplifyMessage(text: string, lang: Lang): Promise<SimplifyResult | null> {
  const raw = await completeJson({
    system: `${BASE_RULES}
You help a person understand a longer instruction or message. Rewrite it as:
- one short summary sentence in the second person ("you"), and
- an ordered list of concrete steps (1-7). Each step is one short action, written in all three languages, with a familiar icon.
- a "preserved" list naming the conditions you kept: negations, quantities, times, warnings and dependencies (for example "not before 8 pm" or "only if the nurse agrees"). Only list what is actually present in the message.
Do not drop, soften or invent any condition, warning, number, name or time. Do not add steps the message does not imply. If the message is a question or a statement rather than instructions, one step may restate it and ask the person what they want to do. ${langLine(lang)}
Return JSON only.`,
    content: `The message to make accessible: "${text.slice(0, 1200)}"`,
    schemaName: "simplify",
    schema: {
      type: "object",
      properties: {
        summary: { type: "string" },
        steps: {
          type: "array",
          items: {
            type: "object",
            properties: {
              text_en: { type: "string" },
              text_ml: { type: "string" },
              text_hi: { type: "string" },
              icon: { type: "string" },
              important: { type: "boolean" },
            },
            required: ["text_en", "text_ml", "text_hi", "icon", "important"],
            additionalProperties: false,
          },
        },
        preserved: { type: "array", items: { type: "string" } },
      },
      required: ["summary", "steps", "preserved"],
      additionalProperties: false,
    },
    maxTokens: 1400,
  });
  return parseOrNull(SimplifySchema, raw, "SimplifySchema");
}

export async function suggestMessages(selected: string[], lang: Lang, context?: string): Promise<MessageOption[] | null> {
  const raw = await completeJson({
    system: `${BASE_RULES}
The user picked these words or pictures in order: ${selected.join(", ") || "(none)"}.
Write exactly 3 short natural sentences that faithfully express what those picks mean together, keeping their order, negation and question form. Each must be a complete sentence the person can say aloud — never a bare fragment, and never the same sentence reworded twice. Use the simplest wording first, then one slightly fuller version and one alternative phrasing (for example a polite request) without changing the meaning. Do not add new facts, places, people or quantities. If the picks form a question, keep it a question. ${langLine(lang)}${context ? `\nContext: ${context}` : ""}
Return JSON only.`,
    content: "Write the candidate messages.",
    schemaName: "suggest",
    schema: {
      type: "object",
      properties: {
        options: {
          type: "array",
          items: {
            type: "object",
            properties: { text_en: { type: "string" }, text_ml: { type: "string" }, text_hi: { type: "string" }, icon: { type: "string" } },
            required: ["text_en", "text_ml", "text_hi", "icon"],
            additionalProperties: false,
          },
        },
      },
      required: ["options"],
      additionalProperties: false,
    },
    maxTokens: 1000,
  });
  const parsed = OptionsEnvelope.safeParse(raw);
  return parsed.success ? parsed.data.options : null;
}

function lessonSchema() {
  return {
    type: "object",
    properties: {
      title: { type: "string" },
      objective: { type: "string" },
      sections: {
        type: "array",
        items: {
          type: "object",
          properties: { title: { type: "string" }, body: { type: "string" }, icon: { type: "string" } },
          required: ["title", "body", "icon"],
          additionalProperties: false,
        },
      },
      example: { type: "string" },
      activities: {
        type: "array",
        items: {
          type: "object",
          properties: {
            question: { type: "string" },
            options: {
              type: "array",
              items: {
                type: "object",
                properties: { label: { type: "string" }, correct: { type: "boolean" }, icon: { type: "string" } },
                required: ["label", "correct", "icon"],
                additionalProperties: false,
              },
            },
            explanation: { type: "string" },
          },
          required: ["question", "options", "explanation"],
          additionalProperties: false,
        },
      },
      vocabulary: {
        type: "array",
        items: {
          type: "object",
          properties: { en: { type: "string" }, ml: { type: "string" }, hi: { type: "string" }, icon: { type: "string" } },
          required: ["en", "ml", "hi", "icon"],
          additionalProperties: false,
        },
      },
    },
    required: ["title", "objective", "sections", "example", "activities", "vocabulary"],
    additionalProperties: false,
  };
}

const LESSON_RULES = `Design an accessible learning activity for an adult learner who understands pictures and simple spoken language.
- Write everything in ${"LANG"} (see below).
- Keep each section to 1-2 short sentences. Concrete, familiar, respectful.
- Each activity offers 2-3 picture-supported answer choices with exactly one correct answer; the question must be answerable from the explanation above it. Provide gentle feedback text that never says "wrong".
- Use 3 to 5 short sections, 2 or 3 activities, and 4 to 6 vocabulary words. Do not pad the lesson.
- Vocabulary lists the key words with English, Malayalam and Hindi labels.
- Never use childish or patronising tone.`;

export async function lessonFromObject(objectEn: string, lang: Lang): Promise<LessonResult | null> {
  const raw = await completeJson({
    system: `${LESSON_RULES.replace("LANG", LANG_NAME[lang])}
${BASE_RULES.split("Rules that always apply:")[1] ?? ""}
The learner photographed a real object: "${objectEn}". Teach what it is, what it is for, and one related action, using the object itself as the visual anchor. Return JSON only.`,
    content: "Write the lesson.",
    schemaName: "lesson",
    schema: lessonSchema(),
    maxTokens: 2800,
    timeoutMs: 22_000,
  });
  return parseOrNull(LessonSchema, raw, "LessonSchema");
}

export async function lessonFromText(sourceText: string, lang: Lang, sourceTitle?: string): Promise<LessonResult | null> {
  const raw = await completeJson({
    system: `${LESSON_RULES.replace("LANG", LANG_NAME[lang])}
${BASE_RULES.split("Rules that always apply:")[1] ?? ""}
You are given text taken from a real document, textbook page or notes. Build a lesson strictly from this content:
- Preserve every fact, number, name and condition that appears in the source. Do not add facts that are not in the source.
- Split the content into 1-6 small concept sections in a sensible learning order.
- The example must be drawn from the source when the source has one, otherwise a clearly simple everyday illustration of the same idea that introduces no new factual claims about the topic.
- Each activity checks understanding of the source content.
Return JSON only.`,
    content: `${sourceTitle ? `Document: ${sourceTitle}\n` : ""}Source text:\n"""\n${sourceText.slice(0, 9000)}\n"""`,
    schemaName: "lesson",
    schema: lessonSchema(),
    maxTokens: 3000,
    timeoutMs: 22_000,
  });
  return parseOrNull(LessonSchema, raw, "LessonSchema");
}

export async function translateConcept(labelEn: string, lang: Lang): Promise<TranslateResult | null> {
  const raw = await completeJson({
    system: `${BASE_RULES}
A person photographed an object they call "${labelEn}". Give its Malayalam and Hindi labels, the best icon from the list, a category, and up to 3 short everyday English actions associated with it (e.g. "drink", "wash"). Return JSON only.`,
    content: `Object: ${labelEn}`,
    schemaName: "concept",
    schema: {
      type: "object",
      properties: {
        label_ml: { type: "string" },
        label_hi: { type: "string" },
        icon: { type: "string" },
        category: { type: "string", enum: ["object", "food", "person", "place", "activity", "body", "clothing", "learning"] },
        actions: { type: "array", items: { type: "string" } },
      },
      required: ["label_ml", "label_hi", "icon", "category", "actions"],
      additionalProperties: false,
    },
    maxTokens: 500,
  });
  return parseOrNull(TranslateSchema, raw, "TranslateSchema");
}

export async function lessonFromImagePage(imageDataUrl: string, lang: Lang): Promise<LessonResult | null> {
  const raw = await completeJson({
    kind: "vision",
    system: `${LESSON_RULES.replace("LANG", LANG_NAME[lang])}
${BASE_RULES.split("Rules that always apply:")[1] ?? ""}
The image is a photo or scan of real educational material (a textbook page, notes, a worksheet or a diagram). First read the actual text and content in the image. Then build a lesson strictly from what the image contains:
- Preserve every fact, number, name and condition that appears. Do not add facts that are not in the image.
- If the image contains no readable educational content, return a title of "Not readable" and one section explaining that.
Return JSON only.`,
    content: [
      { type: "text", text: "Read this page and turn its content into an accessible lesson." },
      { type: "image_url", image_url: { url: imageDataUrl, detail: "high" } },
    ],
    schemaName: "lesson",
    schema: lessonSchema(),
    maxTokens: 3200,
    timeoutMs: 30_000,
  });
  return parseOrNull(LessonSchema, raw, "LessonSchema");
}

const TOPIC_LESSON_TTL_MS = 6 * 60 * 60 * 1000;
const topicLessonCache = new Map<string, { at: number; lesson: LessonResult }>();

export async function lessonFromTopic(topic: string, lang: Lang): Promise<LessonResult | null> {
  const cacheKey = `${lang}:${topic}`;
  const cached = topicLessonCache.get(cacheKey);
  if (cached && Date.now() - cached.at < TOPIC_LESSON_TTL_MS) return cached.lesson;
  if (cached) topicLessonCache.delete(cacheKey);

  const raw = await completeJson({
    system: `${LESSON_RULES.replace("LANG", LANG_NAME[lang])}
${BASE_RULES.split("Rules that always apply:")[1] ?? ""}
The learner chose an everyday topic: "${topic}". Teach it with only widely accepted, everyday facts. Keep it concrete and visual. Return JSON only.`,
    content: "Write the lesson.",
    schemaName: "lesson",
    schema: lessonSchema(),
    maxTokens: 2400,
    timeoutMs: 20_000,
  });
  const lesson = parseOrNull(LessonSchema, raw, "LessonSchema");
  if (lesson) {
    topicLessonCache.set(cacheKey, { at: Date.now(), lesson });
    // Everyday topics are generic; keep this small and predictable.
    while (topicLessonCache.size > 32) {
      const oldest = topicLessonCache.keys().next().value;
      if (oldest === undefined) break;
      topicLessonCache.delete(oldest);
    }
  }
  return lesson;
}

export async function sceneFromImage(imageDataUrl: string, lang: Lang): Promise<SceneResult | null> {
  const raw = await completeJson({
    kind: "vision",
    system: `${BASE_RULES}
You turn a photo of a familiar place (a room, a kitchen shelf, a bedside table, a bag) into a communication board for a person who uses pictures to speak.
- Identify 3-8 clearly visible, useful objects. Skip people's faces, text on screens, and anything ambiguous.
- For each object give a normalised bounding box [x, y, width, height] with all values between 0 and 1, measured from the top-left of the image. The box should cover the object with a small margin, and boxes must not overlap by more than 20%.
- For each object write 2-3 short first-person messages that make sense for it in this place (for example asking for it, asking where it is, saying it is empty, asking for help with it).
- If the photo is too dark or unclear, return the one object you are most confident about rather than inventing others.
${langLine(lang)}
Return JSON only.`,
    content: [
      { type: "text", text: "Find the useful objects in this place and their positions." },
      { type: "image_url", image_url: { url: imageDataUrl, detail: "high" } },
    ],
    schemaName: "scene",
    schema: {
      type: "object",
      properties: {
        description: { type: "string" },
        hotspots: {
          type: "array",
          items: {
            type: "object",
            properties: {
              label_en: { type: "string" },
              label_ml: { type: "string" },
              label_hi: { type: "string" },
              icon: { type: "string" },
              category: { type: "string", enum: ["object", "food", "person", "place", "activity", "body", "clothing", "learning"] },
              box: { type: "array", items: { type: "number" }, minItems: 4, maxItems: 4 },
              options: { type: "array", items: optionJson },
            },
            required: ["label_en", "label_ml", "label_hi", "icon", "category", "box", "options"],
            additionalProperties: false,
          },
        },
      },
      required: ["description", "hotspots"],
      additionalProperties: false,
    },
    maxTokens: 4000,
  });
  return parseOrNull(SceneSchema, raw, "SceneSchema");
}

export async function explainConcept(term: string, lang: Lang, style: "visual" | "audio", previous?: string): Promise<{ text: string } | null> {
  const raw = await completeJson({
    system: `${BASE_RULES}
The learner did not understand "${term}" the first time. Write ONE different explanation, at most 3 short sentences, that does not repeat this earlier wording: "${(previous ?? "").slice(0, 400) || "(none)"}".
${
  style === "visual"
    ? "Use a concrete picture in words: what it looks like, its shape or colour, where you see it in daily life, and a simple comparison to something familiar."
    : "Explain it as if speaking slowly to a friend: what it is, what it is used for, and one everyday example."
}
Do not introduce facts you are unsure of. Never mention disability or testing. Write in ${LANG_NAME[lang]}. Return JSON only.`,
    content: `Explain: ${term}`,
    schemaName: "explain",
    schema: {
      type: "object",
      properties: { text: { type: "string" } },
      required: ["text"],
      additionalProperties: false,
    },
    maxTokens: 500,
  });
  return parseOrNull(ExplainSchema, raw, "ExplainSchema");
}
