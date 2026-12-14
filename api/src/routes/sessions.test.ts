import type { Difficulty, Scenario } from '@prisma/client';
import { Router } from 'express';
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../app.js';
import { createRequireAuth } from '../middleware/requireAuth.js';
import type { ScenarioRepository } from '../repositories/scenarioRepository.js';
import {
  DuplicateAnswerError,
  type SessionRepository,
  type SessionWithItems,
} from '../repositories/sessionRepository.js';
import { createScenarioSelector, createSeededRandom } from '../services/scenarioSelector.js';
import { createTokenService } from '../services/tokenService.js';
import { createTrainingService } from '../services/trainingService.js';
import { v1Router } from './index.js';
import { createSessionsRouter } from './sessions.js';

const LEARNER_ID = '3f2b8c1e-6d4a-4b7e-9c1f-2a5d8e7b6c4d';
const ADMIN_ID = 'd2b7f4c1-9a3e-4c5d-a1f8-6b0e2c7d4a19';
const SESSION_ID = '0b9f6c1e-52a7-4c3d-8e1f-7a6b5c4d3e2f';
const STARTED_AT = new Date('2026-11-15T10:00:00.000Z');
const COMPLETED_AT = new Date('2026-11-15T10:12:30.000Z');
const DIFFICULTIES: Difficulty[] = ['easy', 'medium', 'hard'];

/** A library like the seed data: 30 scenarios, 10 of each difficulty, answer key included. */
const LIBRARY: Scenario[] = Array.from({ length: 30 }, (_, i) => {
  const n = i + 1;
  const isPhishing = n % 5 < 3;
  return {
    id: `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`,
    subject: `Subject ${n}`,
    senderName: `Sender ${n}`,
    senderAddress: `sender${n}@example.test`,
    replyTo: n % 4 === 0 ? `reply${n}@example.org` : null,
    body: `Body of message ${n}`,
    displayedLinks: isPhishing
      ? [{ label: 'Open the portal', target: `http://portal${n}.example.test/login` }]
      : [],
    isPhishing,
    indicators: isPhishing ? ['urgent_language', 'suspicious_link'] : [],
    difficulty: DIFFICULTIES[i % 3] as Difficulty,
    explanation: `ANSWER-KEY-EXPLANATION ${n}`,
    createdById: ADMIN_ID,
    createdAt: STARTED_AT,
    updatedAt: STARTED_AT,
    deletedAt: null,
  };
});

// The repositories are faked: no database is involved in these tests.
const listSelectableIds = vi.fn<ScenarioRepository['listSelectableIds']>();
const createSession = vi.fn<SessionRepository['createSession']>();
const findSessionWithItemOf = vi.fn<SessionRepository['findSessionWithItemOf']>();
const findSessionWithAnswers = vi.fn<SessionRepository['findSessionWithAnswers']>();
const saveAnswer = vi.fn<SessionRepository['saveAnswer']>();
const markCompleted = vi.fn<SessionRepository['markCompleted']>();
/** The sessions the fake repository holds, by id. */
const stored = new Map<string, SessionWithItems>();

const tokens = createTokenService({ secret: 'unit-test-secret-not-used-anywhere-else' });
const learnerToken = tokens.issue({ id: LEARNER_ID, role: 'learner' }).accessToken;
const adminToken = tokens.issue({ id: ADMIN_ID, role: 'admin' }).accessToken;

/** The real route, controller, service, selector and mappers behind the real contract validator. */
function buildApp(seed = 2026) {
  const service = createTrainingService({
    selector: createScenarioSelector({ listSelectableIds }, createSeededRandom(seed)),
    sessions: {
      createSession,
      findSessionWithItemOf,
      findSessionWithAnswers,
      saveAnswer,
      markCompleted,
    },
    now: () => COMPLETED_AT,
  });
  const router = Router();
  router.use(createSessionsRouter(service, createRequireAuth(tokens)));
  // validateResponses: a response that does not match the contract fails the test with 500.
  return createApp({ router, logger: { error: vi.fn() }, validateResponses: true });
}

let app = buildApp();

beforeEach(() => {
  app = buildApp();
  listSelectableIds.mockReset().mockImplementation(async (difficulty) =>
    LIBRARY.filter((scenario) => difficulty === undefined || scenario.difficulty === difficulty)
      .map((scenario) => scenario.id)
      .sort(),
  );
  createSession.mockReset().mockImplementation(async (userId, scenarioIds) => {
    const session: SessionWithItems = {
      id: SESSION_ID,
      userId,
      status: 'created',
      scenarioCount: scenarioIds.length,
      correctCount: null,
      score: null,
      startedAt: STARTED_AT,
      completedAt: null,
      items: scenarioIds.map((scenarioId, index) => {
        const scenario = LIBRARY.find((candidate) => candidate.id === scenarioId);
        if (!scenario) throw new Error(`Unknown scenario ${scenarioId}`);
        return {
          id: `10000000-0000-4000-8000-${String(index + 1).padStart(12, '0')}`,
          sessionId: SESSION_ID,
          scenarioId,
          position: index + 1,
          scenario,
          answer: null,
        };
      }),
    };
    stored.set(session.id, session);
    return session;
  });
  stored.clear();
  // Like the real repository: only the item of the asked scenario, if the session has it.
  findSessionWithItemOf.mockReset().mockImplementation(async (sessionId, scenarioId) => {
    const session = stored.get(sessionId);
    if (!session) return null;
    return { ...session, items: session.items.filter((item) => item.scenarioId === scenarioId) };
  });
  findSessionWithAnswers
    .mockReset()
    .mockImplementation(async (sessionId) => stored.get(sessionId) ?? null);
  // Like the real repository: one answer per item, and the first answer starts the session.
  saveAnswer.mockReset().mockImplementation(async ({ sessionId, sessionItemId, ...result }) => {
    const session = stored.get(sessionId);
    const item = session?.items.find((candidate) => candidate.id === sessionItemId);
    if (!session || !item) throw new Error(`Unknown session item ${sessionItemId}`);
    if (item.answer) throw new DuplicateAnswerError(sessionItemId);
    item.answer = {
      id: `20000000-0000-4000-8000-${String(item.position).padStart(12, '0')}`,
      sessionItemId,
      ...result,
      answeredAt: STARTED_AT,
    };
    if (session.status === 'created') session.status = 'in_progress';
    return item.answer;
  });
  // Like the real repository: a guarded update that changes a session once.
  markCompleted.mockReset().mockImplementation(async (sessionId, correctCount, score, now) => {
    const session = stored.get(sessionId);
    if (!session || session.status === 'completed') return false;
    session.status = 'completed';
    session.correctCount = correctCount;
    session.score = score;
    session.completedAt = now;
    return true;
  });
});

interface SessionBody {
  id: string;
  startedAt: string;
  scenarios: Array<Record<string, unknown> & { id: string }>;
}

/** `token: null` sends the request without an Authorization header. */
function start(body?: unknown, token: string | null = learnerToken, target = app) {
  const pending = request(target).post('/api/v1/sessions');
  if (token !== null) void pending.set('Authorization', `Bearer ${token}`);
  return body === undefined ? pending : pending.send(body as object);
}

describe('POST /api/v1/sessions', () => {
  it('answers 201 with a session of 10 different scenarios when no body is sent (AC-08.1)', async () => {
    const response = await start();

    expect(response.status).toBe(201);
    expect(response.headers['content-type']).toMatch(/application\/json/);
    const session = response.body as SessionBody;
    expect(Object.keys(session).sort()).toEqual(['id', 'scenarios', 'startedAt']);
    expect(session.id).toBe(SESSION_ID);
    expect(session.startedAt).toBe('2026-11-15T10:00:00.000Z');
    expect(session.scenarios).toHaveLength(10);
    expect(new Set(session.scenarios.map((scenario) => scenario.id)).size).toBe(10);
  });

  it('answers 201 with 10 scenarios for an empty JSON object', async () => {
    const response = await start({});

    expect(response.status).toBe(201);
    expect((response.body as SessionBody).scenarios).toHaveLength(10);
  });

  it.each([1, 5, 20])('returns exactly %i scenarios when asked for (AC-08.2)', async (count) => {
    const response = await start({ scenarioCount: count });

    expect(response.status).toBe(201);
    expect((response.body as SessionBody).scenarios).toHaveLength(count);
  });

  it('stores the session for the user of the token, with the returned scenarios in order', async () => {
    const response = await start({ scenarioCount: 4 });

    expect(createSession).toHaveBeenCalledOnce();
    const [userId, scenarioIds] = createSession.mock.calls[0] ?? [];
    expect(userId).toBe(LEARNER_ID);
    expect((response.body as SessionBody).scenarios.map((scenario) => scenario.id)).toEqual(
      scenarioIds,
    );
  });

  it('returns no answer-key field in any scenario (AC-08.4, FR-31)', async () => {
    const response = await start({ scenarioCount: 20 });

    expect(response.status).toBe(201);
    const allowed = new Set([
      'id',
      'subject',
      'senderName',
      'senderAddress',
      'replyTo',
      'body',
      'displayedLinks',
    ]);
    for (const scenario of (response.body as SessionBody).scenarios) {
      expect(scenario).not.toHaveProperty('isPhishing');
      expect(scenario).not.toHaveProperty('indicators');
      expect(scenario).not.toHaveProperty('explanation');
      expect(Object.keys(scenario).filter((key) => !allowed.has(key))).toEqual([]);
    }
    // The raw text too: neither a field name nor a value of the answer key is in it.
    expect(response.text).not.toMatch(
      /isPhishing|indicators|explanation|ANSWER-KEY|urgent_language|suspicious_link|difficulty/,
    );
    expect(response.text).not.toContain(LEARNER_ID);
  });

  it('returns the public fields of each scenario', async () => {
    const response = await start({ scenarioCount: 20 });

    for (const scenario of (response.body as SessionBody).scenarios) {
      const stored = LIBRARY.find((candidate) => candidate.id === scenario.id);
      expect(scenario).toEqual({
        id: stored?.id,
        subject: stored?.subject,
        senderName: stored?.senderName,
        senderAddress: stored?.senderAddress,
        body: stored?.body,
        displayedLinks: stored?.displayedLinks,
        ...(stored?.replyTo ? { replyTo: stored.replyTo } : {}),
      });
    }
  });

  it('selects the same scenarios for the same seed and pool (AC-08.3)', async () => {
    const first = await start({ scenarioCount: 10 }, learnerToken, buildApp(7));
    const second = await start({ scenarioCount: 10 }, learnerToken, buildApp(7));

    const ids = (body: unknown) => (body as SessionBody).scenarios.map((scenario) => scenario.id);
    expect(ids(first.body)).toEqual(ids(second.body));
  });

  it('returns only scenarios of the requested difficulty', async () => {
    const response = await start({ scenarioCount: 10, difficulty: 'hard' });

    expect(response.status).toBe(201);
    expect(listSelectableIds).toHaveBeenCalledExactlyOnceWith('hard');
    for (const scenario of (response.body as SessionBody).scenarios) {
      expect(LIBRARY.find((candidate) => candidate.id === scenario.id)?.difficulty).toBe('hard');
    }
  });

  it('lets an admin start a session too', async () => {
    const response = await start(undefined, adminToken);

    expect(response.status).toBe(201);
    expect(createSession.mock.calls[0]?.[0]).toBe(ADMIN_ID);
  });

  it.each([
    ['0', { scenarioCount: 0 }],
    ['21', { scenarioCount: 21 }],
    ['a number that is not whole', { scenarioCount: 2.5 }],
    ['a text', { scenarioCount: 'ten' }],
    ['an unknown difficulty', { difficulty: 'extreme' }],
    ['an unknown property', { scenarioCount: 5, userId: ADMIN_ID }],
  ])('answers 400 for %s and creates no session (AC-08.2)', async (_name, body) => {
    const response = await start(body);

    expect(response.status).toBe(400);
    expect(response.headers['content-type']).toMatch(/application\/problem\+json/);
    expect(listSelectableIds).not.toHaveBeenCalled();
    expect(createSession).not.toHaveBeenCalled();
  });

  it('names the invalid field in errors[] (D-12)', async () => {
    const response = await start({ scenarioCount: 21 });

    const { errors } = response.body as { errors: Array<{ field: string }> };
    expect(errors.map((error) => error.field)).toEqual(['scenarioCount']);
  });

  it('answers 422 and creates no session when the pool is too small (AC-08.5)', async () => {
    listSelectableIds.mockResolvedValue(LIBRARY.slice(0, 9).map((scenario) => scenario.id));

    const response = await start();

    expect(response.status).toBe(422);
    expect(response.headers['content-type']).toMatch(/application\/problem\+json/);
    expect(response.body).toEqual({
      type: 'about:blank',
      title: 'Unprocessable Content',
      status: 422,
      detail: 'Not enough scenarios are available for this request',
      instance: '/api/v1/sessions',
    });
    expect(createSession).not.toHaveBeenCalled();
  });

  it('answers 422 when the pool of the requested difficulty is too small (D-19)', async () => {
    const response = await start({ scenarioCount: 11, difficulty: 'easy' });

    expect(response.status).toBe(422);
    expect(createSession).not.toHaveBeenCalled();
  });

  it('answers 401 problem+json without a token and creates no session', async () => {
    const response = await start(undefined, null);

    expect(response.status).toBe(401);
    expect(response.headers['content-type']).toMatch(/application\/problem\+json/);
    expect(response.headers['www-authenticate']).toBe('Bearer');
    expect(listSelectableIds).not.toHaveBeenCalled();
    expect(createSession).not.toHaveBeenCalled();
  });

  it('answers 401 for a token signed with another secret', async () => {
    const forged = createTokenService({ secret: 'some-other-secret-value' }).issue({
      id: LEARNER_ID,
      role: 'learner',
    }).accessToken;

    const response = await start(undefined, forged);

    expect(response.status).toBe(401);
    expect(createSession).not.toHaveBeenCalled();
  });
});

describe('POST /api/v1/sessions/{sessionId}/answers', () => {
  const UNKNOWN_SESSION_ID = '9c8b7a6d-5e4f-4a3b-8c2d-1e0f9a8b7c6d';
  const PROBLEM = /application\/problem\+json/;

  /** Starts a session of 5 scenarios for the learner and returns it as the repository holds it. */
  async function startedSession(): Promise<SessionWithItems> {
    const response = await start({ scenarioCount: 5 });
    expect(response.status).toBe(201);
    const session = stored.get(SESSION_ID);
    if (!session) throw new Error('The session was not stored');
    return session;
  }

  function scenarioAt(session: SessionWithItems, index: number): Scenario {
    const item = session.items[index];
    if (!item) throw new Error(`No item ${index}`);
    return item.scenario;
  }

  /** A scenario of the session with the wanted answer key. */
  function pick(session: SessionWithItems, isPhishing: boolean): Scenario {
    const item = session.items.find((candidate) => candidate.scenario.isPhishing === isPhishing);
    if (!item) throw new Error(`The session has no scenario with isPhishing=${isPhishing}`);
    return item.scenario;
  }

  function answer(
    body: unknown,
    token: string | null = learnerToken,
    sessionId: string = SESSION_ID,
  ) {
    const pending = request(app).post(`/api/v1/sessions/${sessionId}/answers`);
    if (token !== null) void pending.set('Authorization', `Bearer ${token}`);
    return pending.send(body as object);
  }

  it('AC-10.1 answers 200 with the feedback for a correct verdict with ticked indicators', async () => {
    const scenario = pick(await startedSession(), true);

    const response = await answer({
      scenarioId: scenario.id,
      verdict: 'phishing',
      flaggedIndicators: ['urgent_language', 'generic_greeting'],
    });

    expect(response.status).toBe(200);
    expect(response.headers['content-type']).toMatch(/application\/json/);
    expect(response.body).toEqual({
      correct: true,
      correctVerdict: 'phishing',
      correctIndicators: ['urgent_language', 'suspicious_link'],
      missedIndicators: ['suspicious_link'],
      explanation: scenario.explanation,
      pointsAwarded: 1,
    });
  });

  it('AC-10.1 answers 200 with the feedback for a wrong verdict without indicators', async () => {
    const scenario = pick(await startedSession(), true);

    const response = await answer({ scenarioId: scenario.id, verdict: 'legitimate' });

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      correct: false,
      correctVerdict: 'phishing',
      correctIndicators: ['urgent_language', 'suspicious_link'],
      missedIndicators: ['urgent_language', 'suspicious_link'],
      explanation: scenario.explanation,
      pointsAwarded: 0,
    });
  });

  it('AC-10.1 answers 200 for a legitimate scenario: nothing to miss', async () => {
    const scenario = pick(await startedSession(), false);

    const response = await answer({ scenarioId: scenario.id, verdict: 'legitimate' });

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      correct: true,
      correctVerdict: 'legitimate',
      correctIndicators: [],
      missedIndicators: [],
      explanation: scenario.explanation,
      pointsAwarded: 1,
    });
  });

  it('stores the answer with the result calculated on the server and starts the session', async () => {
    const session = await startedSession();
    const scenario = pick(session, true);

    await answer({
      scenarioId: scenario.id,
      verdict: 'legitimate',
      flaggedIndicators: ['urgent_language'],
    });

    const item = session.items.find((candidate) => candidate.scenarioId === scenario.id);
    expect(saveAnswer).toHaveBeenCalledExactlyOnceWith({
      sessionId: SESSION_ID,
      sessionItemId: item?.id,
      verdict: 'legitimate',
      flaggedIndicators: ['urgent_language'],
      isCorrect: false,
      pointsAwarded: 0,
    });
    expect(session.status).toBe('in_progress');
  });

  it('accepts one answer for every scenario of the session', async () => {
    const session = await startedSession();

    for (const item of session.items) {
      const response = await answer({ scenarioId: item.scenarioId, verdict: 'phishing' });
      expect(response.status).toBe(200);
    }
    expect(saveAnswer).toHaveBeenCalledTimes(5);
  });

  it('AC-10.2 answers 409 for a second verdict and keeps the first answer', async () => {
    const session = await startedSession();
    const scenario = pick(session, true);
    await answer({ scenarioId: scenario.id, verdict: 'legitimate' });

    const response = await answer({ scenarioId: scenario.id, verdict: 'phishing' });

    expect(response.status).toBe(409);
    expect(response.headers['content-type']).toMatch(PROBLEM);
    expect(response.body).toEqual({
      type: 'about:blank',
      title: 'Conflict',
      status: 409,
      detail: 'This scenario has already been answered',
      instance: `/api/v1/sessions/${SESSION_ID}/answers`,
    });
    expect(saveAnswer).toHaveBeenCalledOnce();
    const item = session.items.find((candidate) => candidate.scenarioId === scenario.id);
    expect(item?.answer?.verdict).toBe('legitimate');
    // The refusal does not repeat the answer key.
    expect(response.text).not.toMatch(/ANSWER-KEY|correctVerdict|urgent_language/);
  });

  it('AC-10.2 answers 409 when the database rejects a simultaneous second answer', async () => {
    const scenario = scenarioAt(await startedSession(), 0);
    saveAnswer.mockRejectedValueOnce(new DuplicateAnswerError('item'));

    const response = await answer({ scenarioId: scenario.id, verdict: 'phishing' });

    expect(response.status).toBe(409);
    expect(response.headers['content-type']).toMatch(PROBLEM);
  });

  it('AC-10.3 answers 403 for the session of another user and stores nothing', async () => {
    const scenario = scenarioAt(await startedSession(), 0);

    const response = await answer({ scenarioId: scenario.id, verdict: 'phishing' }, adminToken);

    expect(response.status).toBe(403);
    expect(response.headers['content-type']).toMatch(PROBLEM);
    expect(response.body).toEqual({
      type: 'about:blank',
      title: 'Forbidden',
      status: 403,
      detail: 'You are not allowed to do this',
      instance: `/api/v1/sessions/${SESSION_ID}/answers`,
    });
    expect(saveAnswer).not.toHaveBeenCalled();
    expect(response.text).not.toMatch(/ANSWER-KEY|correctVerdict|urgent_language/);
  });

  it('AC-10.4 answers 404 for a session that does not exist', async () => {
    const scenario = scenarioAt(await startedSession(), 0);

    const response = await answer(
      { scenarioId: scenario.id, verdict: 'phishing' },
      learnerToken,
      UNKNOWN_SESSION_ID,
    );

    expect(response.status).toBe(404);
    expect(response.headers['content-type']).toMatch(PROBLEM);
    expect(response.body).toMatchObject({ title: 'Not Found', status: 404 });
    expect(saveAnswer).not.toHaveBeenCalled();
  });

  it('AC-10.4 answers 404 for a scenario of the library that is not part of the session', async () => {
    const session = await startedSession();
    const inSession = new Set(session.items.map((item) => item.scenarioId));
    const outside = LIBRARY.find((scenario) => !inSession.has(scenario.id));

    const response = await answer({ scenarioId: outside?.id, verdict: 'phishing' });

    expect(response.status).toBe(404);
    expect(response.headers['content-type']).toMatch(PROBLEM);
    expect(response.body).toMatchObject({
      title: 'Not Found',
      status: 404,
      detail: 'This scenario is not part of the session',
    });
    expect(saveAnswer).not.toHaveBeenCalled();
    expect(response.text).not.toMatch(/ANSWER-KEY|correctVerdict|urgent_language/);
  });

  it('AC-10.5 answers 409 for a completed session and stores nothing', async () => {
    const session = await startedSession();
    session.status = 'completed';

    const response = await answer({ scenarioId: scenarioAt(session, 0).id, verdict: 'phishing' });

    expect(response.status).toBe(409);
    expect(response.headers['content-type']).toMatch(PROBLEM);
    expect(response.body).toMatchObject({
      title: 'Conflict',
      status: 409,
      detail: 'This session has already been completed',
    });
    expect(saveAnswer).not.toHaveBeenCalled();
  });

  it.each([
    ['no verdict', (id: string) => ({ scenarioId: id })],
    ['no scenario', () => ({ verdict: 'phishing' })],
    ['an unknown verdict', (id: string) => ({ scenarioId: id, verdict: 'spam' })],
    ['a scenario id that is no UUID', () => ({ scenarioId: '42', verdict: 'phishing' })],
    [
      'an unknown indicator',
      (id: string) => ({ scenarioId: id, verdict: 'phishing', flaggedIndicators: ['bad_logo'] }),
    ],
    [
      'a repeated indicator',
      (id: string) => ({
        scenarioId: id,
        verdict: 'phishing',
        flaggedIndicators: ['urgent_language', 'urgent_language'],
      }),
    ],
    [
      'a result sent by the client',
      (id: string) => ({ scenarioId: id, verdict: 'phishing', isCorrect: true, pointsAwarded: 5 }),
    ],
  ])('answers 400 for %s before the session is read', async (_name, body) => {
    const scenario = scenarioAt(await startedSession(), 0);

    const response = await answer(body(scenario.id));

    expect(response.status).toBe(400);
    expect(response.headers['content-type']).toMatch(PROBLEM);
    expect(findSessionWithItemOf).not.toHaveBeenCalled();
    expect(saveAnswer).not.toHaveBeenCalled();
  });

  it('answers 400 for a session id that is no UUID', async () => {
    const response = await answer(
      { scenarioId: LIBRARY[0]?.id, verdict: 'phishing' },
      learnerToken,
      'not-a-uuid',
    );

    expect(response.status).toBe(400);
    expect(findSessionWithItemOf).not.toHaveBeenCalled();
  });

  it('answers 401 problem+json without a token and reads nothing', async () => {
    const scenario = scenarioAt(await startedSession(), 0);

    const response = await answer({ scenarioId: scenario.id, verdict: 'phishing' }, null);

    expect(response.status).toBe(401);
    expect(response.headers['content-type']).toMatch(PROBLEM);
    expect(findSessionWithItemOf).not.toHaveBeenCalled();
    expect(saveAnswer).not.toHaveBeenCalled();
  });
});

describe('POST /api/v1/sessions/{sessionId}/complete', () => {
  const UNKNOWN_SESSION_ID = '9c8b7a6d-5e4f-4a3b-8c2d-1e0f9a8b7c6d';
  const PROBLEM = /application\/problem\+json/;
  const INSTANCE = `/api/v1/sessions/${SESSION_ID}/complete`;

  function post(path: string, token: string | null, body?: object) {
    const pending = request(app).post(path);
    if (token !== null) void pending.set('Authorization', `Bearer ${token}`);
    return body === undefined ? pending : pending.send(body);
  }

  function complete(token: string | null = learnerToken, sessionId: string = SESSION_ID) {
    return post(`/api/v1/sessions/${sessionId}/complete`, token);
  }

  /**
   * Starts a session of `count` scenarios for the learner and answers the first `answered` of
   * them through the API; the first `correct` answers are right, the others wrong.
   */
  async function sessionWithAnswers(
    count: number,
    answered: number,
    correct: number,
  ): Promise<SessionWithItems> {
    const response = await start({ scenarioCount: count });
    expect(response.status).toBe(201);
    const session = stored.get(SESSION_ID);
    if (!session) throw new Error('The session was not stored');
    for (const [index, item] of session.items.slice(0, answered).entries()) {
      const right = item.scenario.isPhishing ? 'phishing' : 'legitimate';
      const wrong = item.scenario.isPhishing ? 'legitimate' : 'phishing';
      const feedback = await post(`/api/v1/sessions/${SESSION_ID}/answers`, learnerToken, {
        scenarioId: item.scenarioId,
        verdict: index < correct ? right : wrong,
      });
      expect(feedback.status).toBe(200);
    }
    return session;
  }

  it('AC-11.1 answers 200 with the result and stores it', async () => {
    const session = await sessionWithAnswers(3, 3, 2);

    const response = await complete();

    expect(response.status).toBe(200);
    expect(response.headers['content-type']).toMatch(/application\/json/);
    expect(response.body).toEqual({
      sessionId: SESSION_ID,
      completedAt: '2026-11-15T10:12:30.000Z',
      totalScenarios: 3,
      correctCount: 2,
      score: 67,
    });
    expect(markCompleted).toHaveBeenCalledExactlyOnceWith(SESSION_ID, 2, 67, COMPLETED_AT);
    expect(session).toMatchObject({
      status: 'completed',
      correctCount: 2,
      score: 67,
      completedAt: COMPLETED_AT,
    });
  });

  it.each([
    [0, 3, 0],
    [1, 3, 33],
    [2, 3, 67],
    [3, 3, 100],
    [1, 8, 13],
    [7, 8, 88],
    [10, 10, 100],
  ])('AC-11.2 scores %i correct of %i as %i', async (correct, total, score) => {
    await sessionWithAnswers(total, total, correct);

    const response = await complete();

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({ totalScenarios: total, correctCount: correct, score });
  });

  it('AC-11.3 answers 409 while scenarios are unanswered; the session stays open', async () => {
    const session = await sessionWithAnswers(3, 2, 2);

    const response = await complete();

    expect(response.status).toBe(409);
    expect(response.headers['content-type']).toMatch(PROBLEM);
    expect(response.body).toEqual({
      type: 'about:blank',
      title: 'Conflict',
      status: 409,
      detail: 'This session cannot be completed because unanswered scenarios remain',
      instance: INSTANCE,
    });
    expect(markCompleted).not.toHaveBeenCalled();
    expect(session).toMatchObject({
      status: 'in_progress',
      correctCount: null,
      score: null,
      completedAt: null,
    });
  });

  it('AC-11.3 answers 409 for a session in which nothing is answered yet', async () => {
    const session = await sessionWithAnswers(3, 0, 0);

    const response = await complete();

    expect(response.status).toBe(409);
    expect(response.body).toMatchObject({
      detail: 'This session cannot be completed because unanswered scenarios remain',
    });
    expect(markCompleted).not.toHaveBeenCalled();
    expect(session.status).toBe('created');
  });

  it('AC-11.3 completes the session later, once the rest is answered', async () => {
    const session = await sessionWithAnswers(3, 2, 2);
    expect((await complete()).status).toBe(409);
    const last = session.items[2];
    await post(`/api/v1/sessions/${SESSION_ID}/answers`, learnerToken, {
      scenarioId: last?.scenarioId,
      verdict: last?.scenario.isPhishing ? 'phishing' : 'legitimate',
    });

    const response = await complete();

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({ totalScenarios: 3, correctCount: 3, score: 100 });
  });

  it('AC-11.4 answers 409 for a second completion and keeps the stored result', async () => {
    const session = await sessionWithAnswers(3, 3, 1);
    expect((await complete()).status).toBe(200);

    const response = await complete();

    expect(response.status).toBe(409);
    expect(response.headers['content-type']).toMatch(PROBLEM);
    expect(response.body).toEqual({
      type: 'about:blank',
      title: 'Conflict',
      status: 409,
      detail: 'This session has already been completed',
      instance: INSTANCE,
    });
    expect(markCompleted).toHaveBeenCalledOnce();
    expect(session).toMatchObject({ correctCount: 1, score: 33, completedAt: COMPLETED_AT });
  });

  it('AC-11.4 answers 409 when a simultaneous request completed the session first', async () => {
    await sessionWithAnswers(3, 3, 3);
    markCompleted.mockResolvedValueOnce(false);

    const response = await complete();

    expect(response.status).toBe(409);
    expect(response.body).toMatchObject({ detail: 'This session has already been completed' });
  });

  it('takes no more answers after completion (AC-10.5)', async () => {
    const session = await sessionWithAnswers(3, 3, 3);
    await complete();

    const response = await post(`/api/v1/sessions/${SESSION_ID}/answers`, learnerToken, {
      scenarioId: session.items[0]?.scenarioId,
      verdict: 'phishing',
    });

    expect(response.status).toBe(409);
    expect(saveAnswer).toHaveBeenCalledTimes(3);
  });

  it('AC-11.5 answers 403 for the session of another user and changes nothing', async () => {
    const session = await sessionWithAnswers(3, 3, 3);

    const response = await complete(adminToken);

    expect(response.status).toBe(403);
    expect(response.headers['content-type']).toMatch(PROBLEM);
    expect(response.body).toEqual({
      type: 'about:blank',
      title: 'Forbidden',
      status: 403,
      detail: 'You are not allowed to do this',
      instance: INSTANCE,
    });
    expect(markCompleted).not.toHaveBeenCalled();
    expect(session.status).toBe('in_progress');
  });

  it('AC-11.5 answers 404 for a session that does not exist', async () => {
    const response = await complete(learnerToken, UNKNOWN_SESSION_ID);

    expect(response.status).toBe(404);
    expect(response.headers['content-type']).toMatch(PROBLEM);
    expect(response.body).toMatchObject({
      title: 'Not Found',
      status: 404,
      detail: 'Session not found',
    });
    expect(markCompleted).not.toHaveBeenCalled();
  });

  it('answers 400 for a session id that is no UUID', async () => {
    const response = await complete(learnerToken, 'not-a-uuid');

    expect(response.status).toBe(400);
    expect(response.headers['content-type']).toMatch(PROBLEM);
    expect(findSessionWithAnswers).not.toHaveBeenCalled();
  });

  it('ignores a result sent by the client: the score comes from the stored answers', async () => {
    await sessionWithAnswers(3, 3, 1);

    const response = await post(`/api/v1/sessions/${SESSION_ID}/complete`, learnerToken, {
      correctCount: 3,
      score: 100,
    });

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({ correctCount: 1, score: 33 });
  });

  it('answers 401 problem+json without a token and reads nothing', async () => {
    await sessionWithAnswers(3, 3, 3);
    findSessionWithAnswers.mockClear();

    const response = await complete(null);

    expect(response.status).toBe(401);
    expect(response.headers['content-type']).toMatch(PROBLEM);
    expect(findSessionWithAnswers).not.toHaveBeenCalled();
    expect(markCompleted).not.toHaveBeenCalled();
  });
});

describe('default router', () => {
  it('protects POST /sessions/{sessionId}/complete: 401 without a token, before any database access', async () => {
    const response = await request(createApp({ router: v1Router })).post(
      `/api/v1/sessions/${SESSION_ID}/complete`,
    );

    expect(response.status).toBe(401);
    expect(response.headers['content-type']).toMatch(/application\/problem\+json/);
  });

  it('protects POST /sessions/{sessionId}/answers: 401 without a token, before any database access', async () => {
    const response = await request(createApp({ router: v1Router }))
      .post(`/api/v1/sessions/${SESSION_ID}/answers`)
      .send({ scenarioId: LIBRARY[0]?.id, verdict: 'phishing' });

    expect(response.status).toBe(401);
    expect(response.headers['content-type']).toMatch(/application\/problem\+json/);
  });

  it('protects POST /sessions: 401 without a token, before any database access', async () => {
    const response = await request(createApp({ router: v1Router })).post('/api/v1/sessions');

    expect(response.status).toBe(401);
    expect(response.headers['content-type']).toMatch(/application\/problem\+json/);
  });
});
