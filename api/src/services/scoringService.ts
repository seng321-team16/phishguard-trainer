/** The part of a stored answer that scoring reads. */
export interface ScoredAnswer {
  isCorrect: boolean;
}

/** One scenario of a session with its answer, or `null` while it is unanswered. */
export interface ScoredItem {
  answer: ScoredAnswer | null;
}

/** The numbers of a finished session: the result part of `SessionResult` in the contract. */
export interface SessionScore {
  totalScenarios: number;
  correctCount: number;
  /** Whole percentage from 0 to 100. */
  score: number;
}

/**
 * The score of a session: correct ÷ total × 100, rounded half up to a whole number (D-03,
 * AC-11.2). Calculated with whole numbers as `floor((200 × correct + total) ÷ (2 × total))`,
 * so .5 cases such as 1 of 8 (12.5 → 13) do not depend on floating-point rounding.
 *
 * Throws `RangeError` for numbers that cannot describe a session: a session has at least one
 * scenario and never more correct answers than scenarios.
 */
export function calculateScore(correctCount: number, totalScenarios: number): number {
  if (!Number.isInteger(totalScenarios) || totalScenarios < 1) {
    throw new RangeError('totalScenarios must be a whole number of at least 1');
  }
  if (!Number.isInteger(correctCount) || correctCount < 0 || correctCount > totalScenarios) {
    throw new RangeError('correctCount must be a whole number from 0 to totalScenarios');
  }
  return Math.floor((200 * correctCount + totalScenarios) / (2 * totalScenarios));
}

/** The number of items that have no answer yet. A session can be completed only at 0 (D-04). */
export function countUnanswered(items: readonly ScoredItem[]): number {
  return items.filter((item) => item.answer === null).length;
}

/**
 * Scores the items of a session from their stored answers (FR-39, FR-40). A pure function: no
 * database, no clock. The caller makes sure that every item is answered; an unanswered item
 * is not correct, so it could only lower the score.
 */
export function scoreSession(items: readonly ScoredItem[]): SessionScore {
  const totalScenarios = items.length;
  const correctCount = items.filter((item) => item.answer?.isCorrect === true).length;
  return { totalScenarios, correctCount, score: calculateScore(correctCount, totalScenarios) };
}
