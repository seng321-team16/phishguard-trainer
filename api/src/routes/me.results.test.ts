import type { TrainingSession } from '@prisma/client';
import { Router } from 'express';
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../app.js';
import { createRequireAuth } from '../middleware/requireAuth.js';
import type { SessionRepository } from '../repositories/sessionRepository.js';
import type { AuthService } from '../services/authService.js';
import { createResultsService } from '../services/resultsService.js';
import { createTokenService } from '../services/tokenService.js';
import { v1Router } from './index.js';
import { createMeRouter } from './me.js';

const ADA_ID = '3f2b8c1e-6d4a-4b7e-9c1f-2a5d8e7b6c4d';
const BOB_ID = 'd2b7f4c1-9a3e-4c5d-a1f8-6b0e2c7d4a19';
const NEW_USER_ID = '7c1d2e3f-4a5b-4c6d-8e7f-9a0b1c2d3e4f';

function session(
  n: number,
  userId: string,
  score: number | null,
  status: TrainingSession['status'] = 'completed',
): TrainingSession {
  return {
    id: `20000000-0000-4000-8000-${String(n).padStart(12, '0')}`,
    userId,
    status,
    scenarioCount: 10,
    correctCount: score === null ? null : Math.round(score / 10),
    score,
    startedAt: new Date(Date.UTC(2026, 10, 15, 9, n)),
    completedAt: score === null ? null : new Date(Date.UTC(2026, 10, 15, 10, n)),
  };
}

/** Completion order of Ada: 70, 80, 80, 79 (the table of D-05). Bob and an open session between. */
const STORED: TrainingSession[] = [
  session(1, ADA_ID, 70),
  session(2, BOB_ID, 100),
  session(3, ADA_ID, 80),
  session(4, ADA_ID, null, 'in_progress'),
  session(5, ADA_ID, 80),
  session(6, BOB_ID, 10),
  session(7, ADA_ID, 79),
  session(8, ADA_ID, null, 'created'),
];

// A fake of the repository with the rules of the real query: owner, completed, newest first.
const listCompletedByUser = vi.fn<SessionRepository['listCompletedByUser']>();

const tokens = createTokenService({ secret: 'unit-test-secret-not-used-anywhere-else' });
const adaToken = tokens.issue({ id: ADA_ID, role: 'learner' }).accessToken;
const bobToken = tokens.issue({ id: BOB_ID, role: 'admin' }).accessToken;
const newUserToken = tokens.issue({ id: NEW_USER_ID, role: 'learner' }).accessToken;

const authService: AuthService = {
  register: vi.fn<AuthService['register']>(),
  login: vi.fn<AuthService['login']>(),
  getProfile: vi.fn<AuthService['getProfile']>(),
};

// The real route and service behind the real contract validator (requests and responses).
const router = Router();
router.use(
  createMeRouter(
    authService,
    createRequireAuth(tokens),
    createResultsService({ sessions: { listCompletedByUser } }),
  ),
);
const app = createApp({ router, logger: { error: vi.fn() }, validateResponses: true });

beforeEach(() => {
  listCompletedByUser.mockReset().mockImplementation((userId, { limit, offset }) => {
    const own = STORED.filter((s) => s.userId === userId && s.status === 'completed').sort(
      (a, b) => (b.completedAt?.getTime() ?? 0) - (a.completedAt?.getTime() ?? 0),
    );
    return Promise.resolve({ items: own.slice(offset, offset + limit), total: own.length });
  });
});

function getResults(token: string, query = '') {
  return request(app).get(`/api/v1/me/results${query}`).set('Authorization', `Bearer ${token}`);
}

interface ResultsBody {
  items: { sessionId: string; score: number; trend?: string }[];
  total: number;
}

describe('GET /api/v1/me/results', () => {
  it('answers 200 with the own completed sessions, newest first, with the trend of D-05', async () => {
    const response = await getResults(adaToken);

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      total: 4,
      items: [
        {
          sessionId: '20000000-0000-4000-8000-000000000007',
          completedAt: '2026-11-15T10:07:00.000Z',
          totalScenarios: 10,
          correctCount: 8,
          score: 79,
          trend: 'declining',
        },
        {
          sessionId: '20000000-0000-4000-8000-000000000005',
          completedAt: '2026-11-15T10:05:00.000Z',
          totalScenarios: 10,
          correctCount: 8,
          score: 80,
          trend: 'flat',
        },
        {
          sessionId: '20000000-0000-4000-8000-000000000003',
          completedAt: '2026-11-15T10:03:00.000Z',
          totalScenarios: 10,
          correctCount: 8,
          score: 80,
          trend: 'improving',
        },
        {
          sessionId: '20000000-0000-4000-8000-000000000001',
          completedAt: '2026-11-15T10:01:00.000Z',
          totalScenarios: 10,
          correctCount: 7,
          score: 70,
        },
      ],
    });
  });

  it('lists only the sessions of the token user (AC-13.2)', async () => {
    const ada = (await getResults(adaToken)).body as ResultsBody;
    const bob = (await getResults(bobToken)).body as ResultsBody;

    const bobIds = ['20000000-0000-4000-8000-000000000002', '20000000-0000-4000-8000-000000000006'];
    expect(bob.items.map((item) => item.sessionId)).toEqual([...bobIds].reverse());
    expect(bob.total).toBe(2);
    expect(ada.items.map((item) => item.sessionId)).not.toEqual(expect.arrayContaining(bobIds));
    // The trend of Bob comes from his own sessions: 100, then 10.
    expect(bob.items.map((item) => item.trend)).toEqual(['declining', undefined]);
    // The owner is always the id of the token.
    expect(listCompletedByUser.mock.calls.map(([userId]) => userId)).toEqual([ADA_ID, BOB_ID]);
  });

  it('has no way to ask for the history of another user', async () => {
    const response = await getResults(adaToken, `?userId=${BOB_ID}`);

    // The contract has no such parameter: the request is rejected before the service.
    expect(response.status).toBe(400);
    expect(listCompletedByUser).not.toHaveBeenCalled();
  });

  it('pages with limit and offset and keeps the trend across the page border', async () => {
    const first = (await getResults(adaToken, '?limit=2')).body as ResultsBody;
    const second = (await getResults(adaToken, '?limit=2&offset=2')).body as ResultsBody;

    expect(first.total).toBe(4);
    expect(first.items.map((item) => item.score)).toEqual([79, 80]);
    // The second row is compared with the first session of the next page (80 → 80).
    expect(first.items.map((item) => item.trend)).toEqual(['declining', 'flat']);
    expect(second.total).toBe(4);
    expect(second.items.map((item) => item.score)).toEqual([80, 70]);
    expect(second.items.map((item) => item.trend)).toEqual(['improving', undefined]);
  });

  it('answers an empty page beyond the last session', async () => {
    const response = await getResults(adaToken, '?offset=10');

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ items: [], total: 4 });
  });

  it('answers an empty list for a user without completed sessions', async () => {
    const response = await getResults(newUserToken);

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ items: [], total: 0 });
  });

  it.each(['?limit=0', '?limit=101', '?limit=abc', '?offset=-1', '?offset=1.5'])(
    'answers 400 for the invalid paging value %s',
    async (query) => {
      const response = await getResults(adaToken, query);

      expect(response.status).toBe(400);
      expect(response.headers['content-type']).toMatch(/application\/problem\+json/);
      expect(listCompletedByUser).not.toHaveBeenCalled();
    },
  );

  it('accepts the largest page of the contract', async () => {
    const response = await getResults(adaToken, '?limit=100');

    expect(response.status).toBe(200);
    expect(listCompletedByUser).toHaveBeenCalledExactlyOnceWith(ADA_ID, { limit: 101, offset: 0 });
  });

  it('answers 401 problem+json without a token', async () => {
    const response = await request(app).get('/api/v1/me/results');

    expect(response.status).toBe(401);
    expect(response.headers['content-type']).toMatch(/application\/problem\+json/);
    expect(listCompletedByUser).not.toHaveBeenCalled();
  });
});

describe('default router', () => {
  it('protects GET /me/results: 401 without a token, before any database access', async () => {
    const response = await request(createApp({ router: v1Router })).get('/api/v1/me/results');

    expect(response.status).toBe(401);
    expect(response.headers['content-type']).toMatch(/application\/problem\+json/);
  });
});
