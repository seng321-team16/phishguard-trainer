import { Prisma } from '@prisma/client';
import type { Answer, PrismaClient, TrainingSession } from '@prisma/client';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  createSessionRepository,
  DuplicateAnswerError,
  SessionUserNotFoundError,
  type SaveAnswerInput,
} from './sessionRepository.js';

const userId = '3f2b8c1e-6d4a-4b7e-9c1f-2a5d8e7b6c4d';
const sessionId = '7d3a1b9c-2e4f-4a6b-8c0d-1e2f3a4b5c6d';
const itemId = '1b2c3d4e-5f6a-4b7c-8d9e-0f1a2b3c4d5e';
const scenarioIds = [
  '9a1d7c52-1b8e-4d0b-9a3e-2f9d7c1a5b10',
  '0b2e8d63-2c9f-4e1c-8b4f-3a0e8d2b6c21',
  '1c3f9e74-3d0a-4f2d-9c5a-4b1f9e3c7d32',
];

const storedSession: TrainingSession = {
  id: sessionId,
  userId,
  status: 'created',
  scenarioCount: 3,
  correctCount: null,
  score: null,
  startedAt: new Date('2026-12-01T09:00:00.000Z'),
  completedAt: null,
};

const storedAnswer: Answer = {
  id: '5c0e2f8a-7b1d-4e6f-8a9b-0c1d2e3f4a5b',
  sessionItemId: itemId,
  verdict: 'phishing',
  flaggedIndicators: ['urgent_language'],
  isCorrect: true,
  pointsAwarded: 1,
  answeredAt: new Date('2026-12-01T09:01:00.000Z'),
};

const answerInput: SaveAnswerInput = {
  sessionId,
  sessionItemId: itemId,
  verdict: 'phishing',
  flaggedIndicators: ['urgent_language'],
  isCorrect: true,
  pointsAwarded: 1,
};

/** The include of the full session: items in order, each with scenario and answer. */
const withItems = {
  items: { orderBy: { position: 'asc' }, include: { scenario: true, answer: true } },
};

const sessionCreate = vi.fn();
const sessionFindUnique = vi.fn();
const sessionFindMany = vi.fn();
const sessionCount = vi.fn();
const sessionUpdateMany = vi.fn();
const answerCreate = vi.fn();
const transaction = vi.fn();
// Only the calls the repository makes are mocked; no database is involved.
const prisma = {
  trainingSession: {
    create: sessionCreate,
    findUnique: sessionFindUnique,
    findMany: sessionFindMany,
    count: sessionCount,
    updateMany: sessionUpdateMany,
  },
  answer: { create: answerCreate },
  $transaction: transaction,
} as unknown as Pick<PrismaClient, 'trainingSession' | 'answer' | '$transaction'>;
const repository = createSessionRepository(prisma);

beforeEach(() => {
  vi.resetAllMocks();
});

describe('sessionRepository.createSession', () => {
  it('creates the session and its items in one nested write, positions 1 … n in the given order', async () => {
    sessionCreate.mockResolvedValue({ ...storedSession, items: [] });

    await repository.createSession(userId, scenarioIds);
    expect(sessionCreate).toHaveBeenCalledExactlyOnceWith({
      data: {
        userId,
        scenarioCount: 3,
        items: {
          create: [
            { scenarioId: scenarioIds[0], position: 1 },
            { scenarioId: scenarioIds[1], position: 2 },
            { scenarioId: scenarioIds[2], position: 3 },
          ],
        },
      },
      include: withItems,
    });
  });

  it('leaves status and result to the database defaults (created, no result)', async () => {
    sessionCreate.mockResolvedValue({ ...storedSession, items: [] });

    await repository.createSession(userId, scenarioIds);
    const { data } = sessionCreate.mock.calls[0]?.[0] as { data: Record<string, unknown> };
    expect(Object.keys(data).sort()).toEqual(['items', 'scenarioCount', 'userId']);
  });

  it('lets the database reject a repeated scenario (unique session + scenario)', async () => {
    sessionCreate.mockRejectedValue(new Error('Unique constraint failed'));

    const repeated = '9a1d7c52-1b8e-4d0b-9a3e-2f9d7c1a5b10';
    await expect(repository.createSession(userId, [repeated, repeated])).rejects.toThrow(
      'Unique constraint failed',
    );
  });

  it('turns the broken foreign key to the user into SessionUserNotFoundError', async () => {
    sessionCreate.mockRejectedValue(
      new Prisma.PrismaClientKnownRequestError('Foreign key constraint violated', {
        code: 'P2003',
        clientVersion: 'test',
        meta: { modelName: 'TrainingSession', constraint: 'training_sessions_user_id_fkey' },
      }),
    );

    const attempt = repository.createSession(userId, scenarioIds);
    await expect(attempt).rejects.toBeInstanceOf(SessionUserNotFoundError);
    await expect(attempt).rejects.toMatchObject({ userId });
  });

  it('lets a broken foreign key to a scenario reach the caller unchanged', async () => {
    const scenarioKeyError = new Prisma.PrismaClientKnownRequestError(
      'Foreign key constraint violated',
      {
        code: 'P2003',
        clientVersion: 'test',
        meta: { modelName: 'TrainingSession', constraint: 'session_items_scenario_id_fkey' },
      },
    );
    sessionCreate.mockRejectedValue(scenarioKeyError);

    await expect(repository.createSession(userId, scenarioIds)).rejects.toBe(scenarioKeyError);
  });
});

describe('sessionRepository.findSessionWithItems', () => {
  it('loads the session with ordered items, scenarios and answers', async () => {
    const loaded = { ...storedSession, items: [] };
    sessionFindUnique.mockResolvedValue(loaded);

    await expect(repository.findSessionWithItems(sessionId)).resolves.toEqual(loaded);
    expect(sessionFindUnique).toHaveBeenCalledExactlyOnceWith({
      where: { id: sessionId },
      include: withItems,
    });
  });

  it('returns null when the session does not exist', async () => {
    sessionFindUnique.mockResolvedValue(null);

    await expect(repository.findSessionWithItems(sessionId)).resolves.toBeNull();
  });
});

describe('sessionRepository.findSessionWithItemOf', () => {
  it('loads the session with the item of that one scenario only, with scenario and answer', async () => {
    const loaded = { ...storedSession, items: [] };
    sessionFindUnique.mockResolvedValue(loaded);

    await expect(
      repository.findSessionWithItemOf(sessionId, scenarioIds[1] as string),
    ).resolves.toEqual(loaded);
    expect(sessionFindUnique).toHaveBeenCalledExactlyOnceWith({
      where: { id: sessionId },
      include: {
        items: {
          where: { scenarioId: scenarioIds[1] },
          include: { scenario: true, answer: true },
        },
      },
    });
  });

  it('returns null when the session does not exist', async () => {
    sessionFindUnique.mockResolvedValue(null);

    await expect(
      repository.findSessionWithItemOf(sessionId, scenarioIds[0] as string),
    ).resolves.toBeNull();
  });
});

describe('sessionRepository.findSessionWithAnswers', () => {
  it('loads the session with items and answers and without any scenario', async () => {
    const loaded = { ...storedSession, items: [] };
    sessionFindUnique.mockResolvedValue(loaded);

    await expect(repository.findSessionWithAnswers(sessionId)).resolves.toEqual(loaded);
    expect(sessionFindUnique).toHaveBeenCalledExactlyOnceWith({
      where: { id: sessionId },
      include: { items: { include: { answer: true } } },
    });
  });

  it('returns null when the session does not exist', async () => {
    sessionFindUnique.mockResolvedValue(null);

    await expect(repository.findSessionWithAnswers(sessionId)).resolves.toBeNull();
  });
});

describe('sessionRepository.saveAnswer', () => {
  it('inserts the answer and moves a created session to in_progress in one transaction', async () => {
    answerCreate.mockReturnValue('insert answer');
    sessionUpdateMany.mockReturnValue('update status');
    transaction.mockResolvedValue([storedAnswer, { count: 1 }]);

    await expect(repository.saveAnswer(answerInput)).resolves.toEqual(storedAnswer);
    expect(answerCreate).toHaveBeenCalledExactlyOnceWith({
      data: {
        sessionItemId: itemId,
        verdict: 'phishing',
        flaggedIndicators: ['urgent_language'],
        isCorrect: true,
        pointsAwarded: 1,
      },
    });
    expect(sessionUpdateMany).toHaveBeenCalledExactlyOnceWith({
      where: { id: sessionId, status: 'created' },
      data: { status: 'in_progress' },
    });
    // Both statements go to the database together, so either both are stored or neither.
    expect(transaction).toHaveBeenCalledExactlyOnceWith(['insert answer', 'update status']);
  });

  it('turns the unique violation of a second answer into DuplicateAnswerError', async () => {
    transaction.mockRejectedValue(
      new Prisma.PrismaClientKnownRequestError('Unique constraint failed', {
        code: 'P2002',
        clientVersion: 'test',
        meta: { target: ['session_item_id'] },
      }),
    );

    const attempt = repository.saveAnswer({ ...answerInput, verdict: 'legitimate' });
    await expect(attempt).rejects.toBeInstanceOf(DuplicateAnswerError);
    await expect(attempt).rejects.toMatchObject({ sessionItemId: itemId });
  });

  it('lets other database errors reach the caller unchanged', async () => {
    const foreignKeyError = new Prisma.PrismaClientKnownRequestError('Foreign key failed', {
      code: 'P2003',
      clientVersion: 'test',
    });
    transaction.mockRejectedValue(foreignKeyError);

    await expect(repository.saveAnswer(answerInput)).rejects.toBe(foreignKeyError);
  });
});

describe('sessionRepository.markCompleted', () => {
  const now = new Date('2026-12-01T09:10:00.000Z');

  it('writes state and result together, only for a session that is not completed yet', async () => {
    sessionUpdateMany.mockResolvedValue({ count: 1 });

    await expect(repository.markCompleted(sessionId, 2, 67, now)).resolves.toBe(true);
    expect(sessionUpdateMany).toHaveBeenCalledExactlyOnceWith({
      where: { id: sessionId, status: { not: 'completed' } },
      data: { status: 'completed', correctCount: 2, score: 67, completedAt: now },
    });
  });

  it('reports false when the session was already completed (no row changed)', async () => {
    sessionUpdateMany.mockResolvedValue({ count: 0 });

    await expect(repository.markCompleted(sessionId, 2, 67, now)).resolves.toBe(false);
  });
});

describe('sessionRepository.listCompletedByUser', () => {
  it('returns one page of the completed sessions of that user only, newest first', async () => {
    const completed: TrainingSession = {
      ...storedSession,
      status: 'completed',
      correctCount: 2,
      score: 67,
      completedAt: new Date('2026-12-01T09:10:00.000Z'),
    };
    sessionFindMany.mockResolvedValue([completed]);
    sessionCount.mockResolvedValue(1);

    await expect(repository.listCompletedByUser(userId, { limit: 20, offset: 0 })).resolves.toEqual(
      {
        items: [completed],
        total: 1,
      },
    );
    expect(sessionFindMany).toHaveBeenCalledExactlyOnceWith({
      where: { userId, status: 'completed' },
      orderBy: [{ completedAt: 'desc' }, { id: 'desc' }],
      take: 20,
      skip: 0,
    });
    expect(sessionCount).toHaveBeenCalledExactlyOnceWith({
      where: { userId, status: 'completed' },
    });
  });
});
