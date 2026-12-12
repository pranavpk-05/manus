import { describe, expect, it } from "vitest";
import { classifyGesture, normalizeHand, stableGesture, thresholdFromSamples, type GestureSample, type Landmark } from "./gesture";

/** 21 landmarks, order: wrist, thumb, index, middle, ring, pinky. */
function baseHand(kind: "open" | "fist"): Landmark[] {
  const fingers = kind === "open"
    ? [
        [0.05, -0.30], [0.05, -0.46], [0.05, -0.58], [0.05, -0.68],
        [0.00, -0.32], [0.00, -0.50], [0.00, -0.64], [0.00, -0.74],
        [-0.05, -0.30], [-0.05, -0.46], [-0.05, -0.58], [-0.05, -0.67],
        [-0.10, -0.26], [-0.10, -0.38], [-0.10, -0.47], [-0.10, -0.54],
      ]
    : [
        [0.05, -0.30], [0.06, -0.36], [0.06, -0.30], [0.05, -0.24],
        [0.00, -0.32], [0.00, -0.40], [0.00, -0.34], [0.00, -0.26],
        [-0.05, -0.30], [-0.05, -0.36], [-0.05, -0.30], [-0.05, -0.24],
        [-0.10, -0.26], [-0.10, -0.32], [-0.10, -0.27], [-0.10, -0.22],
      ];
  const thumb = [[-0.08, -0.08], [-0.16, -0.16], [-0.22, -0.22], [-0.26, -0.27]];
  return [{ x: 0, y: 0 }, ...thumb.map(([x, y]) => ({ x, y })), ...fingers.map(([x, y]) => ({ x, y }))];
}

function variant(hand: Landmark[], angle: number, scale: number, dx: number, dy: number, noise = 0.004): Landmark[] {
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  let seed = 7;
  const rand = () => {
    seed = (seed * 1103515245 + 12345) % 2147483648;
    return (seed / 2147483648 - 0.5) * 2 * noise;
  };
  return hand.map(point => ({
    x: dx + scale * (cos * point.x - sin * point.y) + rand(),
    y: dy + scale * (sin * point.x + cos * point.y) + rand(),
  }));
}

function samplesFor(name: string, kind: "open" | "fist", count: number): GestureSample[] {
  return Array.from({ length: count }, (_, index) => {
    const features = normalizeHand(variant(baseHand(kind), index * 0.37, 0.8 + index * 0.07, 0.2 + index * 0.03, 0.5 + index * 0.02))!;
    return { gestureId: kind, name, phrase: kind === "open" ? "Hello" : "Stop", features };
  });
}

describe("normalizeHand", () => {
  it("returns 42 numbers and rejects a collapsed hand", () => {
    expect(normalizeHand(baseHand("open"))).toHaveLength(42);
    const collapsed = Array.from({ length: 21 }, () => ({ x: 0.1, y: 0.1 }));
    expect(normalizeHand(collapsed)).toBeNull();
    expect(normalizeHand(baseHand("open").slice(0, 10))).toBeNull();
  });
});

describe("personal gesture classifier", () => {
  const training = [...samplesFor("Open hand", "open", 6), ...samplesFor("Fist", "fist", 6)];
  const threshold = thresholdFromSamples(training);

  it("recognises unseen rotations and sizes of both trained gestures", () => {
    let correct = 0;
    const total = 20;
    for (let i = 0; i < total; i++) {
      const kind = i % 2 === 0 ? "open" : "fist";
      const features = normalizeHand(variant(baseHand(kind), 0.13 + i * 0.31, 0.75 + i * 0.04, 0.1 + i * 0.01, 0.4 - i * 0.01))!;
      const match = classifyGesture(features, training, threshold);
      if (match?.gestureId === kind) correct++;
    }
    expect(correct / total).toBeGreaterThanOrEqual(0.9);
  });

  it("rejects an unrelated hand shape instead of guessing", () => {
    const point = baseHand("open").map((_, index) => ({ x: Math.cos(index) * 0.2, y: Math.sin(index) * 0.2 }));
    const features = normalizeHand(point)!;
    expect(classifyGesture(features, training, threshold)).toBeNull();
  });

  it("derives a threshold within safe bounds", () => {
    expect(threshold).toBeGreaterThanOrEqual(0.15);
    expect(threshold).toBeLessThanOrEqual(0.6);
  });
});

describe("stableGesture", () => {
  it("needs the same gesture for three frames", () => {
    expect(stableGesture(["open", "open"])).toBeNull();
    expect(stableGesture(["open", "open", "fist"])).toBeNull();
    expect(stableGesture(["open", "open", "open"])).toBe("open");
    expect(stableGesture([null, null, null])).toBeNull();
  });
});
