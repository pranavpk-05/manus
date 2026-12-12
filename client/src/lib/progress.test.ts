import { describe, expect, it } from "vitest";
import { nextSchedule } from "./progress";

const DAY = 86_400_000;

describe("spaced practice", () => {
  it("schedules a first correct answer one day later", () => {
    const s = nextSchedule(true, 0, 2.4, 1000);
    expect(s.intervalDays).toBe(1);
    expect(s.dueAt).toBe(1000 + DAY);
    expect(s.ease).toBeGreaterThan(2.4);
  });

  it("expands intervals as answers stay correct", () => {
    let interval = 1;
    for (let i = 0; i < 4; i += 1) interval = nextSchedule(true, interval, 2.4, 0).intervalDays;
    expect(interval).toBeGreaterThan(10);
    expect(interval).toBeLessThanOrEqual(60);
  });

  it("brings a missed item back tomorrow", () => {
    const s = nextSchedule(false, 30, 2.4, 0);
    expect(s.intervalDays).toBe(1);
    expect(s.ease).toBeLessThan(2.4);
  });

  it("does not depend on response time", () => {
    // The same correctness produces the same schedule regardless of when it is called.
    const a = nextSchedule(true, 2, 2.4, 0);
    const b = nextSchedule(true, 2, 2.4, 50_000);
    expect(a.intervalDays).toBe(b.intervalDays);
    expect(a.ease).toBe(b.ease);
  });
});
