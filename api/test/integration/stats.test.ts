import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { PrismaClient } from '@prisma/client';
import { Router, type Express } from 'express';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../../src/app.js';
import { createRequireAuth } from '../../src/middleware/requireAuth.js';
import { createScenarioRepository } from '../../src/repositories/scenarioRepository.js';
import { createSessionRepository } from '../../src/repositories/sessionRepository.js';
import { createStatsRepository } from '../../src/repositories/statsRepository.js';
import { createUserRepository } from '../../src/repositories/userRepository.js';
import { createAdminRouter } from '../../src/routes/admin.js';
import { createAdminStatsRouter } from '../../src/routes/admin/stats.js';
import { createAuthRouter } from '../../src/routes/auth.js';
import { createSessionsRouter } from '../../src/routes/sessions.js';
import { createAuthService } from '../../src/services/authService.js';
import { createScenarioSelector } from '../../src/services/scenarioSelector.js';
import { createStatsService } from '../../src/services/statsService.js';
import { createTokenService } from '../../src/services/tokenService.js';
import { createTrainingService } from '../../src/services/trainingService.js';

/**
 * Admin statistics (US-16) through the real pipeline: contract validator → route →
 * middleware → service → repository → PostgreSQL. Covers AC-16.1 … AC-16.4 and the API part
 * of AC-16.5 with the rules of D-11: totals, the average rounded half up to one decimal, the
 * at most five hardest scenarios with ties ordered by title, and aggregates only.
 *
 * Needs the disposable test database of the Compose `test` profile:
 *
 *   docker compose --profile test up -d db-test
 *   TEST_DATABASE_URL=postgres://phishguard_test:phishguard_test@localhost:5433/phishguard_test npm test
 *
 * Without TEST_DATABASE_URL the tests are skipped, so `npm test` still works on a machine
 * without Docker.
 *
 * Isolation: Vitest runs test files in parallel and the other database tests empty their
 * tables too. This file therefore works in its own PostgreSQL schema (`stats_test`) of the
 * test database, migrated like the real one, and empties its tables before every test.
 *
 * Fixtures: sessions and answers are stored directly, so every count is known exactly. The
 * score of a fixture session is chosen for the average and does not follow from its answers;
 * the last test plays a session through the API instead.
 */

const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL;
const API_DIR = fileURLToPath(new URL('../..', import.meta.url));
const SCHEMA = 'stats_test';

const API = '/api/v1';
const REGISTER = `${API}/auth/register`;
const LOGIN = `${API}/auth/login`;
const SESSIONS = `${API}/sessions`;
const STATS = `${API}/admin/stats`;

const SECRET = 'integration-test-secret-not-used-anywhere-else';

const ANNA = { username: 'anna', email: 'anna@example.com', password: 'Correct-Horse-Battery-42' };
const BEN = { username: 'ben', email: 'ben@example.org', password: 'Another-Long-Passw0rd-7' };
const ADMIN = {
  username: 'root-admin',
  email: 'admin@example.com',
  password: 'Admin-Only-Passw0rd-9',
};

/** A text that exists only in the answer key of the stored scenarios. */
const SECRET_EXPLANATION = 'ANSWER-KEY-MARKER the sender domain is not the domain of the bank';

/** The properties of `Stats` in `api/openapi.yaml`. */
const STATS_FIELDS = ['averageScore', 'hardestScenarios', 'totalSessions', 'totalUsers'];

/** The subjects of the stored scenarios; the comments give the answers of `storeFixtures`. */
const ALPHA = 'Alpha - Invoice for your order'; // 0 of 2 right
const BRAVO = 'Bravo - Reset your password'; // 1 of 4
const ZULU = 'Zulu - Your parcel is waiting'; // 1 of 4, tie with Bravo
const CHARLIE = 'Charlie - You have won a voucher'; // 1 of 3
const DELTA = 'Delta - Minutes of the team meeting'; // 2 of 3
const ECHO = 'Echo - Canteen menu for next week'; // 4 of 4
const FOXTROT = 'Foxtrot - Shown but never answered'; // no answer
const GOLF = 'Golf - Deleted from the library'; // 0 of 1, soft-deleted
const SUBJECTS = [ALPHA, BRAVO, ZULU, CHARLIE, DELTA, ECHO, FOXTROT, GOLF];

interface StatsBody {
  totalUsers: number;
  totalSessions: number;
  averageScore: number;
  hardestScenarios: { scenarioId: string; subject: string; correctRate: number }[];
}

/** One answer of a fixture session: the subject of the scenario and whether it was right. */
type FixtureAnswer = [subject: string, correct: boolean];

/** The test database URL with this file's own schema. */
function schemaUrl(databaseUrl: string): string {
  const url = new URL(databaseUrl);
  url.searchParams.set('schema', SCHEMA);
  return url.toString();
}

describe.skipIf(!TEST_DATABASE_URL)('Admin statistics on the test database (US-16)', () => {
  let prisma: PrismaClient;
  let app: Express;
  let annaId: string;
  let benId: string;
  let adminId: string;
  let annaToken: string;
  let adminToken: string;
  /** Scenario id by subject. */
  let ids: Map<string, string>;

  function buildApp(): Express {
    const tokens = createTokenService({ secret: SECRET });
    const requireAuth = createRequireAuth(tokens);
    const authService = createAuthService({ users: createUserRepository(prisma), tokens });
    const trainingService = createTrainingService({
      selector: createScenarioSelector(createScenarioRepository(prisma)),
      sessions: createSessionRepository(prisma),
    });
    // The real routers on the test database, in the order of `routes/index.ts`.
    const router = Router();
    router.use(createAuthRouter(authService));
    router.use(createSessionsRouter(trainingService, requireAuth));
    router.use(createAdminRouter(requireAuth));
    router.use(
      createAdminStatsRouter(createStatsService({ stats: createStatsRepository(prisma) })),
    );
    // Response validation is on: the statistics and every problem must match the contract.
    return createApp({ router, logger: { error: vi.fn() }, validateResponses: true });
  }

  async function register(user: typeof ANNA): Promise<string> {
    const response = await request(app).post(REGISTER).send(user).expect(201);
    return (response.body as { id: string }).id;
  }

  async function login(user: typeof ANNA): Promise<string> {
    const response = await request(app)
      .post(LOGIN)
      .send({ username: user.username, password: user.password })
      .expect(200);
    return (response.body as { accessToken: string }).accessToken;
  }

  function getStats(token?: string) {
    const call = request(app).get(STATS);
    if (token !== undefined) void call.set('Authorization', `Bearer ${token}`);
    return call;
  }

  async function stats(): Promise<StatsBody> {
    const response = await getStats(adminToken).expect(200);
    return response.body as StatsBody;
  }

  /** Stores the scenarios directly, like the seed does; odd positions are phishing. */
  async function storeScenarios(): Promise<void> {
    ids = new Map();
    for (const [index, subject] of SUBJECTS.entries()) {
      const isPhishing = index % 2 === 0;
      const scenario = await prisma.scenario.create({
        data: {
          subject,
          senderName: 'Example Bank',
          senderAddress: 'service@bank.example.com',
          body: 'Please read this message carefully.',
          displayedLinks: [],
          isPhishing,
          indicators: isPhishing ? ['sender_domain_mismatch'] : [],
          difficulty: 'medium',
          explanation: SECRET_EXPLANATION,
          createdById: adminId,
        },
      });
      ids.set(subject, scenario.id);
    }
  }

  /**
   * Stores one session with its items and answers. With a `score` the session is completed;
   * with `null` it is still open. `unanswered` scenarios are part of the session but have no
   * answer.
   */
  async function storeSession(
    userId: string,
    score: number | null,
    answers: FixtureAnswer[],
    unanswered: string[] = [],
  ): Promise<string> {
    const completed = score !== null;
    const answered = answers.map(([subject, correct], index) => ({
      scenarioId: ids.get(subject) as string,
      position: index + 1,
      answer: {
        create: {
          verdict: 'phishing' as const,
          flaggedIndicators: [],
          isCorrect: correct,
          pointsAwarded: correct ? 1 : 0,
        },
      },
    }));
    const open = unanswered.map((subject, index) => ({
      scenarioId: ids.get(subject) as string,
      position: answers.length + index + 1,
    }));
    const session = await prisma.trainingSession.create({
      data: {
        userId,
        scenarioCount: answers.length + unanswered.length,
        status: completed ? 'completed' : answers.length > 0 ? 'in_progress' : 'created',
        score,
        correctCount: completed ? answers.filter(([, correct]) => correct).length : null,
        completedAt: completed ? new Date('2026-12-01T10:00:00.000Z') : null,
        items: { create: [...answered, ...open] },
      },
    });
    return session.id;
  }

  /**
   * Four completed sessions (scores 100, 50, 75 and 40: mean 66.25), one session in progress
   * and one that was only started. Correct answers per scenario: Alpha 0/2, Bravo 1/4,
   * Zulu 1/4, Charlie 1/3, Delta 2/3, Echo 4/4, Golf 0/1, Foxtrot none.
   */
  async function storeFixtures(): Promise<string[]> {
    return [
      await storeSession(annaId, 100, [
        [ALPHA, false],
        [ZULU, true],
        [BRAVO, false],
        [CHARLIE, true],
        [DELTA, true],
        [ECHO, true],
      ]),
      await storeSession(annaId, 50, [
        [ALPHA, false],
        [ZULU, false],
        [BRAVO, true],
        [CHARLIE, false],
        [DELTA, true],
        [ECHO, true],
      ]),
      await storeSession(benId, 75, [
        [ZULU, false],
        [BRAVO, false],
        [DELTA, false],
        [ECHO, true],
        [GOLF, false],
      ]),
      await storeSession(annaId, 40, [
        [ECHO, true],
        [CHARLIE, false],
      ]),
      // Still open: no score, but its two answers are answers like all others.
      await storeSession(
        benId,
        null,
        [
          [ZULU, false],
          [BRAVO, false],
        ],
        [FOXTROT],
      ),
      await storeSession(benId, null, [], [FOXTROT, ALPHA]),
    ];
  }

  beforeAll(async () => {
    const url = schemaUrl(TEST_DATABASE_URL as string);
    // Bring the schema to the current migrations, exactly like the container start-up does.
    // The Prisma CLI is started with node directly, so no shell is involved on any platform.
    const prismaCli = createRequire(import.meta.url).resolve('prisma/build/index.js');
    execFileSync(process.execPath, [prismaCli, 'migrate', 'deploy'], {
      cwd: API_DIR,
      env: { ...process.env, DATABASE_URL: url },
      stdio: 'pipe',
    });
    prisma = new PrismaClient({ datasources: { db: { url } } });
  }, 120_000);

  beforeEach(async () => {
    await prisma.$executeRawUnsafe(
      `TRUNCATE TABLE "${SCHEMA}"."answers", "${SCHEMA}"."session_items", "${SCHEMA}"."training_sessions", "${SCHEMA}"."audit_events", "${SCHEMA}"."scenarios", "${SCHEMA}"."users" CASCADE`,
    );
    app = buildApp();

    annaId = await register(ANNA);
    annaToken = await login(ANNA);
    benId = await register(BEN);
    // The admin: registered like everyone, role set in the database, then logged in.
    adminId = await register(ADMIN);
    await prisma.user.update({ where: { id: adminId }, data: { role: 'admin' } });
    adminToken = await login(ADMIN);

    await storeScenarios();
    await prisma.scenario.update({
      where: { id: ids.get(GOLF) as string },
      data: { deletedAt: new Date('2026-12-02T09:00:00.000Z') },
    });
  });

  afterAll(async () => {
    await prisma.$executeRawUnsafe(`DROP SCHEMA IF EXISTS "${SCHEMA}" CASCADE`);
    await prisma.$disconnect();
  });

  describe('totals and average (AC-16.1)', () => {
    it('answers 200 with the contract shape, zeros and an empty list before any session', async () => {
      const response = await getStats(adminToken);

      expect(response.status).toBe(200);
      expect(response.type).toBe('application/json');
      expect(Object.keys(response.body as object).sort()).toEqual(STATS_FIELDS);
      expect(response.body).toEqual({
        totalUsers: 3,
        totalSessions: 0,
        averageScore: 0,
        hardestScenarios: [],
      });
    });

    it('counts every account and the completed sessions only', async () => {
      await storeFixtures();

      const body = await stats();

      // Two learners and the admin; four of the six stored sessions are completed.
      expect(body.totalUsers).toBe(await prisma.user.count());
      expect(body.totalUsers).toBe(3);
      expect(await prisma.trainingSession.count()).toBe(6);
      expect(body.totalSessions).toBe(4);
    });

    it('rounds the mean of the session scores half up to one decimal: 66.25 → 66.3', async () => {
      await storeFixtures();

      expect((await stats()).averageScore).toBe(66.3);
    });

    it.each([
      [[100, 50, 50], 66.7],
      [[33, 33, 34], 33.3],
      [[0, 0, 1, 0], 0.3],
      [[70], 70],
      [[0, 0], 0],
    ])('gives the scores %j the average %f', async (scores, expected) => {
      for (const score of scores) await storeSession(annaId, score, [[ALPHA, true]]);

      const body = await stats();

      expect(body.totalSessions).toBe(scores.length);
      expect(body.averageScore).toBe(expected);
    });

    it('keeps the average at 0 while sessions are only open', async () => {
      await storeSession(annaId, null, [[ALPHA, true]], [BRAVO]);

      const body = await stats();

      expect(body).toMatchObject({ totalSessions: 0, averageScore: 0 });
      // The answer of the open session is ranked all the same.
      expect(body.hardestScenarios.map((row) => row.subject)).toEqual([ALPHA]);
    });
  });

  describe('hardest scenarios (AC-16.2, AC-16.3)', () => {
    it('returns the five scenarios with the lowest rate of correct verdicts, lowest first', async () => {
      await storeFixtures();

      const body = await stats();

      expect(body.hardestScenarios).toEqual([
        { scenarioId: ids.get(ALPHA), subject: ALPHA, correctRate: 0 },
        // Bravo and Zulu both have 1 of 4: ordered by title.
        { scenarioId: ids.get(BRAVO), subject: BRAVO, correctRate: 0.25 },
        { scenarioId: ids.get(ZULU), subject: ZULU, correctRate: 0.25 },
        { scenarioId: ids.get(CHARLIE), subject: CHARLIE, correctRate: 0.3333 },
        { scenarioId: ids.get(DELTA), subject: DELTA, correctRate: 0.6667 },
      ]);
    });

    it('leaves out the sixth scenario, scenarios without an answer and deleted scenarios', async () => {
      await storeFixtures();

      const listed = (await stats()).hardestScenarios.map((row) => row.subject);

      expect(listed).toHaveLength(5);
      expect(listed).not.toContain(ECHO); // answered, but the easiest of six
      expect(listed).not.toContain(FOXTROT); // part of sessions, never answered
      expect(listed).not.toContain(GOLF); // rate 0, but no longer in the library
    });

    it('matches the rates of the stored answers', async () => {
      await storeFixtures();

      const body = await stats();

      for (const row of body.hardestScenarios) {
        const where = { sessionItem: { scenarioId: row.scenarioId } };
        const total = await prisma.answer.count({ where });
        const correct = await prisma.answer.count({ where: { ...where, isCorrect: true } });
        expect(row.correctRate).toBeCloseTo(correct / total, 4);
      }
    });

    it('returns all scenarios when fewer than five have answers', async () => {
      await storeSession(annaId, 50, [
        [DELTA, true],
        [BRAVO, false],
      ]);
      await storeSession(benId, 100, [
        [DELTA, true],
        [BRAVO, true],
      ]);

      const body = await stats();

      expect(body.hardestScenarios).toEqual([
        { scenarioId: ids.get(BRAVO), subject: BRAVO, correctRate: 0.5 },
        { scenarioId: ids.get(DELTA), subject: DELTA, correctRate: 1 },
      ]);
    });

    it('orders scenarios with the same rate by title, whatever the order of the answers', async () => {
      await storeSession(annaId, 0, [
        [ZULU, false],
        [DELTA, false],
        [ALPHA, false],
        [CHARLIE, false],
        [ECHO, false],
        [BRAVO, false],
      ]);

      const listed = (await stats()).hardestScenarios.map((row) => row.subject);

      expect(listed).toEqual([ALPHA, BRAVO, CHARLIE, DELTA, ECHO]);
    });
  });

  describe('aggregates only (AC-16.4)', () => {
    it('holds no username, email, user id, session id or answer key', async () => {
      const sessionIds = await storeFixtures();

      const response = await getStats(adminToken).expect(200);

      const personal = [
        ...[ANNA, BEN, ADMIN].flatMap((user) => [user.username, user.email]),
        annaId,
        benId,
        adminId,
        ...sessionIds,
        'ANSWER-KEY-MARKER',
        'passwordHash',
      ];
      for (const text of personal) expect(response.text).not.toContain(text);
    });

    it('holds exactly the properties of the contract, on every level', async () => {
      await storeFixtures();

      const body = await stats();

      expect(Object.keys(body).sort()).toEqual(STATS_FIELDS);
      for (const row of body.hardestScenarios) {
        expect(Object.keys(row).sort()).toEqual(['correctRate', 'scenarioId', 'subject']);
      }
    });

    it('gives every admin the same figures: they do not depend on the caller', async () => {
      await storeFixtures();
      const first = await stats();
      const other = {
        username: 'second-admin',
        email: 'second@example.com',
        password: ADMIN.password,
      };
      const otherId = await register(other);
      await prisma.user.update({ where: { id: otherId }, data: { role: 'admin' } });

      const response = await getStats(await login(other)).expect(200);

      // One account more; everything else is unchanged.
      expect(response.body).toEqual({ ...first, totalUsers: first.totalUsers + 1 });
    });

    it('has no way to ask for the figures of one user', async () => {
      await storeFixtures();

      const response = await getStats(adminToken).query({ userId: annaId });

      expect(response.status).toBe(400);
      expect(response.type).toBe('application/problem+json');
    });

    it('reads only: the stored rows are the same after the call', async () => {
      await storeFixtures();
      const snapshot = async () => ({
        users: await prisma.user.findMany({ orderBy: { id: 'asc' } }),
        sessions: await prisma.trainingSession.findMany({ orderBy: { id: 'asc' } }),
        answers: await prisma.answer.findMany({ orderBy: { id: 'asc' } }),
        scenarios: await prisma.scenario.findMany({ orderBy: { id: 'asc' } }),
      });
      const before = await snapshot();

      await getStats(adminToken).expect(200);

      expect(await snapshot()).toEqual(before);
    });
  });

  describe('access control (AC-16.5)', () => {
    it('answers 403 problem+json to a learner, without any figure', async () => {
      await storeFixtures();

      const response = await getStats(annaToken);

      expect(response.status).toBe(403);
      expect(response.type).toBe('application/problem+json');
      expect(response.body).toMatchObject({ title: 'Forbidden', status: 403 });
      for (const field of STATS_FIELDS) expect(response.body).not.toHaveProperty(field);
      expect(response.text).not.toContain(ALPHA);
    });

    it('still answers 403 when the learner claims the admin role in a header', async () => {
      const response = await getStats(annaToken).set('X-Role', 'admin');

      expect(response.status).toBe(403);
    });

    it('answers 401 without a token, without any figure', async () => {
      await storeFixtures();

      const response = await getStats();

      expect(response.status).toBe(401);
      expect(response.type).toBe('application/problem+json');
      expect(response.headers['www-authenticate']).toBe('Bearer');
      for (const field of STATS_FIELDS) expect(response.body).not.toHaveProperty(field);
    });

    it('answers 401 for an admin token that was signed with another secret', async () => {
      const foreign = createTokenService({ secret: 'some-other-secret' });
      const forged = foreign.issue({ id: adminId, role: 'admin' }).accessToken;

      expect((await getStats(forged)).status).toBe(401);
    });
  });

  describe('together with the training operations', () => {
    it('shows a session that a learner played through the API', async () => {
      const authorization = { Authorization: `Bearer ${annaToken}` };
      const started = await request(app)
        .post(SESSIONS)
        .set(authorization)
        .send({ scenarioCount: 4 })
        .expect(201);
      const session = started.body as { id: string; scenarios: { id: string; subject: string }[] };
      const rows = await prisma.scenario.findMany();
      const isPhishing = new Map(rows.map((row) => [row.id, row.isPhishing]));
      // The first scenario gets the wrong verdict, the other three the right one: score 75.
      for (const [index, scenario] of session.scenarios.entries()) {
        const right = isPhishing.get(scenario.id) === true ? 'phishing' : 'legitimate';
        const wrong = right === 'phishing' ? 'legitimate' : 'phishing';
        await request(app)
          .post(`${SESSIONS}/${session.id}/answers`)
          .set(authorization)
          .send({ scenarioId: scenario.id, verdict: index === 0 ? wrong : right })
          .expect(200);
      }
      expect((await stats()).totalSessions).toBe(0);
      await request(app).post(`${SESSIONS}/${session.id}/complete`).set(authorization).expect(200);

      const body = await stats();

      expect(body).toMatchObject({ totalUsers: 3, totalSessions: 1, averageScore: 75 });
      const [missed, ...others] = session.scenarios;
      expect(body.hardestScenarios).toEqual([
        { scenarioId: missed?.id, subject: missed?.subject, correctRate: 0 },
        ...others
          .sort((a, b) => a.subject.localeCompare(b.subject, 'en'))
          .map((scenario) => ({
            scenarioId: scenario.id,
            subject: scenario.subject,
            correctRate: 1,
          })),
      ]);
    });
  });
});
