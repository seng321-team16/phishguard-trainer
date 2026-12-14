import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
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
import { createUserRepository } from '../../src/repositories/userRepository.js';
import { createAuthRouter } from '../../src/routes/auth.js';
import { createMeRouter } from '../../src/routes/me.js';
import { createSessionsRouter } from '../../src/routes/sessions.js';
import { createAuthService } from '../../src/services/authService.js';
import { createResultsService } from '../../src/services/resultsService.js';
import { createScenarioSelector } from '../../src/services/scenarioSelector.js';
import { createTokenService } from '../../src/services/tokenService.js';
import { createTrainingService } from '../../src/services/trainingService.js';

/**
 * Scoring and completing a session (US-11) through the real pipeline: contract validator →
 * route → middleware → controller → service → repository → PostgreSQL. Covers TC-42 … TC-46
 * of `docs/qa/Test-Plan.md` (AC-11.1 … AC-11.5): the result of a fully answered session, the
 * rounding table of D-03 from the stored answers, the refusal of an incomplete session (D-04),
 * the refusal of a second completion, and ownership with the order of the checks. Every case
 * that returns a score also compares it with the stored score and the score in the history.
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
 * tables too. This file therefore works in its own PostgreSQL schema (`complete_test`) of the
 * test database, migrated like the real one, and empties its tables before every test.
 */

const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL;
const API_DIR = fileURLToPath(new URL('../..', import.meta.url));
const SCHEMA = 'complete_test';

const API = '/api/v1';
const REGISTER = `${API}/auth/register`;
const LOGIN = `${API}/auth/login`;
const SESSIONS = `${API}/sessions`;
const RESULTS = `${API}/me/results`;

const SECRET = 'integration-test-secret-not-used-anywhere-else';

const ANNA = { username: 'anna', email: 'anna@example.com', password: 'Correct-Horse-Battery-42' };
const BEN = { username: 'ben', email: 'ben@example.com', password: 'Another-Long-Passw0rd-7' };

/** The text of the contract example for the 409 of `completeSession`. */
const SESSION_COMPLETED = 'This session has already been completed';

/** The properties of `SessionResult` in `api/openapi.yaml`. */
const RESULT_FIELDS = ['completedAt', 'correctCount', 'score', 'sessionId', 'totalScenarios'];

/** The stored scenarios: enough for the largest session of the rounding table. */
const POOL_SIZE = 10;

/** The rounding table of D-03 and AC-11.2: correct, total, score. */
const ROUNDING_TABLE: Array<[number, number, number]> = [
  [0, 10, 0],
  [1, 3, 33],
  [1, 8, 13],
  [3, 8, 38],
  [2, 3, 67],
  [7, 8, 88],
  [10, 10, 100],
];

type Verdict = 'phishing' | 'legitimate';

interface StartedSession {
  id: string;
  scenarios: { id: string }[];
}

interface SessionResult {
  sessionId: string;
  completedAt: string;
  totalScenarios: number;
  correctCount: number;
  score: number;
}

interface ResultsPage {
  items: SessionResult[];
  total: number;
}

/** The test database URL with this file's own schema. */
function schemaUrl(databaseUrl: string): string {
  const url = new URL(databaseUrl);
  url.searchParams.set('schema', SCHEMA);
  return url.toString();
}

describe.skipIf(!TEST_DATABASE_URL)('Completing a session on the test database (US-11)', () => {
  let prisma: PrismaClient;
  let app: Express;
  let annaId: string;
  let annaToken: string;
  let benToken: string;

  function buildApp(): Express {
    const tokens = createTokenService({ secret: SECRET });
    const requireAuth = createRequireAuth(tokens);
    const sessions = createSessionRepository(prisma);
    const authService = createAuthService({ users: createUserRepository(prisma), tokens });
    const trainingService = createTrainingService({
      selector: createScenarioSelector(createScenarioRepository(prisma)),
      sessions,
    });
    const router = Router();
    router.use(createAuthRouter(authService));
    router.use(createMeRouter(authService, requireAuth, createResultsService({ sessions })));
    router.use(createSessionsRouter(trainingService, requireAuth));
    // Response validation is on: every result and every problem must match the contract.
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

  /** Stores the pool directly, like the seed does; odd numbers are phishing. */
  async function storeScenarios(count: number, createdById: string): Promise<void> {
    for (let n = 1; n <= count; n += 1) {
      const isPhishing = n % 2 === 1;
      await prisma.scenario.create({
        data: {
          subject: `Message ${String(n).padStart(2, '0')}`,
          senderName: 'Example Bank',
          senderAddress: 'service@bank.example.com',
          replyTo: null,
          body: 'Please read this message carefully.',
          displayedLinks: [{ label: 'Open the portal', target: 'http://portal.test/login' }],
          isPhishing,
          indicators: isPhishing ? ['urgent_language', 'suspicious_link'] : [],
          difficulty: 'easy',
          explanation: `Explanation number ${n}`,
          createdById,
        },
      });
    }
  }

  async function startSession(token: string, scenarioCount: number): Promise<StartedSession> {
    const response = await request(app)
      .post(SESSIONS)
      .set('Authorization', `Bearer ${token}`)
      .send({ scenarioCount })
      .expect(201);
    return response.body as StartedSession;
  }

  /**
   * Answers the first `answered` scenarios of the session, the first `correct` of them with
   * the right verdict and the others with the wrong one. The right verdict is read from the
   * database, because the session itself never carries the answer key.
   */
  async function answerScenarios(
    token: string,
    session: StartedSession,
    correct: number,
    answered = session.scenarios.length,
  ): Promise<void> {
    const rows = await prisma.scenario.findMany({
      where: { id: { in: session.scenarios.map((scenario) => scenario.id) } },
    });
    const isPhishing = new Map(rows.map((row) => [row.id, row.isPhishing]));
    for (const [index, scenario] of session.scenarios.slice(0, answered).entries()) {
      const right: Verdict = isPhishing.get(scenario.id) === true ? 'phishing' : 'legitimate';
      const wrong: Verdict = right === 'phishing' ? 'legitimate' : 'phishing';
      await request(app)
        .post(`${SESSIONS}/${session.id}/answers`)
        .set('Authorization', `Bearer ${token}`)
        .send({ scenarioId: scenario.id, verdict: index < correct ? right : wrong })
        .expect(200);
    }
  }

  /** `POST /sessions/{sessionId}/complete`. The operation has no request body. */
  function complete(token: string | undefined, sessionId: string) {
    const call = request(app).post(`${SESSIONS}/${sessionId}/complete`);
    if (token !== undefined) void call.set('Authorization', `Bearer ${token}`);
    return call;
  }

  async function history(token: string): Promise<ResultsPage> {
    const response = await request(app)
      .get(RESULTS)
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    return response.body as ResultsPage;
  }

  function storedSession(sessionId: string) {
    return prisma.trainingSession.findUniqueOrThrow({ where: { id: sessionId } });
  }

  /** A refusal is a problem document of the contract and carries no part of a result. */
  function expectProblem(response: request.Response, status: number, title: string): void {
    expect(response.status).toBe(status);
    expect(response.type).toBe('application/problem+json');
    expect(response.body).toMatchObject({ title, status });
    for (const field of RESULT_FIELDS) expect(response.body).not.toHaveProperty(field);
  }

  /** The session is still open: no result is stored and the history does not show it. */
  async function expectStillOpen(sessionId: string, status: 'created' | 'in_progress') {
    expect(await storedSession(sessionId)).toMatchObject({
      status,
      completedAt: null,
      correctCount: null,
      score: null,
    });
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
    await register(BEN);
    benToken = await login(BEN);
    await storeScenarios(POOL_SIZE, annaId);
  });

  afterAll(async () => {
    await prisma.$executeRawUnsafe(`DROP SCHEMA IF EXISTS "${SCHEMA}" CASCADE`);
    await prisma.$disconnect();
  });

  describe('TC-42 completing a fully answered session gives 200 with the result (AC-11.1)', () => {
    it('returns identifier, completion time, counts and score', async () => {
      const session = await startSession(annaToken, 4);
      await answerScenarios(annaToken, session, 3);
      const before = Date.now();

      const response = await complete(annaToken, session.id);

      const after = Date.now();
      expect(response.status).toBe(200);
      expect(response.type).toBe('application/json');
      expect(Object.keys(response.body as object).sort()).toEqual(RESULT_FIELDS);
      const result = response.body as SessionResult;
      expect(result).toMatchObject({
        sessionId: session.id,
        totalScenarios: 4,
        correctCount: 3,
        score: 75,
      });
      const completedAt = new Date(result.completedAt).getTime();
      expect(new Date(completedAt).toISOString()).toBe(result.completedAt);
      // One second of tolerance: the clock of the API process is the clock of this test.
      expect(completedAt).toBeGreaterThanOrEqual(before - 1000);
      expect(completedAt).toBeLessThanOrEqual(after + 1000);
    });

    it('stores the result it returns: state, counts, score and completion time', async () => {
      const session = await startSession(annaToken, 4);
      await answerScenarios(annaToken, session, 3);

      const response = await complete(annaToken, session.id).expect(200);

      const result = response.body as SessionResult;
      const row = await storedSession(session.id);
      expect(row).toMatchObject({
        userId: annaId,
        status: 'completed',
        scenarioCount: result.totalScenarios,
        correctCount: result.correctCount,
        score: result.score,
      });
      expect(row.completedAt?.toISOString()).toBe(result.completedAt);
    });

    it('shows the same result in the history of the owner only', async () => {
      const session = await startSession(annaToken, 4);
      await answerScenarios(annaToken, session, 3);
      expect(await history(annaToken)).toEqual({ items: [], total: 0 });

      const response = await complete(annaToken, session.id).expect(200);

      const page = await history(annaToken);
      expect(page.total).toBe(1);
      // The first completed session has no trend, so the history row is the result itself.
      expect(page.items).toEqual([response.body]);
      expect(await history(benToken)).toEqual({ items: [], total: 0 });
    });

    it('counts the stored answers: the score matches the correct answers in the database', async () => {
      const session = await startSession(annaToken, 5);
      await answerScenarios(annaToken, session, 2);

      const response = await complete(annaToken, session.id).expect(200);

      const correctAnswers = await prisma.answer.count({
        where: { isCorrect: true, sessionItem: { sessionId: session.id } },
      });
      expect(correctAnswers).toBe(2);
      expect(response.body).toMatchObject({ totalScenarios: 5, correctCount: 2, score: 40 });
    });

    it('takes no result from the request: a score sent by the caller is refused', async () => {
      const session = await startSession(annaToken, 2);
      await answerScenarios(annaToken, session, 0);

      // The operation has no parameters besides the session id, so the validator stops this.
      const response = await complete(annaToken, session.id).query({ score: 100 });

      expectProblem(response, 400, 'Bad Request');
      await expectStillOpen(session.id, 'in_progress');
      // Completed properly, the session has the score of its stored answers.
      const result = await complete(annaToken, session.id).expect(200);
      expect(result.body).toMatchObject({ correctCount: 0, score: 0 });
    });
  });

  describe('TC-43 the rounding table of D-03 holds from answers to stored score (AC-11.2)', () => {
    it.each(ROUNDING_TABLE)(
      '%i correct of %i scenarios: returned, stored and history score are %i',
      async (correct, total, expected) => {
        const session = await startSession(annaToken, total);
        await answerScenarios(annaToken, session, correct);

        const response = await complete(annaToken, session.id);

        expect(response.status).toBe(200);
        const result = response.body as SessionResult;
        expect(result).toMatchObject({
          totalScenarios: total,
          correctCount: correct,
          score: expected,
        });
        expect(Number.isInteger(result.score)).toBe(true);
        // Stored score equals returned score, in the row and in the history.
        const row = await storedSession(session.id);
        expect(row.score).toBe(result.score);
        expect(row.correctCount).toBe(result.correctCount);
        const page = await history(annaToken);
        expect(page.items.map((item) => item.score)).toEqual([result.score]);
      },
    );
  });

  describe('TC-44 completing with unanswered scenarios gives 409 and stores nothing (AC-11.3, D-04)', () => {
    it('refuses a session in which nothing is answered', async () => {
      const session = await startSession(annaToken, 3);

      const response = await complete(annaToken, session.id);

      expectProblem(response, 409, 'Conflict');
      expect((response.body as { detail: string }).detail).toMatch(/unanswered scenarios remain/i);
      await expectStillOpen(session.id, 'created');
      expect(await history(annaToken)).toEqual({ items: [], total: 0 });
    });

    it('refuses a session in which one scenario is left, even when all answers are right', async () => {
      const session = await startSession(annaToken, 3);
      await answerScenarios(annaToken, session, 2, 2);

      const response = await complete(annaToken, session.id);

      expectProblem(response, 409, 'Conflict');
      const { detail } = response.body as { detail: string };
      expect(detail).toMatch(/unanswered scenarios remain/i);
      // Not the text of the other 409: the learner can tell the two cases apart.
      expect(detail).not.toBe(SESSION_COMPLETED);
      await expectStillOpen(session.id, 'in_progress');
      expect(await history(annaToken)).toEqual({ items: [], total: 0 });
      // The answers that were given stay as they are.
      expect(await prisma.answer.count()).toBe(2);
    });

    it('lets the owner answer the rest and complete the session later', async () => {
      const session = await startSession(annaToken, 3);
      await answerScenarios(annaToken, session, 2, 2);
      expectProblem(await complete(annaToken, session.id), 409, 'Conflict');

      const last = session.scenarios[2] as { id: string };
      const scenario = await prisma.scenario.findUniqueOrThrow({ where: { id: last.id } });
      await request(app)
        .post(`${SESSIONS}/${session.id}/answers`)
        .set('Authorization', `Bearer ${annaToken}`)
        // The wrong verdict, so the session ends with 2 of 3.
        .send({ scenarioId: last.id, verdict: scenario.isPhishing ? 'legitimate' : 'phishing' })
        .expect(200);
      const response = await complete(annaToken, session.id);

      expect(response.status).toBe(200);
      expect(response.body).toMatchObject({ totalScenarios: 3, correctCount: 2, score: 67 });
      expect(await storedSession(session.id)).toMatchObject({ status: 'completed', score: 67 });
      expect((await history(annaToken)).total).toBe(1);
    });

    it('refuses every repeated attempt the same way while a scenario is unanswered', async () => {
      const session = await startSession(annaToken, 2);
      await answerScenarios(annaToken, session, 1, 1);

      for (let attempt = 1; attempt <= 3; attempt += 1) {
        expectProblem(await complete(annaToken, session.id), 409, 'Conflict');
      }

      await expectStillOpen(session.id, 'in_progress');
    });
  });

  describe('TC-45 a second completion gives 409 and the stored result is unchanged (AC-11.4)', () => {
    it('refuses the second completion with the detail of the contract', async () => {
      const session = await startSession(annaToken, 3);
      await answerScenarios(annaToken, session, 1);
      const first = await complete(annaToken, session.id).expect(200);
      const stored = await storedSession(session.id);

      const second = await complete(annaToken, session.id);

      expectProblem(second, 409, 'Conflict');
      expect((second.body as { detail: string }).detail).toBe(SESSION_COMPLETED);
      // Same row as before: score, counts and the completion time of the first completion.
      expect(await storedSession(session.id)).toEqual(stored);
      expect(stored.score).toBe((first.body as SessionResult).score);
      const page = await history(annaToken);
      expect(page).toEqual({ items: [first.body], total: 1 });
    });

    it('lets exactly one of two simultaneous completions through', async () => {
      const session = await startSession(annaToken, 3);
      await answerScenarios(annaToken, session, 2);

      const responses = await Promise.all([
        complete(annaToken, session.id),
        complete(annaToken, session.id),
      ]);

      expect(responses.map((response) => response.status).sort()).toEqual([200, 409]);
      const winner = responses.find((response) => response.status === 200) as request.Response;
      const loser = responses.find((response) => response.status === 409) as request.Response;
      expectProblem(loser, 409, 'Conflict');
      const result = winner.body as SessionResult;
      const row = await storedSession(session.id);
      expect(row).toMatchObject({ status: 'completed', correctCount: 2, score: 67 });
      expect(row.completedAt?.toISOString()).toBe(result.completedAt);
      expect((await history(annaToken)).total).toBe(1);
    });
  });

  describe('TC-46 ownership, unknown sessions and the order of the checks (AC-11.5)', () => {
    it('gives 401 without a token and changes nothing', async () => {
      const session = await startSession(annaToken, 2);
      await answerScenarios(annaToken, session, 2);

      const response = await complete(undefined, session.id);

      expectProblem(response, 401, 'Unauthorized');
      await expectStillOpen(session.id, 'in_progress');
    });

    it("gives 403 for another user's session and leaves it open", async () => {
      const session = await startSession(annaToken, 2);
      await answerScenarios(annaToken, session, 2);

      const response = await complete(benToken, session.id);

      expectProblem(response, 403, 'Forbidden');
      await expectStillOpen(session.id, 'in_progress');
      expect(await history(annaToken)).toEqual({ items: [], total: 0 });
      expect(await history(benToken)).toEqual({ items: [], total: 0 });
      // The owner is not blocked by the foreign attempt.
      await complete(annaToken, session.id).expect(200);
    });

    it('gives 404 for a session that does not exist', async () => {
      const response = await complete(annaToken, randomUUID());

      expectProblem(response, 404, 'Not Found');
      expect(await prisma.trainingSession.count({ where: { status: 'completed' } })).toBe(0);
    });

    it('checks the owner before the state: 403, not 409, for a foreign completed session', async () => {
      const session = await startSession(annaToken, 2);
      await answerScenarios(annaToken, session, 1);
      await complete(annaToken, session.id).expect(200);
      const stored = await storedSession(session.id);

      const response = await complete(benToken, session.id);

      expectProblem(response, 403, 'Forbidden');
      expect(JSON.stringify(response.body)).not.toContain(SESSION_COMPLETED);
      expect(await storedSession(session.id)).toEqual(stored);
    });

    it('checks the owner before the answers: 403, not 409, for a foreign unanswered session', async () => {
      const session = await startSession(annaToken, 2);

      const response = await complete(benToken, session.id);

      expectProblem(response, 403, 'Forbidden');
      expect(JSON.stringify(response.body)).not.toMatch(/unanswered/i);
      await expectStillOpen(session.id, 'created');
    });

    it('checks "already completed" before "unanswered": a completed session always gets that 409', async () => {
      const session = await startSession(annaToken, 2);
      await answerScenarios(annaToken, session, 2);
      await complete(annaToken, session.id).expect(200);
      const stored = await storedSession(session.id);
      // The API never deletes an answer. One is removed here directly so that both 409
      // conditions hold at once and the order of the two checks becomes visible.
      const answers = await prisma.answer.findMany({
        where: { sessionItem: { sessionId: session.id } },
      });
      await prisma.answer.delete({ where: { id: (answers[0] as { id: string }).id } });

      const response = await complete(annaToken, session.id);

      expectProblem(response, 409, 'Conflict');
      expect((response.body as { detail: string }).detail).toBe(SESSION_COMPLETED);
      expect(await storedSession(session.id)).toEqual(stored);
    });
  });
});
