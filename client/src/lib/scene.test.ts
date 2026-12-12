import { describe, expect, it } from "vitest";
import { hotspotStyle, normalizeBox } from "./scene";

describe("scene hotspot geometry", () => {
  it("keeps a valid AI box", () => {
    expect(normalizeBox([0.2, 0.3, 0.25, 0.2])).toEqual({ x: 0.2, y: 0.3, w: 0.25, h: 0.2 });
  });

  it("clamps negative and overflowing boxes inside the image", () => {
    const box = normalizeBox([-0.1, 1.2, 0.9, 0.9]);
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.y + box.h).toBeLessThanOrEqual(1);
    expect(box.w).toBeLessThanOrEqual(0.4);
    expect(box.h).toBeLessThanOrEqual(0.4);
  });

  it("enforces a minimum tappable size", () => {
    const box = normalizeBox([0.5, 0.5, 0, 0]);
    expect(box.w).toBe(0.06);
    expect(box.h).toBe(0.06);
  });

  it("centres the hotspot percentage on the box", () => {
    const style = hotspotStyle({ x: 0.1, y: 0.2, w: 0.2, h: 0.2 });
    expect(style.left).toBe("20%");
    expect(style.top).toBe("30%");
  });
});
