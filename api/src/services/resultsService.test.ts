import type { TrainingSession } from '@prisma/client';
import { describe, expect, it, vi } from 'vitest';
import type { SessionRepository } from '../repositories/sessionRepository.js';
import {
  calculateTrend,
  createResultsService,
  DEFAULT_LIMIT,
  toHistoryItems,
} from './resultsService.js';

const USER_ID = '3f2b8c1e-6d4a-4b7e-9c1f-2a5d8e7b6c4d';

/** A completed session; `n` gives the id and the completion minute. */
function completed(n: number, score: number): TrainingSession {
  return {
    id: `20000000-0000-4000-8000-${String(n).padStart(12, '0')}`,
    userId: USER_ID,
    status: 'completed',
    scenarioCount: 10,
    correctCount: Math.round(score / 10),
    score,
    startedAt: new Date(Date.UTC(2026, 10, 15, 9, n)),
    completedAt: new Date(Date.UTC(2026, 10, 15, 10, n)),
  };
}

describe('calculateTrend (D-05)', () => {
  // The table of D-05 and AC-13.3.
  it.each([
    { previous: 70, score: 80, trend: 'improving' },
    { previous: 80, score: 80, trend: 'flat' },
    { previous: 80, score: 79, trend: 'declining' },
  ])('previous $previous, this $score → $trend', ({ previous, score, trend }) => {
    expect(calculateTrend(score, previous)).toBe(trend);
  });

  it('has no trend for the first session (no previous score)', () => {
    expect(calculateTrend(70, undefined)).toBeUndefined();
    expect(calculateTrend(70, null)).toBeUndefined();
  });

  it('has no tolerance band: one point up or down counts', () => {
    expect(calculateTrend(51, 50)).toBe('improving');
    expect(calculateTrend(49, 50)).toBe('declining');
  });

  it('compares with a previous score of 0 (0 is a score, not "no session")', () => {
    expect(calculateTrend(0, 0)).toBe('flat');
    expect(calculateTrend(10, 0)).toBe('improving');
  });

  it('covers the ends of the scale', () => {
    expect(calculateTrend(100, 0)).toBe('improving');
    expect(calculateTrend(0, 100)).toBe('declining');
    expect(calculateTrend(100, 100)).toBe('flat');
  });
});

describe('toHistoryItems', () => {
  it('maps a session to the contract fields', () => {
    expect(toHistoryItems([completed(1, 70)], 20)).toEqual([
      {
        sessionId: '20000000-0000-4000-8000-000000000001',
        completedAt: '2026-11-15T10:01:00.000Z',
        totalScenarios: 10,
        correctCount: 7,
        score: 70,
      },
    ]);
  });

  it('compares each session with the one directly before it, newest first', () => {
    // Completion order: 70, 80, 80, 79 – the list is newest first.
    const items = toHistoryItems(
      [completed(4, 79), completed(3, 80), completed(2, 80), completed(1, 70)],
      20,
    );

    expect(items.map((item) => item.trend)).toEqual(['declining', 'flat', 'improving', undefined]);
  });

  it('leaves the trend property out for the first completed session', () => {
    const [only] = toHistoryItems([completed(1, 70)], 20);

    expect(only).not.toHaveProperty('trend');
  });

  it('uses the extra session for the trend of the last row and does not return it', () => {
    const items = toHistoryItems([completed(3, 90), completed(2, 60), completed(1, 80)], 2);

    expect(items.map((item) => item.score)).toEqual([90, 60]);
    expect(items.map((item) => item.trend)).toEqual(['improving', 'declining']);
  });
});

describe('resultsService.listMyResults', () => {
  function build(page: Awaited<ReturnType<SessionRepository['listCompletedByUser']>>) {
    const listCompletedByUser = vi
      .fn<SessionRepository['listCompletedByUser']>()
      .mockResolvedValue(page);
    return {
      listCompletedByUser,
      service: createResultsService({ sessions: { listCompletedByUser } }),
    };
  }

  it('asks the repository for the sessions of the given user, one row more than the page', async () => {
    const { listCompletedByUser, service } = build({ items: [], total: 0 });

    await service.listMyResults(USER_ID, { limit: 5, offset: 10 });

    expect(listCompletedByUser).toHaveBeenCalledExactlyOnceWith(USER_ID, { limit: 6, offset: 10 });
  });

  it('uses the contract defaults without paging values', async () => {
    const { listCompletedByUser, service } = build({ items: [], total: 0 });

    await service.listMyResults(USER_ID);

    expect(listCompletedByUser).toHaveBeenCalledExactlyOnceWith(USER_ID, {
      limit: DEFAULT_LIMIT + 1,
      offset: 0,
    });
  });

  it('answers an empty page for a user without completed sessions', async () => {
    const { service } = build({ items: [], total: 0 });

    await expect(service.listMyResults(USER_ID)).resolves.toEqual({ items: [], total: 0 });
  });

  it('returns the page with trends and the total of all pages', async () => {
    const { service } = build({
      items: [completed(3, 90), completed(2, 60), completed(1, 80)],
      total: 3,
    });

    const page = await service.listMyResults(USER_ID, { limit: 2, offset: 0 });

    expect(page.total).toBe(3);
    expect(page.items).toHaveLength(2);
    expect(page.items.map((item) => item.trend)).toEqual(['improving', 'declining']);
  });
});
