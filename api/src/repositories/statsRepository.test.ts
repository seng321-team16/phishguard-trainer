import type { Prisma, PrismaClient } from '@prisma/client';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createStatsRepository } from './statsRepository.js';

const count = vi.fn();
const aggregate = vi.fn();
const queryRaw = vi.fn();
// Only the calls the repository makes are mocked; no database is involved. The SQL itself
// runs against PostgreSQL in api/test/integration/stats.test.ts.
const db = {
  user: { count },
  trainingSession: { aggregate },
  $queryRaw: queryRaw,
} as unknown as Pick<PrismaClient, 'user' | 'trainingSession' | '$queryRaw'>;
const repository = createStatsRepository(db);

beforeEach(() => {
  vi.resetAllMocks();
});

describe('statsRepository.countUsers', () => {
  it('counts every account without a filter', async () => {
    count.mockResolvedValue(42);

    await expect(repository.countUsers()).resolves.toBe(42);
    expect(count).toHaveBeenCalledExactlyOnceWith();
  });
});

describe('statsRepository.completedSessionTotals', () => {
  it('returns the number and the score sum of the completed sessions only', async () => {
    aggregate.mockResolvedValue({ _count: { _all: 4 }, _sum: { score: 265 } });

    await expect(repository.completedSessionTotals()).resolves.toEqual({
      sessionCount: 4,
      scoreSum: 265,
    });
    expect(aggregate).toHaveBeenCalledExactlyOnceWith({
      where: { status: 'completed' },
      _count: { _all: true },
      _sum: { score: true },
    });
  });

  it('returns a sum of 0 when no session is completed', async () => {
    aggregate.mockResolvedValue({ _count: { _all: 0 }, _sum: { score: null } });

    await expect(repository.completedSessionTotals()).resolves.toEqual({
      sessionCount: 0,
      scoreSum: 0,
    });
  });
});

describe('statsRepository.answerCountsByScenario', () => {
  const rows = [
    { scenarioId: 'a', subject: 'Your account is locked', answerCount: 4, correctCount: 1 },
  ];

  it('returns the rows of the aggregate query', async () => {
    queryRaw.mockResolvedValue(rows);

    await expect(repository.answerCountsByScenario()).resolves.toEqual(rows);
    expect(queryRaw).toHaveBeenCalledOnce();
  });

  it('runs one constant statement: grouped by scenario, deleted scenarios left out, no user data', async () => {
    queryRaw.mockResolvedValue([]);

    await repository.answerCountsByScenario();

    const [query] = queryRaw.mock.calls[0] as [Prisma.Sql];
    expect(query.values).toEqual([]);
    expect(query.sql).toMatch(/GROUP BY s\."id"/);
    expect(query.sql).toMatch(/"deleted_at" IS NULL/);
    expect(query.sql).not.toMatch(/user|session_id|verdict/i);
  });
});
