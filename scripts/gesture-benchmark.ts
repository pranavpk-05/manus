/**
 * Automated gesture benchmark using real hand photographs.
 *
 * Hand landmarks were extracted once with MediaPipe's HandLandmarker from
 * public stock photographs of four hand shapes (fist, open palm, thumbs up,
 * peace sign). This is a technical benchmark of the recognition maths, not a
 * user study: the photographs are not from EXPRESS users and no clinical or
 * population claim is made.
 *
 * Run: pnpm exec tsx scripts/gesture-benchmark.ts
 */
import fs from "node:fs";
import path from "node:path";
import { classifyGesture, normalizeHand, thresholdFromSamples, type GestureSample, type Landmark } from "../client/src/lib/gesture";

type RawSample = { gesture: string; file: string; landmarks: Landmark[] };
type BenchSample = GestureSample & { file: string; index: number };

const file = path.join(process.cwd(), "docs/evaluation/hand-landmarks.json");
const raw: RawSample[] = JSON.parse(fs.readFileSync(file, "utf8"));

const samples: BenchSample[] = raw.flatMap((item, index) => {
  const features = normalizeHand(item.landmarks);
  if (!features) return [];
  return [{ gestureId: item.gesture, name: item.gesture, phrase: item.gesture, features, file: item.file, index }];
});

const counts = samples.reduce<Record<string, number>>((acc, sample) => {
  acc[sample.gestureId] = (acc[sample.gestureId] ?? 0) + 1;
  return acc;
}, {});

let correct = 0;
const mistakes: string[] = [];
for (const test of samples) {
  const training = samples.filter(sample => sample.index !== test.index);
  const threshold = thresholdFromSamples(training);
  const match = classifyGesture(test.features, training, threshold);
  if (match?.gestureId === test.gestureId) correct += 1;
  else mistakes.push(`${test.file}: expected ${test.gestureId}, got ${match?.gestureId ?? "unknown"}`);
}
const accuracy = correct / samples.length;

// Novel-gesture rejection: hide one entire gesture from the profile, then
// present its samples. A safe recogniser should reject every one.
const rejection: Record<string, { total: number; rejected: number }> = {};
for (const heldOut of Object.keys(counts)) {
  const training = samples.filter(sample => sample.gestureId !== heldOut);
  const threshold = thresholdFromSamples(training);
  const tests = samples.filter(sample => sample.gestureId === heldOut);
  const rejected = tests.filter(sample => classifyGesture(sample.features, training, threshold) === null).length;
  rejection[heldOut] = { total: tests.length, rejected };
}
const rejectedTotal = Object.values(rejection).reduce((sum, item) => sum + item.rejected, 0);
const rejectionTotal = Object.values(rejection).reduce((sum, item) => sum + item.total, 0);

const threshold = thresholdFromSamples(samples);
const started = performance.now();
const runs = 1000;
for (let i = 0; i < runs; i++) classifyGesture(samples[i % samples.length].features, samples, threshold);
const classifyMs = (performance.now() - started) / runs;

console.log(JSON.stringify({
  samples: samples.length,
  counts,
  leaveOneOut: { correct, total: samples.length, accuracy: Number(accuracy.toFixed(3)) },
  mistakes,
  novelGestureRejection: { rejected: rejectedTotal, total: rejectionTotal, rate: Number((rejectedTotal / rejectionTotal).toFixed(3)), byGesture: rejection },
  classifierLatencyMs: { runs, mean: Number(classifyMs.toFixed(3)) },
}, null, 2));
