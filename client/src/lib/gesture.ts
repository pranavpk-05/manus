/**
 * Personal gesture recognition, local only.
 *
 * MediaPipe's HandLandmarker supplies 21 hand landmarks. They are translated to
 * the wrist, scaled by hand size and rotated so the hand's own axis is upright.
 * The resulting 42 numbers are compared with the samples the person recorded;
 * the nearest sample wins only if it is close enough and clearly closer than
 * the next gesture. Otherwise the movement is rejected as unknown, so a random
 * wave cannot trigger speech.
 */

export interface Landmark {
  x: number;
  y: number;
  z?: number;
}

export interface GestureSample {
  gestureId: string;
  name: string;
  phrase: string;
  features: number[];
}

export interface GestureMatch {
  gestureId: string;
  name: string;
  phrase: string;
  distance: number;
  confidence: number;
}

const MIN_SCALE = 1e-6;

/** Translate, scale and rotate a hand into a comparable 42-number vector. */
export function normalizeHand(landmarks: Landmark[]): number[] | null {
  if (!Array.isArray(landmarks) || landmarks.length !== 21) return null;
  const wrist = landmarks[0];
  const middle = landmarks[9];
  const dx = middle.x - wrist.x;
  const dy = middle.y - wrist.y;
  const axis = Math.hypot(dx, dy);
  if (!Number.isFinite(axis) || axis < MIN_SCALE) return null;

  let scale = axis;
  for (const point of landmarks) {
    const distance = Math.hypot(point.x - wrist.x, point.y - wrist.y);
    if (distance > scale) scale = distance;
  }
  if (!Number.isFinite(scale) || scale < MIN_SCALE) return null;

  // Rotate the wrist-to-middle-knuckle vector to point up (0, -1):
  // angle_new = angle_old + theta = -PI/2.
  const theta = -Math.PI / 2 - Math.atan2(dy, dx);
  const cos = Math.cos(theta);
  const sin = Math.sin(theta);

  const features: number[] = [];
  for (const point of landmarks) {
    const vx = (point.x - wrist.x) / scale;
    const vy = (point.y - wrist.y) / scale;
    features.push(cos * vx - sin * vy, sin * vx + cos * vy);
  }
  return features.every(Number.isFinite) ? features : null;
}

export function featureDistance(a: number[], b: number[]): number {
  if (a.length !== b.length || !a.length) return Infinity;
  let sum = 0;
  for (let i = 0; i < a.length; i++) {
    const d = a[i] - b[i];
    sum += d * d;
  }
  return Math.sqrt(sum / (a.length / 2));
}

/**
 * Threshold from the person's own samples: a sample should still match its own
 * gesture when the hand moves a little. The multiplier is deliberately loose
 * enough for variation between recordings but tight enough that an unrelated
 * hand shape is rejected.
 */
export function thresholdFromSamples(samples: GestureSample[]): number {
  const byGesture = new Map<string, number[][]>();
  for (const sample of samples) {
    const list = byGesture.get(sample.gestureId) ?? [];
    list.push(sample.features);
    byGesture.set(sample.gestureId, list);
  }
  const distances: number[] = [];
  for (const list of byGesture.values()) {
    for (let i = 0; i < list.length; i++) {
      for (let j = i + 1; j < list.length; j++) distances.push(featureDistance(list[i], list[j]));
    }
  }
  if (!distances.length) return 0.3;
  distances.sort((a, b) => a - b);
  const median = distances[Math.floor(distances.length / 2)];
  return Math.min(0.6, Math.max(0.15, median * 2.2));
}

export function classifyGesture(
  features: number[],
  samples: GestureSample[],
  threshold: number,
  margin = 0.8
): GestureMatch | null {
  if (!samples.length || !features.length) return null;
  const bestByGesture = new Map<string, { sample: GestureSample; distance: number }>();
  for (const sample of samples) {
    const distance = featureDistance(features, sample.features);
    const existing = bestByGesture.get(sample.gestureId);
    if (!existing || distance < existing.distance) bestByGesture.set(sample.gestureId, { sample, distance });
  }
  const ranked = [...bestByGesture.values()].sort((a, b) => a.distance - b.distance);
  const best = ranked[0];
  if (!best || best.distance > threshold) return null;
  // Two different gestures nearly equally close: ask again instead of guessing.
  if (ranked[1] && ranked[1].distance < best.distance / margin) return null;
  return {
    gestureId: best.sample.gestureId,
    name: best.sample.name,
    phrase: best.sample.phrase,
    distance: best.distance,
    confidence: Math.max(0, Math.min(1, 1 - best.distance / threshold)),
  };
}

/**
 * Require the same gesture for several frames before showing it, so a hand
 * passing through a shape does not trigger a message.
 */
export function stableGesture(history: (string | null)[], needed = 3): string | null {
  if (history.length < needed) return null;
  const recent = history.slice(-needed);
  const first = recent[0];
  if (!first || recent.some(item => item !== first)) return null;
  return first;
}
