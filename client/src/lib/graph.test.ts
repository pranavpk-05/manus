import { describe, expect, it } from "vitest";
import { buildCommunicationGraph, detectAmbiguity, recommendForContext, summariseEvents } from "./graph";
import type { Association, Concept, UsageEvent } from "./types";

const concept = (id: string, en: string, role: Concept["role"] = "noun", category: Concept["category"] = "food"): Concept => ({
  id,
  role,
  category,
  icon: "food",
  labels: { en, ml: en, hi: en },
  source: "core",
  approved: true,
});

const CONCEPTS = [
  concept("water", "Water"),
  concept("food", "Food"),
  concept("more", "More", "particle"),
  concept("toilet", "Toilet", "noun", "body"),
  concept("pain", "Pain", "noun", "body"),
  concept("want", "Want", "modal", "core"),
  concept("go", "Go", "verb", "core"),
  concept("home", "Home", "noun", "places"),
  concept("outside", "Outside", "noun", "places"),
];

describe("contextual recommendations", () => {
  it("starts from context priors with no personal data", () => {
    const result = recommendForContext("meal", CONCEPTS, [], [], []);
    expect(result.length).toBeGreaterThan(0);
    expect(result[0].concept.id).toBe("water");
    expect(result.every(item => item.concept.role !== "modal" && item.concept.role !== "pronoun")).toBe(true);
    expect(result[0].reason).toBe("Common need here");
  });

  it("lets confirmed choices outrank a prior", () => {
    const associations: Association[] = [
      { id: "meal:toilet", context: "meal", conceptId: "toilet", count: 6, accepted: 2, lastAt: Date.now() },
    ];
    const result = recommendForContext("meal", CONCEPTS, associations, [], []);
    expect(result[0].concept.id).toBe("toilet");
    expect(result[0].personal).toBe(true);
    expect(result[0].reason).toContain("often");
  });

  it("keeps other contexts separate", () => {
    const associations: Association[] = [
      { id: "hospital:pain", context: "hospital", conceptId: "pain", count: 4, accepted: 0, lastAt: Date.now() },
    ];
    const meal = recommendForContext("meal", CONCEPTS, associations, [], []);
    expect(meal.some(item => item.concept.id === "pain")).toBe(false);
    const hospital = recommendForContext("hospital", CONCEPTS, associations, [], []);
    expect(hospital[0].concept.id).toBe("pain");
  });

  it("excludes concepts already in the sentence and respects the limit", () => {
    const result = recommendForContext("meal", CONCEPTS, [], [], [], { exclude: ["water"], limit: 2 });
    expect(result).toHaveLength(2);
    expect(result.some(item => item.concept.id === "water")).toBe(false);
  });

  it("adds recent usage only inside its context", () => {
    const now = Date.now();
    const usage: UsageEvent[] = [{ id: "u1", conceptId: "food", at: now - 60_000 }];
    const meal = recommendForContext("meal", CONCEPTS, [], usage, [], { now });
    const food = meal.find(item => item.concept.id === "food");
    expect(food?.reason).toBe("Used recently");
  });
});

describe("communication graph", () => {
  it("builds confirmed edges and counts from real records", () => {
    const associations: Association[] = [
      { id: "meal:water", context: "meal", conceptId: "water", count: 3, accepted: 1, lastAt: Date.now() },
    ];
    const graph = buildCommunicationGraph({
      concepts: CONCEPTS,
      associations,
      usage: [{ id: "u1", conceptId: "water", at: Date.now() }],
      gestures: {
        gestures: [{ id: "g1", name: "Flat hand", phrase: "Water", conceptId: "water", samples: [[0, 1]] }],
        threshold: 0.3,
        updatedAt: Date.now(),
      },
      packs: [],
      outputLang: "ml",
      lang: "en",
    });
    expect(graph.stats.gestures).toBe(1);
    expect(graph.stats.confirmedAssociations).toBe(3);
    expect(graph.edges.find(edge => edge.kind === "represents")?.to).toBe("concept:water");
    expect(graph.nodes.find(node => node.id === "concept:water")?.detail).toContain("confirmed");
  });
});

describe("communication repair detection", () => {
  it("asks where when the person only says go", () => {
    const ambiguity = detectAmbiguity([CONCEPTS.find(item => item.id === "go")!]);
    expect(ambiguity?.missing).toBe("destination");
    expect(ambiguity?.options).toContain("home");
  });

  it("does not ask when a destination is present", () => {
    const tokens = [CONCEPTS.find(item => item.id === "go")!, CONCEPTS.find(item => item.id === "home")!];
    expect(detectAmbiguity(tokens)).toBeNull();
  });

  it("asks what when want has no object", () => {
    const ambiguity = detectAmbiguity([CONCEPTS.find(item => item.id === "want")!]);
    expect(ambiguity?.missing).toBe("object");
  });
});

describe("replay summary", () => {
  it("averages only real durations", () => {
    expect(summariseEvents([{ kind: "say", durationMs: 100 }, { kind: "say", durationMs: 300 }, { kind: "select" }])).toEqual({
      count: 3,
      averageMs: 200,
      maxMs: 300,
    });
  });
});
