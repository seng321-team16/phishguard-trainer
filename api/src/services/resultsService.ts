import type { Schemas } from '@phishguard/contract';
import type { TrainingSession } from '@prisma/client';
import type { Page } from '../repositories/scenarioRepository.js';
import type { SessionRepository } from '../repositories/sessionRepository.js';

/** How a completed session compares with the one before it (D-05). */
export type Trend = Schemas['Trend'];

/** One row of the score history: the result of a completed session and its trend. */
export type SessionHistoryItemDto = Schemas['SessionHistoryItem'];

export interface ResultsPageDto {
  items: SessionHistoryItemDto[];
  /** Number of completed sessions of the user, over all pages. */
  total: number;
}

/** The paging defaults and limits of the contract (`Limit` and `Offset` parameters). */
export const DEFAULT_LIMIT = 20;
export const MAX_LIMIT = 100;

/**
 * The trend rule of D-05: the score against the score of the completed session directly
 * before it. Higher is improving, lower is declining, equal is flat. There is no tolerance
 * band, so a difference of one point counts. Without a previous session (the first completed
 * session of the user) there is no trend: the answer is `undefined`.
 */
export function calculateTrend(
  score: number,
  previousScore: number | null | undefined,
): Trend | undefined {
  if (previousScore === null || previousScore === undefined) return undefined;
  if (score > previousScore) return 'improving';
  if (score < previousScore) return 'declining';
  return 'flat';
}

/**
 * Turns completed sessions, newest first, into history rows. The session before a row is the
 * next element of the list. `sessions` may hold one element more than `limit`: it is the
 * session before the last row of the page and is used for the trend only, never returned.
 */
export function toHistoryItems(
  sessions: TrainingSession[],
  limit: number,
): SessionHistoryItemDto[] {
  return sessions.slice(0, limit).map((session, index) => {
    const item: SessionHistoryItemDto = {
      sessionId: session.id,
      // A completed session always has its result columns (written together with the state).
      completedAt: (session.completedAt ?? session.startedAt).toISOString(),
      totalScenarios: session.scenarioCount,
      correctCount: session.correctCount ?? 0,
      score: session.score ?? 0,
    };
    const trend = calculateTrend(item.score, sessions[index + 1]?.score);
    // The first completed session has no `trend` property at all (D-05).
    return trend === undefined ? item : { ...item, trend };
  });
}

export interface ResultsService {
  /**
   * One page of the completed sessions of the user, newest first, each with its trend
   * (FR-48 … FR-50). Open sessions are never part of the list or of a trend.
   */
  listMyResults(userId: string, page?: Partial<Page>): Promise<ResultsPageDto>;
}

export interface ResultsServiceDependencies {
  sessions: Pick<SessionRepository, 'listCompletedByUser'>;
}

export function createResultsService({ sessions }: ResultsServiceDependencies): ResultsService {
  return {
    async listMyResults(userId, { limit = DEFAULT_LIMIT, offset = 0 } = {}) {
      // The repository filters by owner: `userId` is the id of the verified token, so sessions
      // of other users cannot be reached through this operation (AC-13.2, FR-13).
      // One row more than the page: the trend of the last row needs the session before it.
      const { items, total } = await sessions.listCompletedByUser(userId, {
        limit: limit + 1,
        offset,
      });
      return { items: toHistoryItems(items, limit), total };
    },
  };
}
