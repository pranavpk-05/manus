export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Clamp an AI bounding box to the image and keep it big enough to tap. */
export function normalizeBox(box: [number, number, number, number] | number[]): Box {
  const [rawX = 0.5, rawY = 0.5, rawW = 0.14, rawH = 0.14] = box;
  const w = Math.min(0.4, Math.max(0.06, rawW));
  const h = Math.min(0.4, Math.max(0.06, rawH));
  return {
    x: Math.min(1 - w, Math.max(0, rawX)),
    y: Math.min(1 - h, Math.max(0, rawY)),
    w,
    h,
  };
}

/** Percentage style for a hotspot inside its photo. */
export function hotspotStyle(box: Box) {
  const round = (value: number) => Math.round(value * 100) / 100;
  return {
    left: `${round((box.x + box.w / 2) * 100)}%`,
    top: `${round((box.y + box.h / 2) * 100)}%`,
    maxWidth: `${round(Math.max(30, box.w * 100 + 14))}%`,
  };
}
