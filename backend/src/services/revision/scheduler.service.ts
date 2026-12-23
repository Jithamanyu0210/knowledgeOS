/**
 * SM-2 Inspired Spaced Repetition Scheduler.
 * Adjusts interval, repetition count, and ease factor based on recall quality (1-5 or easy/difficult).
 */
export interface Sm2State {
  intervalDays: number;
  repetitions: number;
  easeFactor: number;
}

export interface Sm2Result extends Sm2State {
  nextReviewAt: string;
}

export function calculateNextReview(
  current: Sm2State,
  quality: number // 0..5 (e.g., difficult=2, medium=3, easy=5)
): Sm2Result {
  const clampedQ = Math.max(0, Math.min(5, Math.round(quality)));
  let { intervalDays, repetitions, easeFactor } = current;

  if (clampedQ < 3) {
    repetitions = 0;
    intervalDays = 1;
  } else {
    if (repetitions === 0) {
      intervalDays = 1;
    } else if (repetitions === 1) {
      intervalDays = 6;
    } else {
      intervalDays = Math.round(intervalDays * easeFactor);
    }
    repetitions += 1;
  }

  easeFactor =
    easeFactor + (0.1 - (5 - clampedQ) * (0.08 + (5 - clampedQ) * 0.02));
  easeFactor = Math.max(1.3, Number(easeFactor.toFixed(2)));

  const nextDate = new Date();
  nextDate.setDate(nextDate.getDate() + intervalDays);

  return {
    intervalDays,
    repetitions,
    easeFactor,
    nextReviewAt: nextDate.toISOString(),
  };
}
