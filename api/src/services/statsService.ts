import type { Schemas } from '@phishguard/contract';
import type { ScenarioAnswerCounts, StatsRepository } from '../repositories/statsRepository.js';

/** The `Stats` schema of the contract: totals, one average and the hardest scenarios. */
export type StatsDto = Schemas['Stats'];

/** One row of `hardestScenarios`. */
export type HardestScenarioDto = StatsDto['hardestScenarios'][number];

/** At most this many scenarios are returned as "hardest" (D-11). */
export const HARDEST_SCENARIOS_LIMIT = 5;

/** Titles are compared like a reader of the English user interface expects ("a" before "B"). */
const titleOrder = new Intl.Collator('en');

/**
 * The average score of D-11: the mean of the scores of all completed sessions, rounded half
 * up to one decimal (66.25 → 66.3). With no completed session the average is 0.
 *
 * Scores are whole numbers, so the rounding is done on whole numbers: the mean in tenths is
 * `10 * sum / count`, and "plus one half, rounded down" is `(20 * sum + count) / (2 * count)`
 * rounded down. A mean such as 66.25 or 0.05 therefore never suffers from a binary fraction
 * that lies just below the half.
 */
export function averageScore(scoreSum: number, sessionCount: number): number {
  if (sessionCount <= 0) return 0;
  return Math.floor((20 * scoreSum + sessionCount) / (2 * sessionCount)) / 10;
}

/** The share of correct verdicts, 0 … 1, with four decimals (a percentage with two). */
function correctRate({ correctCount, answerCount }: ScenarioAnswerCounts): number {
  return Math.round((correctCount / answerCount) * 10_000) / 10_000;
}

/**
 * The hardest scenarios of D-11: lowest rate of correct verdicts first, at most `limit`.
 * Only scenarios with at least one answer are ranked. Scenarios with the same rate are
 * ordered by title (`subject`), ascending; two scenarios with the same title too are ordered
 * by id, so the answer is the same on every call. Fewer than `limit` ranked scenarios: all
 * of them. None: an empty list.
 *
 * Two rates are compared as fractions (`a.correct * b.answers` against
 * `b.correct * a.answers`), not as rounded decimals: 1 of 3 and 3333 of 10000 are different
 * rates, 1 of 3 and 2 of 6 are the same.
 */
export function rankHardestScenarios(
  counts: readonly ScenarioAnswerCounts[],
  limit = HARDEST_SCENARIOS_LIMIT,
): HardestScenarioDto[] {
  return counts
    .filter((row) => row.answerCount > 0)
    .sort(
      (a, b) =>
        a.correctCount * b.answerCount - b.correctCount * a.answerCount ||
        titleOrder.compare(a.subject, b.subject) ||
        (a.scenarioId < b.scenarioId ? -1 : 1),
    )
    .slice(0, limit)
    .map((row) => ({
      scenarioId: row.scenarioId,
      subject: row.subject,
      correctRate: correctRate(row),
    }));
}

export interface StatsService {
  /**
   * The statistics for an admin (FR-65). Aggregates only: no username, no email and no
   * answer or score of a single user (FR-66, AC-16.4).
   */
  getStats(): Promise<StatsDto>;
}

export interface StatsServiceDependencies {
  stats: StatsRepository;
}

export function createStatsService({ stats }: StatsServiceDependencies): StatsService {
  return {
    async getStats() {
      const [totalUsers, sessions, answerCounts] = await Promise.all([
        stats.countUsers(),
        stats.completedSessionTotals(),
        stats.answerCountsByScenario(),
      ]);
      // Built field by field: nothing but the four properties of the contract is returned.
      return {
        totalUsers,
        totalSessions: sessions.sessionCount,
        averageScore: averageScore(sessions.scoreSum, sessions.sessionCount),
        hardestScenarios: rankHardestScenarios(answerCounts),
      };
    },
  };
}
