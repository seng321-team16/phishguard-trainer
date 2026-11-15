import type { Difficulty, Scenario } from '@prisma/client';
import { Router } from 'express';
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../app.js';
import { createRequireAuth } from '../middleware/requireAuth.js';
import type { ScenarioRepository } from '../repositories/scenarioRepository.js';
import type { SessionRepository, SessionWithItems } from '../repositories/sessionRepository.js';
import { createScenarioSelector, createSeededRandom } from '../services/scenarioSelector.js';
import { createTokenService } from '../services/tokenService.js';
import { createTrainingService } from '../services/trainingService.js';
import { v1Router } from './index.js';
import { createSessionsRouter } from './sessions.js';

const LEARNER_ID = '3f2b8c1e-6d4a-4b7e-9c1f-2a5d8e7b6c4d';
const ADMIN_ID = 'd2b7f4c1-9a3e-4c5d-a1f8-6b0e2c7d4a19';
const SESSION_ID = '0b9f6c1e-52a7-4c3d-8e1f-7a6b5c4d3e2f';
const STARTED_AT = new Date('2026-11-15T10:00:00.000Z');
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

const tokens = createTokenService({ secret: 'unit-test-secret-not-used-anywhere-else' });
const learnerToken = tokens.issue({ id: LEARNER_ID, role: 'learner' }).accessToken;
const adminToken = tokens.issue({ id: ADMIN_ID, role: 'admin' }).accessToken;

/** The real route, controller, service, selector and mappers behind the real contract validator. */
function buildApp(seed = 2026) {
  const service = createTrainingService({
    selector: createScenarioSelector({ listSelectableIds }, createSeededRandom(seed)),
    sessions: { createSession },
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
    return session;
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

describe('default router', () => {
  it('protects POST /sessions: 401 without a token, before any database access', async () => {
    const response = await request(createApp({ router: v1Router })).post('/api/v1/sessions');

    expect(response.status).toBe(401);
    expect(response.headers['content-type']).toMatch(/application\/problem\+json/);
  });
});
