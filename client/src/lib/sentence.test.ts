import { describe, expect, it } from "vitest";
import { CORE_CONCEPTS } from "./concepts";
import { buildSentence } from "./sentence";
import { ICON_KEYS } from "../../../shared/icons";

function tokens(ids: string[]) {
  return ids.map(id => {
    const concept = CORE_CONCEPTS.find(c => c.id === id);
    if (!concept) throw new Error(`missing concept: ${id}`);
    return concept;
  });
}

describe("buildSentence", () => {
  it("returns null for an empty board", () => {
    expect(buildSentence([])).toBeNull();
  });

  it("keeps attributes next to the noun (I + want + water + cold)", () => {
    const result = buildSentence(tokens(["i", "want", "water", "cold"]));
    expect(result?.en).toBe("I want some cold water.");
    expect(result?.ml).toBe("എനിക്ക് തണുത്ത വെള്ളം വേണം.");
    expect(result?.hi).toBe("मुझे ठंडा पानी चाहिए।");
    expect(result?.confident).toBe(true);
  });

  it("preserves negation (I + not + like + food)", () => {
    const result = buildSentence(tokens(["i", "not", "like", "food"]));
    expect(result?.en).toBe("I do not like this food.");
    expect(result?.ml).toContain("ഇഷ്ടമല്ല");
    expect(result?.hi).toContain("पसंद नहीं");
    expect(result?.confident).toBe(true);
  });

  it("turns a body part plus pain into a pain sentence", () => {
    const result = buildSentence(tokens(["pain", "head"]));
    expect(result?.en).toBe("I have a headache.");
    expect(result?.intent).toBe("pain:head");
  });

  it("keeps a question a question", () => {
    const result = buildSentence(tokens(["where", "toilet"]));
    expect(result?.en).toBe("Where is the toilet?");
    expect(result?.en.endsWith("?")).toBe(true);
  });

  it("builds a verb phrase with a place", () => {
    const result = buildSentence(tokens(["i", "want", "go", "home"]));
    expect(result?.en).toBe("I want to go home.");
    expect(result?.ml).toBe("എനിക്ക് വീട്ടിൽ പോകണം.");
  });

  it("uses need when the person chose need", () => {
    const result = buildSentence(tokens(["i", "need", "go", "home"]));
    expect(result?.en).toBe("I need to go home.");
  });

  it("keeps a Yes answer instead of dropping it", () => {
    const result = buildSentence(tokens(["i", "want", "yes"]));
    expect(result?.en).toBe("I want that.");
    expect(result?.confident).toBe(true);
    expect(result?.ml).toContain("അത് വേണം");
    expect(result?.hi).toContain("वह चाहिए");
  });

  it("turns a No answer into a negative sentence", () => {
    const result = buildSentence(tokens(["i", "want", "no"]));
    expect(result?.en).toBe("I do not want that.");
    expect(result?.confident).toBe(true);
  });

  it("speaks a fixed phrase as stored", () => {
    const result = buildSentence(tokens(["help"]));
    expect(result?.en).toBe("Please help me.");
    expect(result?.ml).toBe("ദയവായി എന്നെ സഹായിക്കൂ.");
    expect(result?.hi).toBe("कृपया मेरी मदद कीजिए।");
  });

  it("falls back without pretending to be confident", () => {
    const result = buildSentence(tokens(["thanks", "please"]));
    expect(result?.confident).toBe(false);
    expect(result?.en.length).toBeGreaterThan(0);
  });
});

describe("core vocabulary", () => {
  it("has unique ids", () => {
    const ids = CORE_CONCEPTS.map(c => c.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("labels every concept in all three languages", () => {
    for (const concept of CORE_CONCEPTS) {
      for (const lang of ["en", "ml", "hi"] as const) {
        expect(concept.labels[lang]?.trim().length, `${concept.id}.${lang}`).toBeGreaterThan(0);
      }
    }
  });

  it("only uses pictogram keys the renderer knows", () => {
    const known = new Set<string>(ICON_KEYS);
    for (const concept of CORE_CONCEPTS) {
      expect(known.has(concept.icon), `${concept.id} -> ${concept.icon}`).toBe(true);
    }
  });
});
