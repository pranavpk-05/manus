/**
 * The personal communication graph.
 *
 * Everything here is derived from data the person confirmed: concepts they
 * chose, the context they chose them in, their own gestures, their lessons and
 * the language they prefer. Nothing is inferred from behaviour, speed or AI
 * guesses. The graph powers contextual recommendations and the graph explorer;
 * it is not a decorative visualisation.
 */

import type {
  Association,
  CommunicationContext,
  Concept,
  ConceptProgress,
  GestureProfile,
  SituationPack,
  UsageEvent,
} from "./types";
import { CONTEXTS } from "./types";

/** Concepts that are commonly needed in each context. These priors only seed
 * suggestions; confirmed usage outranks them. */
const CONTEXT_PRIORS: Record<CommunicationContext, string[]> = {
  meal: ["water", "food", "more", "finished", "help", "tea", "rice", "hungry", "thirsty", "spoon"],
  hospital: ["pain", "help", "doctor", "nurse", "medicine", "water", "toilet", "tired", "where", "wait"],
  classroom: ["help", "again", "dont-understand", "teacher", "book", "finished", "toilet", "question", "break"],
  travel: ["where", "toilet", "help", "stop", "wait", "go", "water", "bus", "home"],
  home: ["water", "food", "toilet", "help", "finished", "sleep", "tired", "more", "mother"],
  social: ["yes", "no", "thanks", "please", "friend", "hello", "goodbye", "help", "again"],
};

const FUNCTION_ROLES = new Set(["pronoun", "modal", "question"]);

export interface Recommendation {
  concept: Concept;
  score: number;
  /** Concise, factual explanation from observable data. */
  reason: string;
  /** True when the reason comes from this context's confirmed choices. */
  personal: boolean;
}

const DAY = 86_400_000;

export function contextLabelKey(context: CommunicationContext): string {
  return CONTEXTS.find(item => item.id === context)?.key ?? context;
}

export function contextPriors(context: CommunicationContext): string[] {
  return CONTEXT_PRIORS[context] ?? [];
}

/**
 * Rank concepts for a context. Deliberately deterministic and explainable:
 * confirmed choices in this context dominate; recency, accepted suggestions and
 * global frequency refine the order. Function words (I, want, where) are never
 * recommended on their own because they are always visible on the core board.
 */
export function recommendForContext(
  context: CommunicationContext,
  concepts: Concept[],
  associations: Association[],
  usage: UsageEvent[],
  progress: ConceptProgress[],
  options: { limit?: number; exclude?: string[]; now?: number } = {}
): Recommendation[] {
  const now = options.now ?? Date.now();
  const limit = options.limit ?? 8;
  const excluded = new Set(options.exclude ?? []);
  const byId = new Map(concepts.map(concept => [concept.id, concept]));

  const contextAssociations = new Map(
    associations.filter(item => item.context === context).map(item => [item.conceptId, item])
  );
  const globalCounts = new Map<string, number>();
  for (const event of usage) globalCounts.set(event.conceptId, (globalCounts.get(event.conceptId) ?? 0) + 1);

  const scores = new Map<string, { score: number; reason: string; personal: boolean }>();
  const priors = CONTEXT_PRIORS[context] ?? [];

  const add = (id: string, points: number, reason: string, personal: boolean) => {
    const existing = scores.get(id);
    if (existing) {
      existing.score += points;
      // A confirmed, personal reason is more useful to show than a prior.
      if (personal && !existing.personal) {
        existing.reason = reason;
        existing.personal = true;
      }
    } else {
      scores.set(id, { score: points, reason, personal });
    }
  };

  priors.forEach((id, index) => {
    add(id, Math.max(0.5, 3 - index * 0.22), "Common need here", false);
  });

  for (const item of contextAssociations.values()) {
    const recency = Math.exp(-(now - item.lastAt) / (14 * DAY));
    add(
      item.conceptId,
      2.5 + Math.min(6, item.count) * 1.2 + item.accepted * 1.5 + recency * 1.5,
      item.count >= 3 ? "You often choose this here" : "You chose this here before",
      true
    );
  }

  for (const event of usage) {
    if (now - event.at > 7 * DAY) continue;
    if (!priors.includes(event.conceptId)) continue;
    const recency = Math.exp(-(now - event.at) / (3 * DAY));
    add(event.conceptId, recency * 0.8, "Used recently", true);
  }

  for (const item of progress) {
    const concept = byId.get(item.key);
    if (!concept || item.correct <= 0) continue;
    const due = item.dueAt <= now;
    add(item.key, due ? 1.2 : 0.4, due ? "Ready to practise" : "You have practised this", false);
  }

  const ranked: Recommendation[] = [];
  for (const [id, value] of scores) {
    if (excluded.has(id)) continue;
    const concept = byId.get(id);
    if (!concept || !concept.approved) continue;
    if (FUNCTION_ROLES.has(concept.role)) continue;
    const global = Math.min(1.5, (globalCounts.get(id) ?? 0) * 0.15);
    ranked.push({ concept, score: value.score + global, reason: value.reason, personal: value.personal });
  }

  return ranked.sort((a, b) => b.score - a.score || a.concept.id.localeCompare(b.concept.id)).slice(0, limit);
}

/* ------------------------------- Graph model ------------------------------- */

export type GraphNodeKind = "context" | "concept" | "gesture" | "pack" | "preference";

export interface GraphNode {
  id: string;
  kind: GraphNodeKind;
  label: string;
  /** 1..3 for visual weight, derived from confirmed evidence. */
  weight: number;
  detail: string;
}

export type GraphEdgeKind = "used-in" | "represents" | "contains" | "prefers";

export interface GraphEdge {
  id: string;
  from: string;
  to: string;
  kind: GraphEdgeKind;
  weight: number;
  detail: string;
}

export interface CommunicationGraph {
  nodes: GraphNode[];
  edges: GraphEdge[];
  stats: {
    contexts: number;
    concepts: number;
    gestures: number;
    packs: number;
    confirmedAssociations: number;
  };
}

export function buildCommunicationGraph(input: {
  concepts: Concept[];
  associations: Association[];
  usage: UsageEvent[];
  gestures: GestureProfile | null;
  packs: SituationPack[];
  outputLang: string;
  lang: "en" | "ml" | "hi";
}): CommunicationGraph {
  const { concepts, associations, usage, gestures, packs, outputLang, lang } = input;
  const nodes = new Map<string, GraphNode>();
  const edges: GraphEdge[] = [];
  const byId = new Map(concepts.map(concept => [concept.id, concept]));

  const node = (item: GraphNode) => {
    const existing = nodes.get(item.id);
    if (existing) existing.weight = Math.max(existing.weight, item.weight);
    else nodes.set(item.id, item);
    return nodes.get(item.id)!;
  };

  for (const context of CONTEXTS) {
    node({ id: `ctx:${context.id}`, kind: "context", label: context.id, weight: 3, detail: "Communication context" });
  }

  const usageCounts = new Map<string, number>();
  for (const event of usage) usageCounts.set(event.conceptId, (usageCounts.get(event.conceptId) ?? 0) + 1);

  for (const item of associations) {
    const concept = byId.get(item.conceptId);
    if (!concept) continue;
    node({
      id: `concept:${concept.id}`,
      kind: "concept",
      label: concept.labels[lang],
      weight: item.count >= 5 ? 3 : item.count >= 2 ? 2 : 1,
      detail: `${item.count} confirmed choice${item.count === 1 ? "" : "s"} · ${item.accepted} from suggestions`,
    });
    edges.push({
      id: `used:${item.id}`,
      from: `ctx:${item.context}`,
      to: `concept:${concept.id}`,
      kind: "used-in",
      weight: item.count,
      detail: `${item.count} choice${item.count === 1 ? "" : "s"} in ${item.context}`,
    });
  }

  for (const concept of concepts) {
    const count = usageCounts.get(concept.id) ?? 0;
    if (!count && !concept.source.startsWith("core")) continue;
    if (!count) continue;
    node({
      id: `concept:${concept.id}`,
      kind: "concept",
      label: concept.labels[lang],
      weight: count >= 5 ? 3 : count >= 2 ? 2 : 1,
      detail: `${count} recorded use${count === 1 ? "" : "s"}`,
    });
  }

  for (const gesture of gestures?.gestures ?? []) {
    if (!gesture.samples.length) continue;
    node({
      id: `gesture:${gesture.id}`,
      kind: "gesture",
      label: gesture.name,
      weight: 3,
      detail: `${gesture.samples.length} personal samples · says “${gesture.phrase}”`,
    });
    if (gesture.conceptId && byId.has(gesture.conceptId)) {
      const concept = byId.get(gesture.conceptId)!;
      node({
        id: `concept:${concept.id}`,
        kind: "concept",
        label: concept.labels[lang],
        weight: 2,
        detail: "Linked to a personal gesture",
      });
      edges.push({
        id: `represents:${gesture.id}`,
        from: `gesture:${gesture.id}`,
        to: `concept:${concept.id}`,
        kind: "represents",
        weight: 3,
        detail: "Gesture means this concept",
      });
    }
  }

  for (const pack of packs) {
    node({
      id: `pack:${pack.id}`,
      kind: "pack",
      label: pack.title,
      weight: 2,
      detail: `${pack.groups.reduce((sum, group) => sum + group.phrases.length, 0)} phrases`,
    });
    const context = pack.situation === "restaurant" || pack.situation === "shopping" ? "meal" : pack.situation;
    if (CONTEXTS.some(item => item.id === context)) {
      edges.push({
        id: `pack:${pack.id}`,
        from: `pack:${pack.id}`,
        to: `ctx:${context}`,
        kind: "contains",
        weight: 2,
        detail: `Saved for ${pack.situation}`,
      });
    }
  }

  node({
    id: "pref:lang",
    kind: "preference",
    label: `Output: ${outputLang}`,
    weight: 2,
    detail: "Confirmed speech-language preference",
  });

  return {
    nodes: [...nodes.values()],
    edges,
    stats: {
      contexts: CONTEXTS.length,
      concepts: [...nodes.values()].filter(item => item.kind === "concept").length,
      gestures: [...nodes.values()].filter(item => item.kind === "gesture").length,
      packs: [...nodes.values()].filter(item => item.kind === "pack").length,
      confirmedAssociations: associations.reduce((sum, item) => sum + item.count, 0),
    },
  };
}

/* --------------------------- Communication repair --------------------------- */

export interface Ambiguity {
  /** What is missing, e.g. a destination. */
  missing: "destination" | "object" | "reason";
  conceptId: string;
  options: string[];
  questionKey: string;
}

const DESTINATION_OPTIONS = ["home", "toilet", "outside", "hospital", "school", "bus"];

/**
 * Deterministic ambiguity check on the selected concepts. It only fires when
 * the sentence is genuinely incomplete: "I want to go." without a place, or
 * "I want." with nothing wanted. It never guesses the missing meaning.
 */
export function detectAmbiguity(tokens: Concept[]): Ambiguity | null {
  if (!tokens.length) return null;
  const ids = new Set(tokens.map(token => token.id));
  const hasContentAfter = (index: number) => tokens.slice(index + 1).some(token => token.role === "noun" || token.role === "attr");
  const goIndex = tokens.findIndex(token => token.id === "go");
  if (goIndex >= 0 && !hasContentAfter(goIndex)) {
    return { missing: "destination", conceptId: "go", options: DESTINATION_OPTIONS, questionKey: "whereGo" };
  }
  const wantIndex = tokens.findIndex(token => ["want", "need", "like", "dislike", "give", "take"].includes(token.id));
  if (wantIndex >= 0 && !hasContentAfter(wantIndex)) {
    const options = tokens.some(token => token.id === "food")
      ? ["water", "rice", "more", "finished"]
      : ["water", "food", "toilet", "help"];
    return { missing: "object", conceptId: tokens[wantIndex].id, options, questionKey: "whatWant" };
  }
  if (ids.has("why") && tokens.length === 1) {
    return { missing: "reason", conceptId: "why", options: ["help", "dont-understand", "wait"], questionKey: "whyAsk" };
  }
  return null;
}

/* ----------------------------- Replay metrics ----------------------------- */

export function summariseEvents(events: { kind: string; durationMs?: number }[]) {
  const durations = events.map(event => event.durationMs).filter((value): value is number => typeof value === "number" && value >= 0);
  const average = durations.length ? durations.reduce((sum, value) => sum + value, 0) / durations.length : null;
  return {
    count: events.length,
    averageMs: average === null ? null : Math.round(average),
    maxMs: durations.length ? Math.round(Math.max(...durations)) : null,
  };
}
