/** Total steps in a lesson: sections, the worked example, then each activity. */
export function lessonStepCount(sections: number, activities: number): number {
  return sections + 1 + activities;
}

/**
 * Next step may land on the total, which is the completion screen. Clamping to
 * total - 1 made the vocabulary-saving screen unreachable.
 */
export function nextStep(step: number, total: number): number {
  return Math.min(total, step + 1);
}

export function previousStep(step: number): number {
  return Math.max(0, step - 1);
}

export function isFinished(step: number, total: number): boolean {
  return step >= total;
}
