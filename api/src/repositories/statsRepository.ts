import { Prisma } from '@prisma/client';
import type { PrismaClient } from '@prisma/client';

/** The completed sessions as two whole numbers; the service calculates the average from them. */
export interface CompletedSessionTotals {
  /** Number of completed sessions of all users. */
  sessionCount: number;
  /** Sum of the scores (0 … 100 each) of these sessions. */
  scoreSum: number;
}

/** How often one scenario was answered and how often the verdict was right, over all users. */
export interface ScenarioAnswerCounts {
  scenarioId: string;
  subject: string;
  answerCount: number;
  correctCount: number;
}

export interface StatsRepository {
  /** Number of accounts, learners and admins together. */
  countUsers(): Promise<number>;
  /** Count and score sum of the completed sessions. Open sessions have no score. */
  completedSessionTotals(): Promise<CompletedSessionTotals>;
  /**
   * One row per scenario that has at least one answer and is not deleted, in no particular
   * order. Every stored answer counts, also the answers of sessions that are still open.
   */
  answerCountsByScenario(): Promise<ScenarioAnswerCounts[]>;
}

/**
 * Data access for the admin statistics (FR-65). Every query aggregates in the database over
 * all users and selects no user column, no session id and no single answer, so nothing
 * personal can leave through this repository (FR-66).
 */
export function createStatsRepository(
  prisma: Pick<PrismaClient, 'user' | 'trainingSession' | '$queryRaw'>,
): StatsRepository {
  return {
    countUsers() {
      return prisma.user.count();
    },

    async completedSessionTotals() {
      const { _count, _sum } = await prisma.trainingSession.aggregate({
        where: { status: 'completed' },
        _count: { _all: true },
        _sum: { score: true },
      });
      // Without a completed session the sum is NULL.
      return { sessionCount: _count._all, scoreSum: _sum.score ?? 0 };
    },

    answerCountsByScenario() {
      // One statement, so both counts of a scenario come from the same snapshot: the number
      // of correct answers can never be larger than the number of answers. The inner joins
      // leave out scenarios without an answer. A constant text without parameters; the
      // casts make PostgreSQL return 32-bit integers (plain numbers) instead of bigint.
      return prisma.$queryRaw<ScenarioAnswerCounts[]>(Prisma.sql`
        SELECT s."id"::text AS "scenarioId",
               s."subject" AS "subject",
               COUNT(*)::int AS "answerCount",
               (COUNT(*) FILTER (WHERE a."is_correct"))::int AS "correctCount"
          FROM "answers" a
          JOIN "session_items" si ON si."id" = a."session_item_id"
          JOIN "scenarios" s ON s."id" = si."scenario_id"
         WHERE s."deleted_at" IS NULL
         GROUP BY s."id", s."subject"
      `);
    },
  };
}
