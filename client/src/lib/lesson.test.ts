import { describe, expect, it } from "vitest";
import { isFinished, lessonStepCount, nextStep, previousStep } from "./lesson";

describe("lesson step navigation", () => {
  it("counts sections, the example and every activity", () => {
    expect(lessonStepCount(3, 4)).toBe(8);
    expect(lessonStepCount(1, 1)).toBe(3);
  });

  it("reaches the completion screen from the last activity", () => {
    const total = lessonStepCount(2, 2); // 5
    let step = 0;
    for (let i = 0; i < total; i += 1) {
      expect(isFinished(step, total)).toBe(false);
      step = nextStep(step, total);
    }
    expect(step).toBe(total);
    expect(isFinished(step, total)).toBe(true);
  });

  it("never moves past completion", () => {
    const total = lessonStepCount(1, 1);
    expect(nextStep(total, total)).toBe(total);
    expect(nextStep(total + 5, total)).toBe(total);
  });

  it("never moves before the first section", () => {
    expect(previousStep(0)).toBe(0);
    expect(previousStep(3)).toBe(2);
  });
});
