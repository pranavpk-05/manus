export interface Schedule {
  intervalDays: number;
  ease: number;
  dueAt: number;
}

/**
 * Simple spaced-practice scheduler. It uses only whether the answer was
 * correct — never response time — so a slow but correct answer is treated the
 * same as a fast one.
 */
export function nextSchedule(correct: boolean, intervalDays: number, ease: number, now: number): Schedule {
  const nextEase = correct ? Math.min(2.9, ease + 0.08) : Math.max(1.5, ease - 0.2);
  const interval = correct ? (intervalDays === 0 ? 1 : Math.round(intervalDays * nextEase)) : 1;
  const capped = Math.min(60, interval);
  return { intervalDays: capped, ease: nextEase, dueAt: now + capped * 86_400_000 };
}
