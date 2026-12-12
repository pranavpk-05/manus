import { describe, expect, it } from "vitest";
import {
  LessonAgentSchema,
  PackAgentSchema,
  ShortcutsAgentSchema,
  normalizeLesson,
  normalizePack,
  normalizeShortcuts,
} from "./schemas";
import { lessonPrompt, packPrompt, shortcutsPrompt } from "./prompts";

const lesson = {
  title: "Everyday words",
  objective: "Recognise three useful words",
  focus_concepts: [{ key: "vocab:plate", label: "plate", reason: "Saved but not yet practised" }],
  sections: [{ title: "Plate", body: "A plate holds food.", icon: "plate" }],
  example: "I want a plate.",
  activities: [
    {
      question: "Which one holds food?",
      options: [
        { label: "Plate", correct: true, icon: "plate" },
        { label: "Cup", correct: false, icon: "cup" },
      ],
      explanation: "A plate holds food.",
    },
  ],
  review_activities: [],
  vocabulary: [{ en: "plate", ml: "പ്ലേറ്റ്", hi: "प्लेट", icon: "plate" }],
};

describe("agent structured-output validation", () => {
  it("accepts a lesson that matches the schema", () => {
    expect(LessonAgentSchema.safeParse(lesson).success).toBe(true);
  });

  it("rejects a lesson without an objective", () => {
    const { objective, ...rest } = lesson;
    expect(LessonAgentSchema.safeParse(rest).success).toBe(false);
  });

  it("replaces unknown pictograms with a neutral symbol", () => {
    const parsed = LessonAgentSchema.parse({ ...lesson, sections: [{ title: "x", body: "y", icon: "not-a-real-icon" }] });
    expect(normalizeLesson(parsed).sections[0].icon).toBe("idea");
  });

  it("validates a situation pack and normalises its icons", () => {
    const pack = {
      title: "Hospital visit",
      summary: "Words for a clinic appointment",
      groups: [
        {
          name: "Pain",
          phrases: [
            {
              label_en: "Pain here",
              label_ml: "ഇവിടെ വേദന",
              label_hi: "यहाँ दर्द",
              icon: "pain",
              phrase_en: "I have pain here.",
              phrase_ml: "ഇവിടെ വേദനയുണ്ട്.",
              phrase_hi: "यहाँ दर्द है.",
            },
          ],
        },
      ],
      likely_questions: [{ question_en: "Where is the pain?", question_ml: "", question_hi: "", answer_hint: "Point to the place" }],
      practice: [{ prompt_en: "Tell the nurse where it hurts", prompt_ml: "", prompt_hi: "" }],
    };
    const parsed = PackAgentSchema.parse({ ...pack, groups: [{ ...pack.groups[0], phrases: [{ ...pack.groups[0].phrases[0], icon: "?" }] }] });
    expect(normalizePack(parsed).groups[0].phrases[0].icon).toBe("idea");
  });

  it("rejects a shortcut without a reason", () => {
    const result = {
      summary: "Two words are often used together",
      shortcuts: [
        {
          label_en: "Want water",
          label_ml: "",
          label_hi: "",
          icon: "water",
          phrase_en: "I want some water.",
          phrase_ml: "",
          phrase_hi: "",
          replaces: ["I", "want", "water"],
        },
      ],
    };
    expect(ShortcutsAgentSchema.safeParse(result).success).toBe(false);
    expect(normalizeShortcuts(ShortcutsAgentSchema.parse({ ...result, shortcuts: [{ ...result.shortcuts[0], reason: "Used together 4 times" }] })).shortcuts[0].icon).toBe("water");
  });
});

describe("agent prompts keep data minimal", () => {
  it("sends counts, never photos or transcripts", () => {
    const prompt = lessonPrompt({
      lang: "ml",
      interfaceLang: "en",
      focus: [{ key: "vocab:plate", label: "plate", status: "saved", attempts: 0, correct: 0 }],
      savedVocabulary: ["plate"],
    });
    expect(prompt).toContain("plate");
    expect(prompt).toContain("practice attempts: 0");
    expect(prompt).not.toMatch(/photo|image data|transcript|recording/i);
  });

  it("names the situation and personal words for a pack", () => {
    const prompt = packPrompt({ situation: "hospital", lang: "en", personalWords: ["walker"] });
    expect(prompt).toContain("hospital or clinic");
    expect(prompt).toContain("walker");
  });

  it("passes only aggregated selection counts to the optimizer", () => {
    const prompt = shortcutsPrompt({
      lang: "en",
      frequent: [{ label: "water", count: 4 }],
      sequences: [{ labels: ["I", "want", "water"], count: 3 }],
    });
    expect(prompt).toContain("water: 4 times");
    expect(prompt).toContain("I → want → water (3 times)");
  });
});
