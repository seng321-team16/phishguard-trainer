import type { Schemas } from '@phishguard/contract';
import type { IndicatorCode } from '../domain/indicators.js';

export type Verdict = Schemas['Verdict'];

/** The answer key of a scenario: the only scenario fields the evaluation needs. */
export interface AnswerKey {
  isPhishing: boolean;
  /** The red flags of the scenario; empty for a legitimate message. */
  indicators: readonly IndicatorCode[];
}

/** What the learner submitted for one scenario. */
export interface SubmittedAnswer {
  verdict: Verdict;
  /** The indicators the learner ticked; optional in the contract. */
  flaggedIndicators?: readonly IndicatorCode[];
}

/** The result of comparing one submitted answer with the answer key. */
export interface AnswerEvaluation {
  /** True when the verdict matches the scenario. Indicators do not change this. */
  isCorrect: boolean;
  correctVerdict: Verdict;
  /** The indicators of the scenario, in stored order, without repeats. */
  correctIndicators: IndicatorCode[];
  /** The indicators of the scenario that the learner did not tick, in the same order. */
  missedIndicators: IndicatorCode[];
  /** 1 for a correct verdict, 0 otherwise (UML models, section 7.2, choice 1). */
  pointsAwarded: number;
}

/** Points for one answer. The score of T-27 counts correct verdicts, so both stay in step. */
export const POINTS_PER_CORRECT_VERDICT = 1;

/** The verdict that is right for a scenario. */
export function correctVerdictOf(key: Pick<AnswerKey, 'isPhishing'>): Verdict {
  return key.isPhishing ? 'phishing' : 'legitimate';
}

/**
 * The indicators of the scenario that are not among the ticked ones (`Answer.missedIndicators()`
 * in the UML model, FR-34). Ticked indicators that the scenario does not have are ignored: they
 * are neither missed nor punished.
 */
export function missedIndicators(
  scenarioIndicators: readonly IndicatorCode[],
  flaggedIndicators: readonly IndicatorCode[] = [],
): IndicatorCode[] {
  const flagged = new Set(flaggedIndicators);
  return [...new Set(scenarioIndicators)].filter((code) => !flagged.has(code));
}

/**
 * Evaluates one answer on the server (FR-34). A pure function: no database, no clock.
 * Correctness depends on the verdict only; the indicator checklist is optional and only
 * feeds the feedback ("what you missed").
 */
export function evaluateAnswer(key: AnswerKey, answer: SubmittedAnswer): AnswerEvaluation {
  const correctVerdict = correctVerdictOf(key);
  const isCorrect = answer.verdict === correctVerdict;
  return {
    isCorrect,
    correctVerdict,
    correctIndicators: [...new Set(key.indicators)],
    missedIndicators: missedIndicators(key.indicators, answer.flaggedIndicators),
    pointsAwarded: isCorrect ? POINTS_PER_CORRECT_VERDICT : 0,
  };
}
