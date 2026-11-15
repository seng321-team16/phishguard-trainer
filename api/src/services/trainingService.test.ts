import type { Scenario } from '@prisma/client';
import { describe, expect, it, vi } from 'vitest';
import { ConflictError, UnprocessableEntityError } from '../errors/index.js';
import {
  DuplicateAnswerError,
  type SessionRepository,
  type SessionWithItems,
} from '../repositories/sessionRepository.js';
import type { ScenarioSelector } from './scenarioSelector.js';
import { createTrainingService } from './trainingService.js';

const STARTED_AT = new Date('2026-11-15T10:00:00.000Z');
const SESSION_ID = '0b9f6c1e-52a7-4c3d-8e1f-7a6b5c4d3e2f';
const USER_ID = '3f2b8c1e-6d4a-4b7e-9c1f-2a5d8e7b6c4d';
const IDS = [
  '00000000-0000-4000-8000-000000000003',
  '00000000-0000-4000-8000-000000000001',
  '00000000-0000-4000-8000-000000000002',
];

function makeScenario(id: string): Scenario {
  return {
    id,
    subject: `Subject ${id}`,
    senderName: 'Sender',
    senderAddress: 'sender@example.test',
    replyTo: null,
    body: 'Body',
    displayedLinks: [],
    isPhishing: true,
    indicators: ['urgent_language'],
    difficulty: 'hard',
    explanation: 'ANSWER-KEY-EXPLANATION',
    createdById: 'd2b7f4c1-9a3e-4c5d-a1f8-6b0e2c7d4a19',
    createdAt: STARTED_AT,
    updatedAt: STARTED_AT,
    deletedAt: null,
  };
}

/** What the repository returns: the session with full scenarios, answer key included. */
function storedSession(userId: string, scenarioIds: string[]): SessionWithItems {
  return {
    id: SESSION_ID,
    userId,
    status: 'created',
    scenarioCount: scenarioIds.length,
    correctCount: null,
    score: null,
    startedAt: STARTED_AT,
    completedAt: null,
    items: scenarioIds.map((scenarioId, index) => ({
      id: `10000000-0000-4000-8000-${String(index + 1).padStart(12, '0')}`,
      sessionId: SESSION_ID,
      scenarioId,
      position: index + 1,
      scenario: makeScenario(scenarioId),
      answer: null,
    })),
  };
}

function setup(selected: string[] = IDS) {
  const select = vi.fn<ScenarioSelector['select']>(async () => selected);
  const createSession = vi.fn<SessionRepository['createSession']>(async (userId, scenarioIds) =>
    storedSession(userId, scenarioIds),
  );
  const findSessionWithItems = vi.fn<SessionRepository['findSessionWithItems']>(async () => null);
  const saveAnswer = vi.fn<SessionRepository['saveAnswer']>(async (input) => ({
    id: '20000000-0000-4000-8000-000000000001',
    sessionItemId: input.sessionItemId,
    verdict: input.verdict,
    flaggedIndicators: input.flaggedIndicators,
    isCorrect: input.isCorrect,
    pointsAwarded: input.pointsAwarded,
    answeredAt: STARTED_AT,
  }));
  const service = createTrainingService({
    selector: { select },
    sessions: { createSession, findSessionWithItems, saveAnswer },
  });
  return { service, select, createSession, findSessionWithItems, saveAnswer };
}

describe('trainingService.startSession', () => {
  it('stores a session for the caller with the selected scenarios in the selected order', async () => {
    const { service, createSession } = setup();

    const session = await service.startSession(USER_ID);

    expect(createSession).toHaveBeenCalledExactlyOnceWith(USER_ID, IDS);
    expect(session.id).toBe(SESSION_ID);
    expect(session.startedAt).toBe('2026-11-15T10:00:00.000Z');
    expect(session.scenarios.map((scenario) => scenario.id)).toEqual(IDS);
  });

  it('leaves the count to the selector when none is given (default 10)', async () => {
    const { service, select } = setup();

    await service.startSession(USER_ID);

    expect(select).toHaveBeenCalledExactlyOnceWith({ count: undefined, difficulty: undefined });
  });

  it('passes the requested count and difficulty to the selector', async () => {
    const { service, select } = setup();

    await service.startSession(USER_ID, { scenarioCount: 3, difficulty: 'hard' });

    expect(select).toHaveBeenCalledExactlyOnceWith({ count: 3, difficulty: 'hard' });
  });

  it('returns the scenarios without the answer key (AC-08.4)', async () => {
    const { service } = setup();

    const session = await service.startSession(USER_ID);

    expect(Object.keys(session).sort()).toEqual(['id', 'scenarios', 'startedAt']);
    expect(JSON.stringify(session)).not.toMatch(
      /isPhishing|indicators|explanation|ANSWER-KEY|urgent_language|difficulty|userId/,
    );
  });

  it('creates no session when the selection fails with 422 (AC-08.5)', async () => {
    const { service, select, createSession } = setup();
    select.mockRejectedValue(new UnprocessableEntityError('Not enough scenarios'));

    await expect(service.startSession(USER_ID, { scenarioCount: 20 })).rejects.toBeInstanceOf(
      UnprocessableEntityError,
    );
    expect(createSession).not.toHaveBeenCalled();
  });
});

describe('trainingService.submitAnswer', () => {
  const OTHER_USER_ID = 'a1b2c3d4-0000-4000-8000-00000000000a';
  const FOREIGN_SCENARIO_ID = '00000000-0000-4000-8000-000000000099';
  const [FIRST_ID, SECOND_ID] = IDS as [string, string, string];

  /** A service whose repository holds one session of `USER_ID` with the three scenarios. */
  function setupWithSession(change: (session: SessionWithItems) => void = () => undefined) {
    const context = setup();
    const session = storedSession(USER_ID, IDS);
    change(session);
    context.findSessionWithItems.mockResolvedValue(session);
    return { ...context, session };
  }

  function answerOf(session: SessionWithItems, index: number) {
    const item = session.items[index];
    if (!item) throw new Error(`No item ${index}`);
    item.answer = {
      id: '20000000-0000-4000-8000-000000000009',
      sessionItemId: item.id,
      verdict: 'legitimate',
      flaggedIndicators: [],
      isCorrect: false,
      pointsAwarded: 0,
      answeredAt: STARTED_AT,
    };
  }

  it('AC-10.1 stores a correct verdict and returns the feedback with the answer key', async () => {
    const { service, saveAnswer, findSessionWithItems } = setupWithSession();

    const feedback = await service.submitAnswer(USER_ID, SESSION_ID, {
      scenarioId: FIRST_ID,
      verdict: 'phishing',
      flaggedIndicators: ['urgent_language'],
    });

    expect(findSessionWithItems).toHaveBeenCalledExactlyOnceWith(SESSION_ID);
    expect(feedback).toEqual({
      correct: true,
      correctVerdict: 'phishing',
      correctIndicators: ['urgent_language'],
      missedIndicators: [],
      explanation: 'ANSWER-KEY-EXPLANATION',
      pointsAwarded: 1,
    });
    expect(saveAnswer).toHaveBeenCalledExactlyOnceWith({
      sessionId: SESSION_ID,
      sessionItemId: '10000000-0000-4000-8000-000000000001',
      verdict: 'phishing',
      flaggedIndicators: ['urgent_language'],
      isCorrect: true,
      pointsAwarded: 1,
    });
  });

  it('AC-10.1 stores a wrong verdict without indicators and reports what was missed', async () => {
    const { service, saveAnswer } = setupWithSession();

    const feedback = await service.submitAnswer(USER_ID, SESSION_ID, {
      scenarioId: SECOND_ID,
      verdict: 'legitimate',
    });

    expect(feedback).toMatchObject({
      correct: false,
      correctVerdict: 'phishing',
      missedIndicators: ['urgent_language'],
      pointsAwarded: 0,
    });
    expect(saveAnswer).toHaveBeenCalledExactlyOnceWith({
      sessionId: SESSION_ID,
      sessionItemId: '10000000-0000-4000-8000-000000000002',
      verdict: 'legitimate',
      flaggedIndicators: [],
      isCorrect: false,
      pointsAwarded: 0,
    });
  });

  it('AC-10.4 answers 404 for a session that does not exist and stores nothing', async () => {
    const { service, saveAnswer } = setup();

    await expect(
      service.submitAnswer(USER_ID, SESSION_ID, { scenarioId: FIRST_ID, verdict: 'phishing' }),
    ).rejects.toMatchObject({ status: 404, detail: 'Session not found' });
    expect(saveAnswer).not.toHaveBeenCalled();
  });

  it('AC-10.3 answers 403 for the session of another user and stores nothing', async () => {
    const { service, saveAnswer } = setupWithSession();

    await expect(
      service.submitAnswer(OTHER_USER_ID, SESSION_ID, {
        scenarioId: FIRST_ID,
        verdict: 'phishing',
      }),
    ).rejects.toMatchObject({ status: 403 });
    expect(saveAnswer).not.toHaveBeenCalled();
  });

  it('AC-10.5 answers 409 for a completed session and stores nothing', async () => {
    const { service, saveAnswer } = setupWithSession((session) => {
      session.status = 'completed';
    });

    await expect(
      service.submitAnswer(USER_ID, SESSION_ID, { scenarioId: FIRST_ID, verdict: 'phishing' }),
    ).rejects.toMatchObject({ status: 409, detail: 'This session has already been completed' });
    expect(saveAnswer).not.toHaveBeenCalled();
  });

  it('AC-10.4 answers 404 for a scenario that is not part of the session', async () => {
    const { service, saveAnswer } = setupWithSession();

    await expect(
      service.submitAnswer(USER_ID, SESSION_ID, {
        scenarioId: FOREIGN_SCENARIO_ID,
        verdict: 'phishing',
      }),
    ).rejects.toMatchObject({ status: 404, detail: 'This scenario is not part of the session' });
    expect(saveAnswer).not.toHaveBeenCalled();
  });

  it('AC-10.2 answers 409 for a scenario that already has an answer and keeps the first', async () => {
    const { service, saveAnswer } = setupWithSession((session) => answerOf(session, 0));

    await expect(
      service.submitAnswer(USER_ID, SESSION_ID, { scenarioId: FIRST_ID, verdict: 'phishing' }),
    ).rejects.toMatchObject({ status: 409, detail: 'This scenario has already been answered' });
    expect(saveAnswer).not.toHaveBeenCalled();
  });

  it('AC-10.2 answers 409 when the database rejects a simultaneous second answer', async () => {
    const { service, saveAnswer } = setupWithSession();
    saveAnswer.mockRejectedValue(new DuplicateAnswerError('10000000-0000-4000-8000-000000000001'));

    await expect(
      service.submitAnswer(USER_ID, SESSION_ID, { scenarioId: FIRST_ID, verdict: 'phishing' }),
    ).rejects.toBeInstanceOf(ConflictError);
  });

  it('passes on an unexpected repository error unchanged', async () => {
    const { service, saveAnswer } = setupWithSession();
    const failure = new Error('connection lost');
    saveAnswer.mockRejectedValue(failure);

    await expect(
      service.submitAnswer(USER_ID, SESSION_ID, { scenarioId: FIRST_ID, verdict: 'phishing' }),
    ).rejects.toBe(failure);
  });

  it('checks the owner before the state: another user gets 403 for a completed session', async () => {
    const { service } = setupWithSession((session) => {
      session.status = 'completed';
    });

    await expect(
      service.submitAnswer(OTHER_USER_ID, SESSION_ID, {
        scenarioId: FIRST_ID,
        verdict: 'phishing',
      }),
    ).rejects.toMatchObject({ status: 403 });
  });

  it('checks the state before the scenario: a completed session gives 409 for an unknown scenario', async () => {
    const { service } = setupWithSession((session) => {
      session.status = 'completed';
    });

    await expect(
      service.submitAnswer(USER_ID, SESSION_ID, {
        scenarioId: FOREIGN_SCENARIO_ID,
        verdict: 'phishing',
      }),
    ).rejects.toMatchObject({ status: 409 });
  });

  it('accepts further answers while the session is in progress', async () => {
    const { service, saveAnswer } = setupWithSession((session) => {
      session.status = 'in_progress';
      answerOf(session, 0);
    });

    const feedback = await service.submitAnswer(USER_ID, SESSION_ID, {
      scenarioId: SECOND_ID,
      verdict: 'phishing',
    });

    expect(feedback.correct).toBe(true);
    expect(saveAnswer).toHaveBeenCalledOnce();
  });
});
