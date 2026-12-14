import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { PrismaClient, type IndicatorCode } from '@prisma/client';
import { Router, type Express } from 'express';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../../src/app.js';
import { createRequireAuth } from '../../src/middleware/requireAuth.js';
import { createScenarioRepository } from '../../src/repositories/scenarioRepository.js';
import { createSessionRepository } from '../../src/repositories/sessionRepository.js';
import { createUserRepository } from '../../src/repositories/userRepository.js';
import { createAuthRouter } from '../../src/routes/auth.js';
import { createSessionsRouter } from '../../src/routes/sessions.js';
import { createAuthService } from '../../src/services/authService.js';
import { createScenarioSelector } from '../../src/services/scenarioSelector.js';
import { createTokenService } from '../../src/services/tokenService.js';
import { createTrainingService } from '../../src/services/trainingService.js';

/**
 * Submitting a verdict (US-10) through the real pipeline: contract validator → route →
 * middleware → controller → service → repository → PostgreSQL. Covers TC-36 … TC-40 of
 * `docs/qa/Test-Plan.md` (AC-10.1 … AC-10.5). The main subjects are the refusals: a second
 * answer (409), another user's session (403), an unknown session or a scenario that is not
 * part of the session (404) and a completed session (409), each with "nothing is stored".
 * AC-10.6 is a screen criterion; its test is TC-41 in `web/` (T-25).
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
 * tables too. This file therefore works in its own PostgreSQL schema (`answers_test`) of the
 * test database, migrated like the real one, and empties its tables before every test.
 */

const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL;
const API_DIR = fileURLToPath(new URL('../..', import.meta.url));
const SCHEMA = 'answers_test';

const API = '/api/v1';
const REGISTER = `${API}/auth/register`;
const LOGIN = `${API}/auth/login`;
const SESSIONS = `${API}/sessions`;

const SECRET = 'integration-test-secret-not-used-anywhere-else';

const ANNA = { username: 'anna', email: 'anna@example.com', password: 'Correct-Horse-Battery-42' };
const BEN = { username: 'ben', email: 'ben@example.com', password: 'Another-Long-Passw0rd-7' };
const ADMIN = {
  username: 'root-admin',
  email: 'admin@example.com',
  password: 'Admin-Only-Passw0rd-9',
};

/** The texts of the contract examples for the two 409 cases of `submitAnswer`. */
const ALREADY_ANSWERED = 'This scenario has already been answered';
const SESSION_COMPLETED = 'This session has already been completed';

/** The properties of `AnswerFeedback` in `api/openapi.yaml`. */
const FEEDBACK_FIELDS = [
  'correct',
  'correctIndicators',
  'correctVerdict',
  'explanation',
  'missedIndicators',
  'pointsAwarded',
];

/** The answer-key fields of a feedback; none of them may be in a refusal. */
const ANSWER_KEY_FIELDS = [
  'correctVerdict',
  'correctIndicators',
  'missedIndicators',
  'explanation',
];

/** A text that exists only in the `explanation` column of the stored scenarios. */
const EXPLANATION_MARKER = 'ANSWER-KEY-MARKER';

/** The indicators of every stored phishing scenario, in stored order. */
const PHISHING_INDICATORS: IndicatorCode[] = [
  'sender_domain_mismatch',
  'urgent_language',
  'suspicious_link',
];

/** Every session of this file holds the whole pool: scenarios 1 and 3 phishing, 2 and 4 not. */
const SESSION_SIZE = 4;

type Verdict = 'phishing' | 'legitimate';

interface StartedSession {
  id: string;
  scenarios: { id: string }[];
}

interface Feedback {
  correct: boolean;
  correctVerdict: Verdict;
  correctIndicators: string[];
  missedIndicators: string[];
  explanation: string;
  pointsAwarded: number;
}

interface AnswerBody {
  scenarioId?: unknown;
  verdict?: unknown;
  flaggedIndicators?: unknown;
  [extra: string]: unknown;
}

/** The test database URL with this file's own schema. */
function schemaUrl(databaseUrl: string): string {
  const url = new URL(databaseUrl);
  url.searchParams.set('schema', SCHEMA);
  return url.toString();
}

describe.skipIf(!TEST_DATABASE_URL)('Submitting a verdict on the test database (US-10)', () => {
  let prisma: PrismaClient;
  let app: Express;
  let annaId: string;
  let annaToken: string;
  let benToken: string;
  let adminId: string;
  let adminToken: string;
  /** Anna's open session with the four scenarios of the pool. */
  let session: StartedSession;
  /** Scenario ids of Anna's session by kind. */
  let phishingIds: string[];
  let legitimateIds: string[];

  function buildApp(): Express {
    const tokens = createTokenService({ secret: SECRET });
    const authService = createAuthService({ users: createUserRepository(prisma), tokens });
    const trainingService = createTrainingService({
      selector: createScenarioSelector(createScenarioRepository(prisma)),
      sessions: createSessionRepository(prisma),
    });
    const router = Router();
    router.use(createAuthRouter(authService));
    router.use(createSessionsRouter(trainingService, createRequireAuth(tokens)));
    // Response validation is on: every feedback and every problem must match the contract.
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

  /** Stores `count` scenarios directly, like the seed does; odd numbers are phishing. */
  async function storeScenarios(count: number, offset = 0): Promise<string[]> {
    const ids: string[] = [];
    for (let n = offset + 1; n <= offset + count; n += 1) {
      const isPhishing = n % 2 === 1;
      const scenario = await prisma.scenario.create({
        data: {
          subject: `Message ${String(n).padStart(2, '0')}`,
          senderName: 'Example Bank',
          senderAddress: 'service@bank.example.com',
          replyTo: null,
          body: 'Please read this message carefully.',
          displayedLinks: [{ label: 'Open the portal', target: 'http://portal.test/login' }],
          isPhishing,
          indicators: isPhishing ? PHISHING_INDICATORS : [],
          difficulty: 'easy',
          explanation: `${EXPLANATION_MARKER} number ${n}`,
          createdById: adminId,
        },
      });
      ids.push(scenario.id);
    }
    return ids;
  }

  async function startSession(
    token: string,
    scenarioCount = SESSION_SIZE,
  ): Promise<StartedSession> {
    const response = await request(app)
      .post(SESSIONS)
      .set('Authorization', `Bearer ${token}`)
      .send({ scenarioCount })
      .expect(201);
    return response.body as StartedSession;
  }

  /** `POST /sessions/{sessionId}/answers`. */
  function answer(token: string | undefined, sessionId: string, body: AnswerBody) {
    const call = request(app).post(`${SESSIONS}/${sessionId}/answers`);
    if (token !== undefined) void call.set('Authorization', `Bearer ${token}`);
    return call.send(body);
  }

  function complete(token: string, sessionId: string) {
    return request(app)
      .post(`${SESSIONS}/${sessionId}/complete`)
      .set('Authorization', `Bearer ${token}`);
  }

  /** Answers every scenario of the session with `phishing` and completes it. */
  async function answerAllAndComplete(token: string, target: StartedSession): Promise<void> {
    for (const scenario of target.scenarios) {
      await answer(token, target.id, { scenarioId: scenario.id, verdict: 'phishing' }).expect(200);
    }
    await complete(token, target.id).expect(200);
  }

  /** The stored answers of a session, each with the scenario it belongs to. */
  function storedAnswers(sessionId: string) {
    return prisma.answer.findMany({
      where: { sessionItem: { sessionId } },
      include: { sessionItem: true },
      orderBy: { answeredAt: 'asc' },
    });
  }

  function storedSession(sessionId: string) {
    return prisma.trainingSession.findUniqueOrThrow({ where: { id: sessionId } });
  }

  /** A refusal is a problem document of the contract and carries no part of the answer key. */
  function expectProblem(response: request.Response, status: number, title: string): void {
    expect(response.status).toBe(status);
    expect(response.type).toBe('application/problem+json');
    expect(response.body).toMatchObject({ title, status });
    for (const field of ANSWER_KEY_FIELDS) expect(response.body).not.toHaveProperty(field);
    expect(response.text).not.toContain(EXPLANATION_MARKER);
    for (const code of PHISHING_INDICATORS) expect(response.text).not.toContain(code);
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
    // The admin: registered like everyone, role set in the database, then logged in.
    adminId = await register(ADMIN);
    await prisma.user.update({ where: { id: adminId }, data: { role: 'admin' } });
    adminToken = await login(ADMIN);

    // The pool is exactly one session, so the session holds all four scenarios in some order.
    await storeScenarios(SESSION_SIZE);
    session = await startSession(annaToken);
    const rows = await prisma.scenario.findMany({
      where: { id: { in: session.scenarios.map((scenario) => scenario.id) } },
      orderBy: { subject: 'asc' },
    });
    phishingIds = rows.filter((row) => row.isPhishing).map((row) => row.id);
    legitimateIds = rows.filter((row) => !row.isPhishing).map((row) => row.id);
  });

  afterAll(async () => {
    await prisma.$executeRawUnsafe(`DROP SCHEMA IF EXISTS "${SCHEMA}" CASCADE`);
    await prisma.$disconnect();
  });

  describe('TC-36 verdict on an open scenario gives 200 with the feedback (AC-10.1)', () => {
    it('starts from an open session of the owner with two phishing and two legitimate scenarios', async () => {
      expect(session.scenarios).toHaveLength(SESSION_SIZE);
      expect(phishingIds).toHaveLength(2);
      expect(legitimateIds).toHaveLength(2);
      expect(await storedSession(session.id)).toMatchObject({ userId: annaId, status: 'created' });
      expect(await prisma.answer.count()).toBe(0);
    });

    it('gives the whole feedback for a right verdict without indicators', async () => {
      const scenarioId = phishingIds[0] as string;
      const row = await prisma.scenario.findUniqueOrThrow({ where: { id: scenarioId } });

      const response = await answer(annaToken, session.id, { scenarioId, verdict: 'phishing' });

      expect(response.status).toBe(200);
      expect(response.type).toBe('application/json');
      expect(Object.keys(response.body as object).sort()).toEqual(FEEDBACK_FIELDS);
      expect(response.body).toEqual({
        correct: true,
        correctVerdict: 'phishing',
        correctIndicators: PHISHING_INDICATORS,
        // Nothing was ticked, so every indicator of the scenario was missed.
        missedIndicators: PHISHING_INDICATORS,
        explanation: row.explanation,
        pointsAwarded: 1,
      } satisfies Feedback);
    });

    it('lists only the indicators the learner did not tick as missed', async () => {
      const response = await answer(annaToken, session.id, {
        scenarioId: phishingIds[0],
        verdict: 'phishing',
        // One indicator of the scenario and one it does not have.
        flaggedIndicators: ['urgent_language', 'generic_greeting'],
      });

      expect(response.status).toBe(200);
      expect(response.body).toMatchObject({
        correct: true,
        correctIndicators: PHISHING_INDICATORS,
        missedIndicators: ['sender_domain_mismatch', 'suspicious_link'],
        pointsAwarded: 1,
      });
    });

    it('misses nothing when every indicator of the scenario is ticked', async () => {
      const response = await answer(annaToken, session.id, {
        scenarioId: phishingIds[0],
        verdict: 'phishing',
        flaggedIndicators: [...PHISHING_INDICATORS].reverse(),
      });

      expect(response.status).toBe(200);
      expect((response.body as Feedback).missedIndicators).toEqual([]);
    });

    it('gives the feedback with the right verdict and no points for a wrong verdict', async () => {
      const response = await answer(annaToken, session.id, {
        scenarioId: phishingIds[0],
        verdict: 'legitimate',
        flaggedIndicators: [],
      });

      expect(response.status).toBe(200);
      const feedback = response.body as Feedback;
      expect(feedback).toMatchObject({
        correct: false,
        correctVerdict: 'phishing',
        correctIndicators: PHISHING_INDICATORS,
        missedIndicators: PHISHING_INDICATORS,
        pointsAwarded: 0,
      });
      expect(feedback.explanation).toContain(EXPLANATION_MARKER);
    });

    it.each<[Verdict, boolean, number]>([
      ['legitimate', true, 1],
      ['phishing', false, 0],
    ])(
      'answers a legitimate scenario with %s: correct %s, %i points',
      async (verdict, correct, points) => {
        const response = await answer(annaToken, session.id, {
          scenarioId: legitimateIds[0],
          verdict,
        });

        expect(response.status).toBe(200);
        expect(response.body).toMatchObject({
          correct,
          correctVerdict: 'legitimate',
          correctIndicators: [],
          missedIndicators: [],
          pointsAwarded: points,
        });
      },
    );

    it('stores the answer once and moves the session to in_progress', async () => {
      const scenarioId = phishingIds[1] as string;

      await answer(annaToken, session.id, {
        scenarioId,
        verdict: 'legitimate',
        flaggedIndicators: ['urgent_language'],
      }).expect(200);

      const answers = await storedAnswers(session.id);
      expect(answers).toHaveLength(1);
      expect(answers[0]).toMatchObject({
        verdict: 'legitimate',
        flaggedIndicators: ['urgent_language'],
        isCorrect: false,
        pointsAwarded: 0,
      });
      expect(answers[0]?.sessionItem.scenarioId).toBe(scenarioId);
      expect(await storedSession(session.id)).toMatchObject({
        status: 'in_progress',
        completedAt: null,
        score: null,
      });
    });

    it('takes one answer for every scenario of the session', async () => {
      for (const scenario of session.scenarios) {
        await answer(annaToken, session.id, {
          scenarioId: scenario.id,
          verdict: 'phishing',
        }).expect(200);
      }

      const answers = await storedAnswers(session.id);
      expect(answers.map((entry) => entry.sessionItem.scenarioId).sort()).toEqual(
        session.scenarios.map((scenario) => scenario.id).sort(),
      );
      expect(answers.filter((entry) => entry.isCorrect)).toHaveLength(phishingIds.length);
    });

    it('answers 401 without a token and stores nothing', async () => {
      const response = await answer(undefined, session.id, {
        scenarioId: phishingIds[0],
        verdict: 'phishing',
      });

      expectProblem(response, 401, 'Unauthorized');
      expect(await prisma.answer.count()).toBe(0);
    });

    it.each<[string, AnswerBody]>([
      ['an unknown verdict', { verdict: 'spam' }],
      ['no verdict', { verdict: undefined }],
      ['an unknown indicator', { verdict: 'phishing', flaggedIndicators: ['looks_odd'] }],
      [
        'a repeated indicator',
        { verdict: 'phishing', flaggedIndicators: ['urgent_language', 'urgent_language'] },
      ],
      ['a result sent by the client', { verdict: 'phishing', isCorrect: true, pointsAwarded: 5 }],
    ])('answers 400 for %s and stores nothing', async (_name, body) => {
      const response = await answer(annaToken, session.id, { scenarioId: phishingIds[0], ...body });

      // Not `expectProblem`: the validator message may list the whole indicator vocabulary,
      // which is public and says nothing about this scenario.
      expect(response.status).toBe(400);
      expect(response.type).toBe('application/problem+json');
      expect(response.body).toMatchObject({ title: 'Bad Request', status: 400 });
      expect(response.text).not.toContain(EXPLANATION_MARKER);
      expect(await prisma.answer.count()).toBe(0);
      expect((await storedSession(session.id)).status).toBe('created');
    });
  });

  describe('TC-37 second verdict for an answered scenario gives 409, first answer stays (AC-10.2)', () => {
    it('answers 409 for the same verdict again and keeps the stored answer', async () => {
      const scenarioId = phishingIds[0] as string;
      await answer(annaToken, session.id, { scenarioId, verdict: 'phishing' }).expect(200);
      const before = await storedAnswers(session.id);

      const response = await answer(annaToken, session.id, { scenarioId, verdict: 'phishing' });

      expectProblem(response, 409, 'Conflict');
      expect((response.body as { detail: string }).detail).toBe(ALREADY_ANSWERED);
      expect(await storedAnswers(session.id)).toEqual(before);
    });

    it('does not let a wrong first answer be replaced by the right one', async () => {
      const scenarioId = phishingIds[0] as string;
      await answer(annaToken, session.id, {
        scenarioId,
        verdict: 'legitimate',
        flaggedIndicators: ['generic_greeting'],
      }).expect(200);
      const before = await storedAnswers(session.id);

      const response = await answer(annaToken, session.id, {
        scenarioId,
        verdict: 'phishing',
        flaggedIndicators: PHISHING_INDICATORS,
      });

      expectProblem(response, 409, 'Conflict');
      const after = await storedAnswers(session.id);
      expect(after).toEqual(before);
      expect(after).toHaveLength(1);
      expect(after[0]).toMatchObject({
        verdict: 'legitimate',
        flaggedIndicators: ['generic_greeting'],
        isCorrect: false,
        pointsAwarded: 0,
      });
    });

    it('refuses every further attempt and still takes the other scenarios', async () => {
      const scenarioId = legitimateIds[0] as string;
      await answer(annaToken, session.id, { scenarioId, verdict: 'legitimate' }).expect(200);

      for (const verdict of ['phishing', 'legitimate', 'phishing'] as const) {
        expectProblem(
          await answer(annaToken, session.id, { scenarioId, verdict }),
          409,
          'Conflict',
        );
      }
      expect(await storedAnswers(session.id)).toHaveLength(1);

      // The refusal is for that scenario only: the session is still open for the rest.
      await answer(annaToken, session.id, {
        scenarioId: legitimateIds[1],
        verdict: 'legitimate',
      }).expect(200);
      expect(await storedAnswers(session.id)).toHaveLength(2);
      expect((await storedSession(session.id)).status).toBe('in_progress');
    });

    it('stores one answer when two verdicts for the same scenario arrive together', async () => {
      const scenarioId = phishingIds[0] as string;

      const responses = await Promise.all([
        answer(annaToken, session.id, { scenarioId, verdict: 'phishing' }),
        answer(annaToken, session.id, { scenarioId, verdict: 'legitimate' }),
      ]);

      expect(responses.map((response) => response.status).sort()).toEqual([200, 409]);
      const refused = responses.find((response) => response.status === 409) as request.Response;
      const accepted = responses.find((response) => response.status === 200) as request.Response;
      expectProblem(refused, 409, 'Conflict');
      expect((refused.body as { detail: string }).detail).toBe(ALREADY_ANSWERED);
      // The stored answer is the one that got the feedback.
      const answers = await storedAnswers(session.id);
      expect(answers).toHaveLength(1);
      expect(answers[0]?.isCorrect).toBe((accepted.body as Feedback).correct);
    });
  });

  describe("TC-38 verdict on another user's session gives 403, nothing stored (AC-10.3)", () => {
    it("answers 403 when Ben answers a scenario of Anna's session and stores nothing", async () => {
      const response = await answer(benToken, session.id, {
        scenarioId: phishingIds[0],
        verdict: 'phishing',
      });

      expectProblem(response, 403, 'Forbidden');
      expect(await prisma.answer.count()).toBe(0);
      // Not even the state of the session changed.
      expect(await storedSession(session.id)).toMatchObject({ userId: annaId, status: 'created' });
    });

    it('answers 403 to an admin too: the role gives no right on a session of a learner', async () => {
      const response = await answer(adminToken, session.id, {
        scenarioId: legitimateIds[0],
        verdict: 'legitimate',
      });

      expectProblem(response, 403, 'Forbidden');
      expect(await prisma.answer.count()).toBe(0);
    });

    it('gives the same 403 whatever the state: answered scenario, unknown scenario, completed session', async () => {
      const outside = (await storeScenarios(1, SESSION_SIZE))[0] as string;
      await answer(annaToken, session.id, {
        scenarioId: phishingIds[0],
        verdict: 'phishing',
      }).expect(200);

      const answered = await answer(benToken, session.id, {
        scenarioId: phishingIds[0],
        verdict: 'legitimate',
      });
      const notInSession = await answer(benToken, session.id, {
        scenarioId: outside,
        verdict: 'phishing',
      });
      const unknown = await answer(benToken, session.id, {
        scenarioId: randomUUID(),
        verdict: 'phishing',
      });

      for (const scenario of session.scenarios.filter((entry) => entry.id !== phishingIds[0])) {
        await answer(annaToken, session.id, {
          scenarioId: scenario.id,
          verdict: 'phishing',
        }).expect(200);
      }
      await complete(annaToken, session.id).expect(200);
      const before = await storedAnswers(session.id);
      const completed = await answer(benToken, session.id, {
        scenarioId: phishingIds[0],
        verdict: 'legitimate',
      });

      // The owner check comes first, so a stranger cannot tell these four cases apart.
      for (const response of [answered, notInSession, unknown, completed]) {
        expectProblem(response, 403, 'Forbidden');
        expect(response.body).toEqual(answered.body);
      }
      expect(await storedAnswers(session.id)).toEqual(before);
    });

    it('keeps the two users apart in both directions, and the owner can still answer', async () => {
      // A second pool is not needed: Ben's session holds the same four scenarios.
      const bens = await startSession(benToken);

      expectProblem(
        await answer(annaToken, bens.id, { scenarioId: phishingIds[0], verdict: 'phishing' }),
        403,
        'Forbidden',
      );
      expectProblem(
        await answer(benToken, session.id, { scenarioId: phishingIds[0], verdict: 'phishing' }),
        403,
        'Forbidden',
      );
      expect(await prisma.answer.count()).toBe(0);

      await answer(annaToken, session.id, {
        scenarioId: phishingIds[0],
        verdict: 'phishing',
      }).expect(200);
      await answer(benToken, bens.id, { scenarioId: phishingIds[0], verdict: 'legitimate' }).expect(
        200,
      );
      // Same scenario, two sessions: each answer is stored in the session of its owner.
      expect(await storedAnswers(session.id)).toMatchObject([{ verdict: 'phishing' }]);
      expect(await storedAnswers(bens.id)).toMatchObject([{ verdict: 'legitimate' }]);
    });
  });

  describe('TC-39 unknown session, or scenario not part of the session, gives 404 (AC-10.4)', () => {
    it('answers 404 for a session that does not exist', async () => {
      const response = await answer(annaToken, randomUUID(), {
        scenarioId: phishingIds[0],
        verdict: 'phishing',
      });

      expectProblem(response, 404, 'Not Found');
      expect(await prisma.answer.count()).toBe(0);
    });

    it('answers 404 for a scenario of the library that is not part of the session', async () => {
      // Stored after the session was started, so it is in the library but not in the session.
      const outside = (await storeScenarios(1, SESSION_SIZE))[0] as string;

      const response = await answer(annaToken, session.id, {
        scenarioId: outside,
        verdict: 'phishing',
        flaggedIndicators: PHISHING_INDICATORS,
      });

      // No feedback: the answer key cannot be read through a session the scenario is not in.
      expectProblem(response, 404, 'Not Found');
      expect(await prisma.answer.count()).toBe(0);
      expect((await storedSession(session.id)).status).toBe('created');
    });

    it('answers 404 for a scenario that does not exist at all', async () => {
      const response = await answer(annaToken, session.id, {
        scenarioId: randomUUID(),
        verdict: 'legitimate',
      });

      expectProblem(response, 404, 'Not Found');
      expect(await prisma.answer.count()).toBe(0);
    });

    it("answers 404 for a scenario that is only in the caller's other session", async () => {
      // Five new scenarios make a pool of nine; a second session of nine holds all of them.
      const added = await storeScenarios(5, SESSION_SIZE);
      const second = await startSession(annaToken, SESSION_SIZE + added.length);
      const onlyInSecond = added[0] as string;

      const response = await answer(annaToken, session.id, {
        scenarioId: onlyInSecond,
        verdict: 'phishing',
      });

      expectProblem(response, 404, 'Not Found');
      expect(await prisma.answer.count()).toBe(0);
      // In the session it belongs to, the same scenario is answered normally.
      await answer(annaToken, second.id, { scenarioId: onlyInSecond, verdict: 'phishing' }).expect(
        200,
      );
      expect(await storedAnswers(session.id)).toHaveLength(0);
      expect(await storedAnswers(second.id)).toHaveLength(1);
    });

    it('answers 400, not 404, when the identifiers are not UUIDs (contract)', async () => {
      const badSession = await answer(annaToken, 'not-a-uuid', {
        scenarioId: phishingIds[0],
        verdict: 'phishing',
      });
      const badScenario = await answer(annaToken, session.id, {
        scenarioId: 'not-a-uuid',
        verdict: 'phishing',
      });

      expectProblem(badSession, 400, 'Bad Request');
      expectProblem(badScenario, 400, 'Bad Request');
      expect(await prisma.answer.count()).toBe(0);
    });
  });

  describe('TC-40 verdict on a completed session gives 409 (AC-10.5)', () => {
    beforeEach(async () => {
      await answerAllAndComplete(annaToken, session);
    });

    it('answers 409 for a scenario of the completed session and changes nothing', async () => {
      const before = await storedAnswers(session.id);
      const result = await storedSession(session.id);
      expect(result).toMatchObject({ status: 'completed', correctCount: 2, score: 50 });

      const response = await answer(annaToken, session.id, {
        scenarioId: legitimateIds[0],
        verdict: 'legitimate',
      });

      expectProblem(response, 409, 'Conflict');
      // The reason is the state of the session, not the earlier answer.
      expect((response.body as { detail: string }).detail).toBe(SESSION_COMPLETED);
      expect(await storedAnswers(session.id)).toEqual(before);
      expect(await storedSession(session.id)).toEqual(result);
    });

    it('answers 409, not 404, for a scenario that is not part of the completed session', async () => {
      const outside = (await storeScenarios(1, SESSION_SIZE))[0] as string;
      const before = await storedAnswers(session.id);

      const response = await answer(annaToken, session.id, {
        scenarioId: outside,
        verdict: 'phishing',
      });

      expectProblem(response, 409, 'Conflict');
      expect((response.body as { detail: string }).detail).toBe(SESSION_COMPLETED);
      expect(await storedAnswers(session.id)).toEqual(before);
    });

    it('closes only that session: a new session of the same user takes answers', async () => {
      const next = await startSession(annaToken);

      await answer(annaToken, next.id, {
        scenarioId: legitimateIds[0],
        verdict: 'legitimate',
      }).expect(200);

      expect(await storedAnswers(next.id)).toHaveLength(1);
      expect(await storedAnswers(session.id)).toHaveLength(SESSION_SIZE);
      expect((await storedSession(session.id)).status).toBe('completed');
    });
  });
});
