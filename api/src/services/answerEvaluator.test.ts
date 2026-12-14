import { describe, expect, it } from 'vitest';
import {
  correctVerdictOf,
  evaluateAnswer,
  missedIndicators,
  POINTS_PER_CORRECT_VERDICT,
  type AnswerKey,
} from './answerEvaluator.js';

const PHISHING: AnswerKey = {
  isPhishing: true,
  indicators: ['sender_domain_mismatch', 'urgent_language', 'suspicious_link'],
};
const LEGITIMATE: AnswerKey = { isPhishing: false, indicators: [] };

describe('correctVerdictOf', () => {
  it('is phishing for a phishing scenario and legitimate otherwise', () => {
    expect(correctVerdictOf({ isPhishing: true })).toBe('phishing');
    expect(correctVerdictOf({ isPhishing: false })).toBe('legitimate');
  });
});

describe('missedIndicators', () => {
  it('returns every indicator of the scenario when nothing is ticked', () => {
    expect(missedIndicators(PHISHING.indicators)).toEqual(PHISHING.indicators);
    expect(missedIndicators(PHISHING.indicators, [])).toEqual(PHISHING.indicators);
  });

  it('returns the indicators that were not ticked, in the order of the scenario', () => {
    expect(missedIndicators(PHISHING.indicators, ['urgent_language'])).toEqual([
      'sender_domain_mismatch',
      'suspicious_link',
    ]);
  });

  it('returns nothing when every indicator is ticked, in any order', () => {
    expect(
      missedIndicators(PHISHING.indicators, [
        'suspicious_link',
        'sender_domain_mismatch',
        'urgent_language',
      ]),
    ).toEqual([]);
  });

  it('ignores ticked indicators that the scenario does not have', () => {
    expect(missedIndicators(PHISHING.indicators, ['generic_greeting', 'urgent_language'])).toEqual([
      'sender_domain_mismatch',
      'suspicious_link',
    ]);
    expect(missedIndicators([], ['generic_greeting'])).toEqual([]);
  });

  it('lists a repeated indicator once', () => {
    expect(missedIndicators(['urgent_language', 'urgent_language'])).toEqual(['urgent_language']);
  });

  it('does not change its arguments', () => {
    const scenario = ['urgent_language', 'suspicious_link'] as const;
    const flagged = ['urgent_language'] as const;
    missedIndicators(scenario, flagged);
    expect(scenario).toEqual(['urgent_language', 'suspicious_link']);
    expect(flagged).toEqual(['urgent_language']);
  });
});

describe('evaluateAnswer', () => {
  it('AC-10.1 marks phishing as correct for a phishing scenario and awards one point', () => {
    const result = evaluateAnswer(PHISHING, {
      verdict: 'phishing',
      flaggedIndicators: ['sender_domain_mismatch', 'urgent_language'],
    });

    expect(result).toEqual({
      isCorrect: true,
      correctVerdict: 'phishing',
      correctIndicators: ['sender_domain_mismatch', 'urgent_language', 'suspicious_link'],
      missedIndicators: ['suspicious_link'],
      pointsAwarded: POINTS_PER_CORRECT_VERDICT,
    });
    expect(POINTS_PER_CORRECT_VERDICT).toBe(1);
  });

  it('AC-10.1 marks legitimate as wrong for a phishing scenario and awards no point', () => {
    const result = evaluateAnswer(PHISHING, { verdict: 'legitimate' });

    expect(result.isCorrect).toBe(false);
    expect(result.correctVerdict).toBe('phishing');
    expect(result.pointsAwarded).toBe(0);
    expect(result.missedIndicators).toEqual(PHISHING.indicators);
  });

  it('marks legitimate as correct for a legitimate scenario, with nothing missed', () => {
    expect(evaluateAnswer(LEGITIMATE, { verdict: 'legitimate' })).toEqual({
      isCorrect: true,
      correctVerdict: 'legitimate',
      correctIndicators: [],
      missedIndicators: [],
      pointsAwarded: 1,
    });
  });

  it('marks phishing as wrong for a legitimate scenario, whatever was ticked', () => {
    const result = evaluateAnswer(LEGITIMATE, {
      verdict: 'phishing',
      flaggedIndicators: ['urgent_language', 'generic_greeting'],
    });

    expect(result.isCorrect).toBe(false);
    expect(result.correctVerdict).toBe('legitimate');
    expect(result.pointsAwarded).toBe(0);
    expect(result.correctIndicators).toEqual([]);
    expect(result.missedIndicators).toEqual([]);
  });

  it('judges the verdict only: a correct verdict stays correct with no indicator ticked', () => {
    const result = evaluateAnswer(PHISHING, { verdict: 'phishing' });

    expect(result.isCorrect).toBe(true);
    expect(result.pointsAwarded).toBe(1);
    expect(result.missedIndicators).toEqual(PHISHING.indicators);
  });

  it('judges the verdict only: ticking every indicator does not rescue a wrong verdict', () => {
    const result = evaluateAnswer(PHISHING, {
      verdict: 'legitimate',
      flaggedIndicators: [...PHISHING.indicators],
    });

    expect(result.isCorrect).toBe(false);
    expect(result.pointsAwarded).toBe(0);
    expect(result.missedIndicators).toEqual([]);
  });

  it('returns new arrays, so the answer key cannot be changed through the result', () => {
    const result = evaluateAnswer(PHISHING, { verdict: 'phishing' });

    expect(result.correctIndicators).not.toBe(PHISHING.indicators);
    result.correctIndicators.pop();
    expect(PHISHING.indicators).toHaveLength(3);
  });
});
