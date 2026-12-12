import { describe, expect, it } from "vitest";
import { buildRehearsal, orderRehearsalOptions } from "./rehearsal";
import { DEFAULT_PASSPORT } from "./types";
import type { SituationPack } from "./types";
import { isLastRoutineStep, nextRoutineStep, previousRoutineStep, skipRoutineStep, templateToRoutine, ROUTINE_TEMPLATES } from "./routines";
import { safePassport } from "./passport";

const labels = (text: string) => ({ en: text, ml: text, hi: text });

function samplePack(): SituationPack {
  return {
    id: "pack-1",
    situation: "hospital",
    title: "Hospital visit",
    summary: "At the clinic",
    groups: [
      {
        name: "At the desk",
        phrases: [
          { id: "p1", labels: labels("I have an appointment"), phrase: labels("I have an appointment at ten."), icon: "clock" },
          { id: "p2", labels: labels("Where do I wait?"), phrase: labels("Where should I wait, please?"), icon: "where" },
        ],
      },
      {
        name: "With the nurse",
        phrases: [
          { id: "p3", labels: labels("I need help"), phrase: labels("I need help, please."), icon: "help" },
          { id: "p4", labels: labels("It hurts here"), phrase: labels("It hurts here."), icon: "pain" },
        ],
      },
    ],
    likelyQuestions: [
      { question: labels("What is your name?"), answerHint: "name" },
      { question: labels("Do you have a card?"), answerHint: "card" },
    ],
    practice: [{ prompt: labels("Good morning. How can I help?") }, { prompt: labels("Please take a seat.") }],
    lang: "en",
    createdAt: 0,
  };
}

describe("buildRehearsal", () => {
  it("builds one step per practice prompt with unique pack phrases", () => {
    const steps = buildRehearsal(samplePack());
    expect(steps).toHaveLength(2);
    for (const step of steps) {
      expect(step.options.length).toBeGreaterThanOrEqual(2);
      const ids = step.options.map(option => option.phrase.en);
      expect(new Set(ids).size).toBe(ids.length);
    }
  });

  it("gives different options different partner replies (branching)", () => {
    const steps = buildRehearsal(samplePack());
    const replies = steps[0].options.map(option => option.reply.en);
    expect(new Set(replies).size).toBe(replies.length);
  });

  it("returns no steps when the pack has no phrases", () => {
    const pack = samplePack();
    pack.groups = [];
    expect(buildRehearsal(pack)).toEqual([]);
  });
});

describe("orderRehearsalOptions", () => {
  it("moves the preferred option first without dropping others", () => {
    const options = buildRehearsal(samplePack())[0].options;
    const target = options[2];
    const ordered = orderRehearsalOptions(options, target.id);
    expect(ordered[0].id).toBe(target.id);
    expect(ordered).toHaveLength(options.length);
  });

  it("leaves the order unchanged when there is no preference", () => {
    const options = buildRehearsal(samplePack())[0].options;
    expect(orderRehearsalOptions(options, null)).toBe(options);
  });
});

describe("routine navigation", () => {
  it("clamps Next at the last step and Back at the first", () => {
    expect(nextRoutineStep(2, 3)).toBe(2);
    expect(nextRoutineStep(0, 3)).toBe(1);
    expect(previousRoutineStep(0)).toBe(0);
    expect(isLastRoutineStep(2, 3)).toBe(true);
    expect(skipRoutineStep(1, 3)).toBe(2);
  });

  it("turns a template into an editable routine with all languages", () => {
    const routine = templateToRoutine(ROUTINE_TEMPLATES[0], 1000);
    expect(routine.steps.length).toBe(ROUTINE_TEMPLATES[0].steps.length);
    for (const step of routine.steps) {
      expect(step.text.en.length).toBeGreaterThan(0);
      expect(step.text.ml.length).toBeGreaterThan(0);
      expect(step.text.hi.length).toBeGreaterThan(0);
    }
  });
});

describe("safePassport", () => {
  it("keeps only the fields the card is allowed to show", () => {
    const withPrivate = { ...DEFAULT_PASSPORT, name: "Asha", diagnosis: "private", address: "home" } as unknown as typeof DEFAULT_PASSPORT;
    const card = safePassport(withPrivate);
    expect(card.name).toBe("Asha");
    expect("diagnosis" in card).toBe(false);
    expect("address" in card).toBe(false);
  });
});
