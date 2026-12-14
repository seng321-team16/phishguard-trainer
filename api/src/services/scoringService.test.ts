import { describe, expect, it } from 'vitest';
import {
  calculateScore,
  countUnanswered,
  scoreSession,
  type ScoredItem,
} from './scoringService.js';

/**
 * Unit tests of the scoring functions (US-11). TC-43 of `docs/qa/Test-Plan.md` is the rounding
 * table of D-03 (AC-11.2); the unit side of TC-44 is the count of unanswered items that makes
 * completion refuse a session (D-04, AC-11.3). The functions are pure, so nothing is mocked and
 * no database is used; the same rules through the API are in
 * `api/test/integration/complete.test.ts`.
 */

/** The rounding table of D-03 and AC-11.2, with the .5 cases: correct, total, score. */
const ROUNDING_TABLE: Array<[number, number, number]> = [
  [0, 10, 0],
  [1, 3, 33],
  [1, 8, 13],
  [3, 8, 38],
  [2, 3, 67],
  [7, 8, 88],
  [10, 10, 100],
];

function items(...answers: Array<boolean | null>): ScoredItem[] {
  return answers.map((isCorrect) => ({ answer: isCorrect === null ? null : { isCorrect } }));
}

/** A fully answered session with `correct` right answers out of `total`. */
function answeredSession(correct: number, total: number): ScoredItem[] {
  return items(...Array.from({ length: total }, (_unused, index) => index < correct));
}

describe('TC-43 calculateScore rounds half up to a whole number (AC-11.2, D-03)', () => {
  it.each(ROUNDING_TABLE)('scores %i correct of %i as %i', (correct, total, expected) => {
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

  it.each([
    // Exact value x.5: half up and half to even give different results for an even x.
    [1, 8, 13, 12],
    [5, 8, 63, 62],
    [1, 40, 3, 2],
    [33, 40, 83, 82],
  ])(
    'rounds the .5 case %i of %i up to %i, not to the even %i and not down',
    (correct, total, halfUp, halfEven) => {
      const score = calculateScore(correct, total);
      expect(score).toBe(halfUp);
      expect(score).not.toBe(halfEven);
      expect(score).toBe(Math.floor((correct / total) * 100) + 1);
    },
  );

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

  it('follows the whole-number formula of D-03 for every session size of the contract', () => {
    for (let total = 1; total <= 20; total += 1) {
      for (let correct = 0; correct <= total; correct += 1) {
        // BigInt division truncates, so this is floor((200 × correct + total) ÷ (2 × total))
        // without any floating-point step.
        const expected = Number((200n * BigInt(correct) + BigInt(total)) / (2n * BigInt(total)));
        expect(calculateScore(correct, total)).toBe(expected);
      }
    }
  });

  it('never goes down when one more answer is correct', () => {
    for (let total = 1; total <= 20; total += 1) {
      for (let correct = 1; correct <= total; correct += 1) {
        expect(calculateScore(correct, total)).toBeGreaterThan(calculateScore(correct - 1, total));
      }
    }
  });

  it('gives 0 only for no correct answer and 100 only for a full session of the contract', () => {
    for (let total = 1; total <= 20; total += 1) {
      for (let correct = 0; correct <= total; correct += 1) {
        const score = calculateScore(correct, total);
        expect(score === 0).toBe(correct === 0);
        expect(score === 100).toBe(correct === total);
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
    ['a correct count that is not a number', Number.NaN, 3],
    ['an infinite total', 1, Number.POSITIVE_INFINITY],
  ])('throws RangeError for %s', (_name, correct, total) => {
    expect(() => calculateScore(correct, total)).toThrow(RangeError);
  });
});

describe('TC-44 countUnanswered finds the items that block completion (AC-11.3, D-04)', () => {
  it('counts the items without an answer', () => {
    expect(countUnanswered(items(true, null, false, null))).toBe(2);
  });

  it('is 0 when every item is answered, right or wrong', () => {
    expect(countUnanswered(items(true, false))).toBe(0);
  });

  it('counts every item of a session in which nothing is answered', () => {
    expect(countUnanswered(items(null, null, null))).toBe(3);
  });

  it('counts a wrong answer as answered: only a missing answer blocks completion', () => {
    expect(countUnanswered(items(false, false, false))).toBe(0);
    expect(countUnanswered(items(false, null))).toBe(1);
  });

  it('is 0 for an empty list', () => {
    expect(countUnanswered([])).toBe(0);
  });
});

describe('TC-43 scoreSession scores a session from its stored answers (AC-11.1, AC-11.2)', () => {
  it.each(ROUNDING_TABLE)(
    'gives %i correct of %i answered items the score %i',
    (correct, total, expected) => {
      expect(scoreSession(answeredSession(correct, total))).toEqual({
        totalScenarios: total,
        correctCount: correct,
        score: expected,
      });
    },
  );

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

  it('gives the same result for every order of the same answers', () => {
    const expected = { totalScenarios: 8, correctCount: 3, score: 38 };
    expect(scoreSession(items(true, true, true, false, false, false, false, false))).toEqual(
      expected,
    );
    expect(scoreSession(items(false, false, false, false, false, true, true, true))).toEqual(
      expected,
    );
    expect(scoreSession(items(false, true, false, true, false, true, false, false))).toEqual(
      expected,
    );
  });

  it('returns exactly the three numbers of the result', () => {
    expect(Object.keys(scoreSession(items(true, false))).sort()).toEqual([
      'correctCount',
      'score',
      'totalScenarios',
    ]);
  });

  it('does not change the items it reads', () => {
    const session = items(true, false, null);
    const copy = structuredClone(session);

    scoreSession(session);
    countUnanswered(session);

    expect(session).toEqual(copy);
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
