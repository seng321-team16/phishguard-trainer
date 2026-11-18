import {
  Prisma,
  type Answer,
  type IndicatorCode,
  type PrismaClient,
  type TrainingSession,
  type Verdict,
} from '@prisma/client';
import type { Page } from './scenarioRepository.js';
import { isUniqueViolation } from './uniqueViolation.js';

/** The full session: its items in order, each with its scenario and answer. */
const withItems = {
  items: {
    orderBy: { position: 'asc' },
    include: { scenario: true, answer: true },
  },
} satisfies Prisma.TrainingSessionInclude;

/**
 * The session aggregate: the session, its items by position, the full scenario of each item
 * (including the answer key – never send it to a learner unmapped) and the answer, if any.
 */
export type SessionWithItems = Prisma.TrainingSessionGetPayload<{ include: typeof withItems }>;

/** For scoring: the items with their answers, without the scenarios. */
const withAnswers = {
  items: { include: { answer: true } },
} satisfies Prisma.TrainingSessionInclude;

/** The session with every item and its answer, if any. No scenario is loaded. */
type SessionWithAnswers = Prisma.TrainingSessionGetPayload<{ include: typeof withAnswers }>;

/** The stored result of one answer. `isCorrect` and `pointsAwarded` are calculated by the service. */
export interface SaveAnswerInput {
  sessionId: string;
  sessionItemId: string;
  verdict: Verdict;
  flaggedIndicators: IndicatorCode[];
  isCorrect: boolean;
  pointsAwarded: number;
}

export interface SessionPage {
  items: TrainingSession[];
  total: number;
}

/**
 * Thrown by `saveAnswer` when the session item already has an answer. The database rejected
 * the insert (unique `answers.session_item_id`), so the first answer is unchanged. Services
 * turn this into 409 (FR-35).
 */
export class DuplicateAnswerError extends Error {
  constructor(readonly sessionItemId: string) {
    super('This session item already has an answer');
    this.name = 'DuplicateAnswerError';
  }
}

/**
 * Thrown by `createSession` when no account has the given user id. The database rejected the
 * insert (foreign key `training_sessions.user_id`), so nothing is stored. Services turn this
 * into 401: the account behind a still valid token is gone.
 */
export class SessionUserNotFoundError extends Error {
  constructor(readonly userId: string) {
    super('The user of this session does not exist');
    this.name = 'SessionUserNotFoundError';
  }
}

/** The foreign key from `training_sessions.user_id` to `users.id` (see the migration). */
const SESSION_USER_FOREIGN_KEY = 'training_sessions_user_id_fkey';

/** Prisma reports a broken foreign key with the error code P2003 and names the constraint. */
function isSessionUserViolation(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === 'P2003' &&
    error.meta?.constraint === SESSION_USER_FOREIGN_KEY
  );
}

export interface SessionRepository {
  /**
   * Creates the session (status `created`) and one item per scenario id, in the given order
   * (positions 1 … n), in one transaction. A repeated scenario id is rejected by the database.
   * Throws `SessionUserNotFoundError` when the user does not exist.
   */
  createSession(userId: string, scenarioIds: string[]): Promise<SessionWithItems>;
  findSessionWithItems(sessionId: string): Promise<SessionWithItems | null>;
  /**
   * The session for one answer: `items` holds only the item of the given scenario, with its
   * scenario and answer, and is empty when the scenario is not part of the session. The other
   * scenarios of the session are not read.
   */
  findSessionWithItemOf(sessionId: string, scenarioId: string): Promise<SessionWithItems | null>;
  /** The session with all items and their answers, without the scenarios. */
  findSessionWithAnswers(sessionId: string): Promise<SessionWithAnswers | null>;
  /**
   * Stores the answer and moves the session from `created` to `in_progress`, in one
   * transaction. Throws `DuplicateAnswerError` when the item is already answered.
   */
  saveAnswer(input: SaveAnswerInput): Promise<Answer>;
  /**
   * Writes the result and the state `completed` in one guarded update. False when the session
   * was already completed (or does not exist): nothing is changed then.
   */
  markCompleted(
    sessionId: string,
    correctCount: number,
    score: number,
    now: Date,
  ): Promise<boolean>;
  /** One page of the completed sessions of one user, newest first, with the total number. */
  listCompletedByUser(userId: string, page: Page): Promise<SessionPage>;
}

/**
 * Data access for the session aggregate: `training_sessions`, `session_items` and `answers`.
 * Ownership is not checked here; the service compares `userId` with the caller (FR-13).
 */
export function createSessionRepository(
  prisma: Pick<PrismaClient, 'trainingSession' | 'answer' | '$transaction'>,
): SessionRepository {
  return {
    async createSession(userId, scenarioIds) {
      try {
        // A nested create is one transaction: a session without its items cannot exist.
        return await prisma.trainingSession.create({
          data: {
            userId,
            scenarioCount: scenarioIds.length,
            items: {
              create: scenarioIds.map((scenarioId, index) => ({ scenarioId, position: index + 1 })),
            },
          },
          include: withItems,
        });
      } catch (error) {
        // Only the foreign key to `users`; a missing scenario stays an unexpected error.
        if (isSessionUserViolation(error)) {
          throw new SessionUserNotFoundError(userId);
        }
        throw error;
      }
    },

    findSessionWithItems(sessionId) {
      return prisma.trainingSession.findUnique({ where: { id: sessionId }, include: withItems });
    },

    findSessionWithItemOf(sessionId, scenarioId) {
      return prisma.trainingSession.findUnique({
        where: { id: sessionId },
        // At most one item: a scenario is in a session once (unique session + scenario).
        include: { items: { where: { scenarioId }, include: withItems.items.include } },
      });
    },

    findSessionWithAnswers(sessionId) {
      return prisma.trainingSession.findUnique({ where: { id: sessionId }, include: withAnswers });
    },

    async saveAnswer({ sessionId, sessionItemId, ...result }) {
      try {
        const [answer] = await prisma.$transaction([
          prisma.answer.create({ data: { sessionItemId, ...result } }),
          // Only the first answer changes the state; later answers match no row.
          prisma.trainingSession.updateMany({
            where: { id: sessionId, status: 'created' },
            data: { status: 'in_progress' },
          }),
        ]);
        return answer;
      } catch (error) {
        // `session_item_id` is the only unique column an insert into `answers` can violate
        // (the id is generated), so this is always "already answered".
        if (isUniqueViolation(error)) {
          throw new DuplicateAnswerError(sessionItemId);
        }
        throw error;
      }
    },

    async markCompleted(sessionId, correctCount, score, now) {
      // The status condition lets only one of two simultaneous completions change the row.
      const { count } = await prisma.trainingSession.updateMany({
        where: { id: sessionId, status: { not: 'completed' } },
        data: { status: 'completed', correctCount, score, completedAt: now },
      });
      return count === 1;
    },

    async listCompletedByUser(userId, { limit, offset }) {
      const where = { userId, status: 'completed' } as const;
      const [items, total] = await Promise.all([
        prisma.trainingSession.findMany({
          where,
          orderBy: [{ completedAt: 'desc' }, { id: 'desc' }],
          take: limit,
          skip: offset,
        }),
        prisma.trainingSession.count({ where }),
      ]);
      return { items, total };
    },
  };
}
