import { Router } from 'express';
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../../app.js';
import { createRequireAuth } from '../../middleware/requireAuth.js';
import type {
  CompletedSessionTotals,
  ScenarioAnswerCounts,
  StatsRepository,
} from '../../repositories/statsRepository.js';
import { createStatsService } from '../../services/statsService.js';
import { createTokenService } from '../../services/tokenService.js';
import { createAdminRouter } from '../admin.js';
import { createAdminStatsRouter } from './stats.js';

const LEARNER_ID = '3f2b8c1e-6d4a-4b7e-9c1f-2a5d8e7b6c4d';
const ADMIN_ID = 'd2b7f4c1-9a3e-4c5d-a1f8-6b0e2c7d4a19';
const STATS = '/api/v1/admin/stats';

const tokens = createTokenService({ secret: 'unit-test-secret-not-used-anywhere-else' });
const learnerToken = tokens.issue({ id: LEARNER_ID, role: 'learner' }).accessToken;
const adminToken = tokens.issue({ id: ADMIN_ID, role: 'admin' }).accessToken;

const scenarioId = (n: number) => `9a1d7c52-1b8e-4d0b-9a3e-${String(n).padStart(12, '0')}`;

// The "database" behind a fake repository; every test sets what it needs.
let users = 0;
let sessions: CompletedSessionTotals = { sessionCount: 0, scoreSum: 0 };
let answers: ScenarioAnswerCounts[] = [];
const queried = vi.fn();

const repository: StatsRepository = {
  countUsers: () => {
    queried();
    return Promise.resolve(users);
  },
  completedSessionTotals: () => Promise.resolve(sessions),
  answerCountsByScenario: () => Promise.resolve(answers),
};

// The real route and service behind the real contract validator, requests and responses:
// a response that does not match api/openapi.yaml fails the test with a 500.
const logger = { error: vi.fn() };
const router = Router();
router.use(createAdminRouter(createRequireAuth(tokens)));
router.use(createAdminStatsRouter(createStatsService({ stats: repository })));
const app = createApp({ router, logger, validateResponses: true });

const getStats = (token?: string) => {
  const call = request(app).get(STATS);
  if (token !== undefined) void call.set('Authorization', `Bearer ${token}`);
  return call;
};

beforeEach(() => {
  users = 0;
  sessions = { sessionCount: 0, scoreSum: 0 };
  answers = [];
  queried.mockClear();
  logger.error.mockClear();
});

describe('GET /api/v1/admin/stats (adminGetStats)', () => {
  it('answers 200 with totals, the rounded average and the hardest scenarios (AC-16.1, AC-16.2)', async () => {
    users = 12;
    sessions = { sessionCount: 4, scoreSum: 265 };
    answers = [
      {
        scenarioId: scenarioId(1),
        subject: 'Team lunch on Friday',
        answerCount: 4,
        correctCount: 4,
      },
      {
        scenarioId: scenarioId(2),
        subject: 'Your parcel is waiting',
        answerCount: 4,
        correctCount: 1,
      },
      {
        scenarioId: scenarioId(3),
        subject: 'Confirm your password',
        answerCount: 8,
        correctCount: 2,
      },
    ];

    const response = await getStats(adminToken);

    expect(response.status).toBe(200);
    expect(response.headers['content-type']).toMatch(/application\/json/);
    expect(response.body).toEqual({
      totalUsers: 12,
      totalSessions: 4,
      averageScore: 66.3,
      hardestScenarios: [
        { scenarioId: scenarioId(3), subject: 'Confirm your password', correctRate: 0.25 },
        { scenarioId: scenarioId(2), subject: 'Your parcel is waiting', correctRate: 0.25 },
        { scenarioId: scenarioId(1), subject: 'Team lunch on Friday', correctRate: 1 },
      ],
    });
    expect(logger.error).not.toHaveBeenCalled();
  });

  it('answers 200 with zeros and an empty list when nothing is stored (AC-16.3)', async () => {
    const response = await getStats(adminToken);

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      totalUsers: 0,
      totalSessions: 0,
      averageScore: 0,
      hardestScenarios: [],
    });
    expect(logger.error).not.toHaveBeenCalled();
  });

  it('returns at most five scenarios', async () => {
    answers = [1, 2, 3, 4, 5, 6, 7].map((n) => ({
      scenarioId: scenarioId(n),
      subject: `Scenario ${n}`,
      answerCount: 10,
      correctCount: n,
    }));

    const response = await getStats(adminToken);

    const body = response.body as { hardestScenarios: { subject: string }[] };
    expect(body.hardestScenarios.map((row) => row.subject)).toEqual([
      'Scenario 1',
      'Scenario 2',
      'Scenario 3',
      'Scenario 4',
      'Scenario 5',
    ]);
  });

  it('answers 400 for a query parameter: the operation has none', async () => {
    const response = await getStats(adminToken).query({ userId: LEARNER_ID });

    expect(response.status).toBe(400);
    expect(response.headers['content-type']).toMatch(/application\/problem\+json/);
    expect(queried).not.toHaveBeenCalled();
  });

  it('answers 500 problem+json without details when the query fails', async () => {
    const failing = Router();
    failing.use(createAdminRouter(createRequireAuth(tokens)));
    failing.use(
      createAdminStatsRouter({ getStats: () => Promise.reject(new Error('connection refused')) }),
    );
    const broken = createApp({ router: failing, logger: { error: vi.fn() } });

    const response = await request(broken).get(STATS).set('Authorization', `Bearer ${adminToken}`);

    expect(response.status).toBe(500);
    expect(response.headers['content-type']).toMatch(/application\/problem\+json/);
    expect(JSON.stringify(response.body)).not.toContain('connection refused');
  });
});

describe('access control', () => {
  it('answers 403 problem+json for a learner and runs no query (AC-16.5)', async () => {
    users = 12;

    const response = await getStats(learnerToken);

    expect(response.status).toBe(403);
    expect(response.headers['content-type']).toMatch(/application\/problem\+json/);
    expect(response.body).toMatchObject({ title: 'Forbidden', status: 403 });
    expect(response.body).not.toHaveProperty('totalUsers');
    expect(queried).not.toHaveBeenCalled();
  });

  it('answers 401 without a token and runs no query', async () => {
    const response = await getStats();

    expect(response.status).toBe(401);
    expect(response.headers['www-authenticate']).toBe('Bearer');
    expect(queried).not.toHaveBeenCalled();
  });

  it('fails closed when mounted without the authentication in front', async () => {
    const alone = Router();
    alone.use(createAdminStatsRouter(createStatsService({ stats: repository })));
    const unguarded = createApp({ router: alone, logger, validateResponses: true });

    const response = await request(unguarded)
      .get(STATS)
      .set('Authorization', `Bearer ${adminToken}`);

    expect(response.status).toBe(401);
    expect(queried).not.toHaveBeenCalled();
  });
});
