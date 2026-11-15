import { describe, expect, it } from 'vitest';
import {
  calculateScore,
  countUnanswered,
  scoreSession,
  type ScoredItem,
} from './scoringService.js';

function items(...answers: Array<boolean | null>): ScoredItem[] {
  return answers.map((isCorrect) => ({ answer: isCorrect === null ? null : { isCorrect } }));
}

describe('calculateScore', () => {
  // The rounding table of D-03 and AC-11.2, with the .5 cases.
  it.each([
    [0, 10, 0],
    [1, 3, 33],
    [1, 8, 13],
    [3, 8, 38],
    [2, 3, 67],
    [7, 8, 88],
    [10, 10, 100],
  ])('AC-11.2 scores %i correct of %i as %i', (correct, total, expected) => {
    expect(calculateScore(correct, total)).toBe(expected);
  });

  it.each([
    [0, 1, 0],
    [1, 1, 100],
    [0, 3, 0],
    [3, 3, 100],
    [1, 2, 50],
    [1, 6, 17],
    [5, 6, 83],
    [1, 20, 5],
    [19, 20, 95],
    // 0.5 % and 99.5 %: half goes up, and only a full session reaches 100 by itself.
    [1, 200, 1],
    [199, 200, 100],
  ])('scores %i correct of %i as %i', (correct, total, expected) => {
    expect(calculateScore(correct, total)).toBe(expected);
  });

  it('is a whole number from 0 to 100 for every session size of the contract', () => {
    for (let total = 1; total <= 20; total += 1) {
      for (let correct = 0; correct <= total; correct += 1) {
        const score = calculateScore(correct, total);
        expect(Number.isInteger(score)).toBe(true);
        expect(score).toBeGreaterThanOrEqual(0);
        expect(score).toBeLessThanOrEqual(100);
        // Half up: never further than half a point from the exact value, and .5 goes up.
        const exact = (correct / total) * 100;
        expect(Math.abs(score - exact)).toBeLessThanOrEqual(0.5 + 1e-9);
        if ((200 * correct) % (2 * total) === total) expect(score).toBeGreaterThan(exact);
      }
    }
  });

  it.each([
    ['no scenarios', 0, 0],
    ['a negative total', 0, -1],
    ['a total that is not whole', 1, 2.5],
    ['a negative correct count', -1, 3],
    ['a correct count that is not whole', 1.5, 3],
    ['more correct answers than scenarios', 4, 3],
    ['a total that is not a number', 0, Number.NaN],
  ])('throws RangeError for %s', (_name, correct, total) => {
    expect(() => calculateScore(correct, total)).toThrow(RangeError);
  });
});

describe('countUnanswered', () => {
  it('counts the items without an answer', () => {
    expect(countUnanswered(items(true, null, false, null))).toBe(2);
  });

  it('is 0 when every item is answered, right or wrong', () => {
    expect(countUnanswered(items(true, false))).toBe(0);
  });
});

describe('scoreSession', () => {
  it('counts the correct answers of the stored items', () => {
    expect(scoreSession(items(true, false, false))).toEqual({
      totalScenarios: 3,
      correctCount: 1,
      score: 33,
    });
    expect(scoreSession(items(true, true, false))).toEqual({
      totalScenarios: 3,
      correctCount: 2,
      score: 67,
    });
  });

  it('scores 0 when nothing is correct and 100 when everything is', () => {
    expect(scoreSession(items(false, false))).toMatchObject({ correctCount: 0, score: 0 });
    expect(scoreSession(items(true, true))).toMatchObject({ correctCount: 2, score: 100 });
  });

  it('does not count an unanswered item as correct', () => {
    expect(scoreSession(items(true, null))).toEqual({
      totalScenarios: 2,
      correctCount: 1,
      score: 50,
    });
  });

  it('throws RangeError for a session without items', () => {
    expect(() => scoreSession([])).toThrow(RangeError);
  });
});
