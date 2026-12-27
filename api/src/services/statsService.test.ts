import { describe, expect, it, vi } from 'vitest';
import type { ScenarioAnswerCounts, StatsRepository } from '../repositories/statsRepository.js';
import {
  averageScore,
  createStatsService,
  HARDEST_SCENARIOS_LIMIT,
  rankHardestScenarios,
} from './statsService.js';

let nextId = 0;

/** A scenario with `correct` right verdicts among `answers` answers. */
function counts(subject: string, correct: number, answers: number): ScenarioAnswerCounts {
  nextId += 1;
  return {
    scenarioId: `00000000-0000-4000-8000-${String(nextId).padStart(12, '0')}`,
    subject,
    answerCount: answers,
    correctCount: correct,
  };
}

const subjects = (rows: { subject: string }[]) => rows.map((row) => row.subject);

describe('averageScore (D-11, AC-16.1)', () => {
  it('is 0 when no session is completed', () => {
    expect(averageScore(0, 0)).toBe(0);
  });

  // [score sum, completed sessions, expected average]
  it.each([
    [265, 4, 66.3], // 66.25: the example of D-11, the half is rounded up
    [133, 2, 66.5], // exact tenth
    [200, 3, 66.7], // 66.666…
    [199, 3, 66.3], // 66.333…
    [100, 3, 33.3], // 33.333…
    [1, 20, 0.1], // 0.05 → 0.1
    [1, 21, 0], // 0.047… → 0.0
    [1999, 20, 100], // 99.95 → 100.0
    [1998, 20, 99.9], // 99.9
    [1323, 20, 66.2], // 66.15 → 66.2 (as a binary fraction 66.15 lies below the half)
    [207, 20, 10.4], // 10.35 → 10.4
    [75, 1, 75], // one session: its own score
    [0, 7, 0], // every session scored 0
    [700, 7, 100], // every session scored 100
  ])('sum %i over %i sessions is %f', (sum, sessions, expected) => {
    expect(averageScore(sum, sessions)).toBe(expected);
  });

  it('always has at most one decimal and stays between 0 and 100', () => {
    for (let sessions = 1; sessions <= 40; sessions += 1) {
      for (let sum = 0; sum <= sessions * 100; sum += 7) {
        const average = averageScore(sum, sessions);
        expect(average).toBeGreaterThanOrEqual(0);
        expect(average).toBeLessThanOrEqual(100);
        expect(Number.isInteger(Math.round(average * 10_000) / 1000)).toBe(true);
      }
    }
  });
});

describe('rankHardestScenarios (D-11, AC-16.2, AC-16.3)', () => {
  it('orders by the rate of correct verdicts, lowest first', () => {
    const ranked = rankHardestScenarios([
      counts('Half right', 2, 4),
      counts('Always right', 5, 5),
      counts('Never right', 0, 3),
      counts('Mostly right', 3, 4),
    ]);

    expect(ranked.map((row) => [row.subject, row.correctRate])).toEqual([
      ['Never right', 0],
      ['Half right', 0.5],
      ['Mostly right', 0.75],
      ['Always right', 1],
    ]);
  });

  it('uses the rate, not the number of wrong answers', () => {
    // 1 wrong of 2 (rate 0.5) is harder than 10 wrong of 100 (rate 0.9).
    const ranked = rankHardestScenarios([counts('Often seen', 90, 100), counts('Rare', 1, 2)]);

    expect(subjects(ranked)).toEqual(['Rare', 'Often seen']);
  });

  it('returns at most five scenarios', () => {
    const rows = [1, 2, 3, 4, 5, 6, 7].map((n) => counts(`Scenario ${n}`, n, 10));

    const ranked = rankHardestScenarios(rows);

    expect(HARDEST_SCENARIOS_LIMIT).toBe(5);
    expect(subjects(ranked)).toEqual([
      'Scenario 1',
      'Scenario 2',
      'Scenario 3',
      'Scenario 4',
      'Scenario 5',
    ]);
  });

  it('orders scenarios with the same rate by title, ascending', () => {
    const ranked = rankHardestScenarios([
      counts('Zulu', 1, 4),
      counts('Mike', 2, 8),
      counts('Alpha', 25, 100),
      counts('Easy one', 1, 1),
    ]);

    expect(subjects(ranked)).toEqual(['Alpha', 'Mike', 'Zulu', 'Easy one']);
  });

  it('lets the title decide which of the tied scenarios take the last places', () => {
    const tied = ['Foxtrot', 'Bravo', 'Echo', 'Alpha', 'Delta', 'Charlie'].map((subject) =>
      counts(subject, 1, 2),
    );

    expect(subjects(rankHardestScenarios(tied))).toEqual([
      'Alpha',
      'Bravo',
      'Charlie',
      'Delta',
      'Echo',
    ]);
  });

  it('ignores the letter case before it looks at other differences', () => {
    const ranked = rankHardestScenarios([counts('Banana', 0, 1), counts('apple', 0, 1)]);

    expect(subjects(ranked)).toEqual(['apple', 'Banana']);
  });

  it('orders two scenarios with the same rate and title by id, in every input order', () => {
    const first = counts('Same title', 1, 2);
    const second = counts('Same title', 2, 4);

    const ids = [first.scenarioId, second.scenarioId];
    expect(rankHardestScenarios([first, second]).map((row) => row.scenarioId)).toEqual(ids);
    expect(rankHardestScenarios([second, first]).map((row) => row.scenarioId)).toEqual(ids);
  });

  it('compares the rates exactly: thirds that round to the same decimals are not a tie', () => {
    // 3333/10000 < 1/3: the title would put "A third" first if the rounded rates were compared.
    const ranked = rankHardestScenarios([
      counts('A third', 1, 3),
      counts('Slightly less', 3333, 10_000),
    ]);

    expect(subjects(ranked)).toEqual(['Slightly less', 'A third']);
    expect(ranked.map((row) => row.correctRate)).toEqual([0.3333, 0.3333]);
  });

  it('returns all scenarios when fewer than five have answers', () => {
    const ranked = rankHardestScenarios([counts('Only two', 1, 2), counts('And this', 0, 2)]);

    expect(subjects(ranked)).toEqual(['And this', 'Only two']);
  });

  it('returns an empty list when no scenario has an answer', () => {
    expect(rankHardestScenarios([])).toEqual([]);
  });

  it('never ranks a scenario without an answer', () => {
    const ranked = rankHardestScenarios([counts('Unanswered', 0, 0), counts('Answered', 1, 1)]);

    expect(subjects(ranked)).toEqual(['Answered']);
  });

  it('gives the rate as a number between 0 and 1 with four decimals', () => {
    const ranked = rankHardestScenarios([counts('One third', 1, 3), counts('Two thirds', 2, 3)]);

    expect(ranked.map((row) => row.correctRate)).toEqual([0.3333, 0.6667]);
  });

  it('returns scenario id, subject and rate only, and leaves the input unchanged', () => {
    const rows = [counts('Second', 1, 1), counts('First', 0, 1)];
    const before = structuredClone(rows);

    const ranked = rankHardestScenarios(rows);

    expect(ranked[0]).toEqual({
      scenarioId: rows[1]?.scenarioId,
      subject: 'First',
      correctRate: 0,
    });
    expect(rows).toEqual(before);
  });
});

describe('statsService.getStats', () => {
  function repositoryWith(overrides: Partial<StatsRepository> = {}): StatsRepository {
    return {
      countUsers: vi.fn().mockResolvedValue(0),
      completedSessionTotals: vi.fn().mockResolvedValue({ sessionCount: 0, scoreSum: 0 }),
      answerCountsByScenario: vi.fn().mockResolvedValue([]),
      ...overrides,
    };
  }

  it('puts the totals, the rounded average and the ranking together', async () => {
    const hard = counts('Hard', 1, 4);
    const easy = counts('Easy', 3, 4);
    const service = createStatsService({
      stats: repositoryWith({
        countUsers: vi.fn().mockResolvedValue(12),
        completedSessionTotals: vi.fn().mockResolvedValue({ sessionCount: 4, scoreSum: 265 }),
        answerCountsByScenario: vi.fn().mockResolvedValue([easy, hard]),
      }),
    });

    await expect(service.getStats()).resolves.toEqual({
      totalUsers: 12,
      totalSessions: 4,
      averageScore: 66.3,
      hardestScenarios: [
        { scenarioId: hard.scenarioId, subject: 'Hard', correctRate: 0.25 },
        { scenarioId: easy.scenarioId, subject: 'Easy', correctRate: 0.75 },
      ],
    });
  });

  it('answers with zeros and an empty list on an empty database', async () => {
    const service = createStatsService({ stats: repositoryWith() });

    await expect(service.getStats()).resolves.toEqual({
      totalUsers: 0,
      totalSessions: 0,
      averageScore: 0,
      hardestScenarios: [],
    });
  });

  it('returns the four properties of the contract and nothing else (FR-66)', async () => {
    const service = createStatsService({ stats: repositoryWith() });

    expect(Object.keys(await service.getStats()).sort()).toEqual([
      'averageScore',
      'hardestScenarios',
      'totalSessions',
      'totalUsers',
    ]);
  });

  it('passes a failure of the repository on', async () => {
    const service = createStatsService({
      stats: repositoryWith({ countUsers: vi.fn().mockRejectedValue(new Error('db down')) }),
    });

    await expect(service.getStats()).rejects.toThrow('db down');
  });
});
