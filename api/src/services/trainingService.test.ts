import type { Scenario } from '@prisma/client';
import { describe, expect, it, vi } from 'vitest';
import { ConflictError, UnauthorizedError, UnprocessableEntityError } from '../errors/index.js';
import {
  DuplicateAnswerError,
  SessionUserNotFoundError,
  type SessionRepository,
  type SessionWithItems,
} from '../repositories/sessionRepository.js';
import type { ScenarioSelector } from './scenarioSelector.js';
import { createTrainingService } from './trainingService.js';

const STARTED_AT = new Date('2026-11-15T10:00:00.000Z');
const COMPLETED_AT = new Date('2026-11-15T10:12:30.000Z');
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
  const findSessionWithItemOf = vi.fn<SessionRepository['findSessionWithItemOf']>(async () => null);
  const findSessionWithAnswers = vi.fn<SessionRepository['findSessionWithAnswers']>(
    async () => null,
  );
  const saveAnswer = vi.fn<SessionRepository['saveAnswer']>(async (input) => ({
    id: '20000000-0000-4000-8000-000000000001',
    sessionItemId: input.sessionItemId,
    verdict: input.verdict,
    flaggedIndicators: input.flaggedIndicators,
    isCorrect: input.isCorrect,
    pointsAwarded: input.pointsAwarded,
    answeredAt: STARTED_AT,
  }));
  const markCompleted = vi.fn<SessionRepository['markCompleted']>(async () => true);
  const service = createTrainingService({
    selector: { select },
    sessions: {
      createSession,
      findSessionWithItemOf,
      findSessionWithAnswers,
      saveAnswer,
      markCompleted,
    },
    now: () => COMPLETED_AT,
  });
  return {
    service,
    select,
    createSession,
    findSessionWithItemOf,
    findSessionWithAnswers,
    saveAnswer,
    markCompleted,
  };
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

  it('answers 401 when the account of the token no longer exists', async () => {
    const { service, createSession } = setup();
    const missingUser = new SessionUserNotFoundError(USER_ID);
    createSession.mockRejectedValue(missingUser);

    const attempt = service.startSession(USER_ID);

    await expect(attempt).rejects.toBeInstanceOf(UnauthorizedError);
    await expect(attempt).rejects.toMatchObject({ status: 401, cause: missingUser });
  });

  it('lets other errors of the repository reach the caller unchanged', async () => {
    const { service, createSession } = setup();
    const databaseError = new Error('Connection lost');
    createSession.mockRejectedValue(databaseError);

    await expect(service.startSession(USER_ID)).rejects.toBe(databaseError);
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
    // Like the real repository: only the item of the asked scenario, if the session has it.
    context.findSessionWithItemOf.mockImplementation(async (_sessionId, scenarioId) => ({
      ...session,
      items: session.items.filter((item) => item.scenarioId === scenarioId),
    }));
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
    const { service, saveAnswer, findSessionWithItemOf } = setupWithSession();

    const feedback = await service.submitAnswer(USER_ID, SESSION_ID, {
      scenarioId: FIRST_ID,
      verdict: 'phishing',
      flaggedIndicators: ['urgent_language'],
    });

    expect(findSessionWithItemOf).toHaveBeenCalledExactlyOnceWith(SESSION_ID, FIRST_ID);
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

describe('trainingService.completeSession', () => {
  const OTHER_USER_ID = 'a1b2c3d4-0000-4000-8000-00000000000a';

  /**
   * A service whose repository holds one session of `USER_ID` with one item per entry:
   * `true` a correct answer, `false` a wrong answer, `null` no answer yet.
   */
  function setupWithAnswers(
    answers: Array<boolean | null>,
    change: (session: SessionWithItems) => void = () => undefined,
  ) {
    const context = setup();
    const scenarioIds = answers.map(
      (_, index) => `00000000-0000-4000-8000-${String(index + 1).padStart(12, '0')}`,
    );
    const session = storedSession(USER_ID, scenarioIds);
    answers.forEach((isCorrect, index) => {
      const item = session.items[index];
      if (!item || isCorrect === null) return;
      item.answer = {
        id: `20000000-0000-4000-8000-${String(index + 1).padStart(12, '0')}`,
        sessionItemId: item.id,
        verdict: isCorrect ? 'phishing' : 'legitimate',
        flaggedIndicators: [],
        isCorrect,
        pointsAwarded: isCorrect ? 1 : 0,
        answeredAt: STARTED_AT,
      };
    });
    if (answers.some((isCorrect) => isCorrect !== null)) session.status = 'in_progress';
    change(session);
    context.findSessionWithAnswers.mockResolvedValue(session);
    return { ...context, session };
  }

  it('AC-11.1 scores a fully answered session, stores the result and returns it', async () => {
    const { service, markCompleted, findSessionWithAnswers } = setupWithAnswers([
      true,
      false,
      true,
    ]);

    const result = await service.completeSession(USER_ID, SESSION_ID);

    expect(findSessionWithAnswers).toHaveBeenCalledExactlyOnceWith(SESSION_ID);
    expect(result).toEqual({
      sessionId: SESSION_ID,
      completedAt: '2026-11-15T10:12:30.000Z',
      totalScenarios: 3,
      correctCount: 2,
      score: 67,
    });
    expect(markCompleted).toHaveBeenCalledExactlyOnceWith(SESSION_ID, 2, 67, COMPLETED_AT);
  });

  it.each([
    ['0 of 3', [false, false, false], 0, 0],
    ['1 of 3', [true, false, false], 1, 33],
    ['2 of 3', [true, true, false], 2, 67],
    ['3 of 3', [true, true, true], 3, 100],
    ['1 of 8', [true, false, false, false, false, false, false, false], 1, 13],
    ['7 of 8', [true, true, true, true, true, true, true, false], 7, 88],
  ])('AC-11.2 stores the half-up score for %s', async (_name, answers, correctCount, score) => {
    const { service, markCompleted } = setupWithAnswers(answers);

    const result = await service.completeSession(USER_ID, SESSION_ID);

    expect(result).toMatchObject({ totalScenarios: answers.length, correctCount, score });
    expect(markCompleted).toHaveBeenCalledExactlyOnceWith(
      SESSION_ID,
      correctCount,
      score,
      COMPLETED_AT,
    );
  });

  it('AC-11.3 answers 409 while a scenario is unanswered and stores nothing', async () => {
    const { service, markCompleted, session } = setupWithAnswers([true, null, true]);

    await expect(service.completeSession(USER_ID, SESSION_ID)).rejects.toMatchObject({
      status: 409,
      detail: 'This session cannot be completed because unanswered scenarios remain',
    });
    expect(markCompleted).not.toHaveBeenCalled();
    expect(session.status).toBe('in_progress');
  });

  it('AC-11.3 answers 409 for a session in the state created (nothing answered yet)', async () => {
    const { service, markCompleted, session } = setupWithAnswers([null, null, null]);

    await expect(service.completeSession(USER_ID, SESSION_ID)).rejects.toMatchObject({
      status: 409,
      detail: 'This session cannot be completed because unanswered scenarios remain',
    });
    expect(markCompleted).not.toHaveBeenCalled();
    expect(session.status).toBe('created');
  });

  it('AC-11.4 answers 409 for a completed session and leaves the stored result alone', async () => {
    const { service, markCompleted } = setupWithAnswers([true, true, false], (session) => {
      session.status = 'completed';
      session.correctCount = 2;
      session.score = 67;
      session.completedAt = STARTED_AT;
    });

    await expect(service.completeSession(USER_ID, SESSION_ID)).rejects.toMatchObject({
      status: 409,
      detail: 'This session has already been completed',
    });
    expect(markCompleted).not.toHaveBeenCalled();
  });

  it('AC-11.4 answers 409 when a simultaneous request completed the session first', async () => {
    const { service, markCompleted } = setupWithAnswers([true, true, true]);
    markCompleted.mockResolvedValue(false);

    await expect(service.completeSession(USER_ID, SESSION_ID)).rejects.toMatchObject({
      status: 409,
      detail: 'This session has already been completed',
    });
  });

  it('AC-11.5 answers 404 for a session that does not exist', async () => {
    const { service, markCompleted } = setup();

    await expect(service.completeSession(USER_ID, SESSION_ID)).rejects.toMatchObject({
      status: 404,
      detail: 'Session not found',
    });
    expect(markCompleted).not.toHaveBeenCalled();
  });

  it('AC-11.5 answers 403 for the session of another user and stores nothing', async () => {
    const { service, markCompleted } = setupWithAnswers([true, true, true]);

    await expect(service.completeSession(OTHER_USER_ID, SESSION_ID)).rejects.toMatchObject({
      status: 403,
    });
    expect(markCompleted).not.toHaveBeenCalled();
  });

  it('AC-11.5 checks the owner before the state: 403 for a completed or unfinished session', async () => {
    const completed = setupWithAnswers([true], (session) => {
      session.status = 'completed';
    });
    const unfinished = setupWithAnswers([true, null]);

    await expect(
      completed.service.completeSession(OTHER_USER_ID, SESSION_ID),
    ).rejects.toMatchObject({ status: 403 });
    await expect(
      unfinished.service.completeSession(OTHER_USER_ID, SESSION_ID),
    ).rejects.toMatchObject({ status: 403 });
  });

  it('AC-11.5 checks "completed" before "unanswered"', async () => {
    const { service } = setupWithAnswers([true, null], (session) => {
      session.status = 'completed';
    });

    await expect(service.completeSession(USER_ID, SESSION_ID)).rejects.toMatchObject({
      status: 409,
      detail: 'This session has already been completed',
    });
  });

  it('uses the clock of the running system when none is given', async () => {
    const context = setupWithAnswers([true]);
    const service = createTrainingService({
      selector: { select: context.select },
      sessions: {
        createSession: context.createSession,
        findSessionWithItemOf: context.findSessionWithItemOf,
        findSessionWithAnswers: context.findSessionWithAnswers,
        saveAnswer: context.saveAnswer,
        markCompleted: context.markCompleted,
      },
    });
    const before = Date.now();

    const result = await service.completeSession(USER_ID, SESSION_ID);

    const completedAt = Date.parse(result.completedAt);
    expect(completedAt).toBeGreaterThanOrEqual(before);
    expect(completedAt).toBeLessThanOrEqual(Date.now());
  });

  it('passes on an unexpected repository error unchanged', async () => {
    const { service, markCompleted } = setupWithAnswers([true]);
    const failure = new Error('connection lost');
    markCompleted.mockRejectedValue(failure);

    await expect(service.completeSession(USER_ID, SESSION_ID)).rejects.toBe(failure);
  });
});
