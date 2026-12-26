import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { PrismaClient, type Difficulty, type IndicatorCode } from '@prisma/client';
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
import {
  createScenarioSelector,
  createSeededRandom,
  type RandomSource,
} from '../../src/services/scenarioSelector.js';
import { createTokenService } from '../../src/services/tokenService.js';
import { createTrainingService } from '../../src/services/trainingService.js';

/**
 * Starting a session (US-08) through the real pipeline: contract validator → route →
 * middleware → controller → service → repository → PostgreSQL. Covers TC-27, TC-28, TC-30 and
 * TC-31 of `docs/qa/Test-Plan.md` (AC-08.1, AC-08.2, AC-08.4, AC-08.5) and repeats TC-29
 * (AC-08.3, unit-tested in T-19) once over HTTP. The main subject is TC-30: the answer key
 * (`isPhishing`, `indicators`, `explanation`) is in no `startSession` response (FR-78, NFR-27).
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
 * tables too. This file therefore works in its own PostgreSQL schema (`session_start_test`)
 * of the test database, migrated like the real one, and empties its tables before every test.
 */

const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL;
const API_DIR = fileURLToPath(new URL('../..', import.meta.url));
const SCHEMA = 'session_start_test';

const API = '/api/v1';
const REGISTER = `${API}/auth/register`;
const LOGIN = `${API}/auth/login`;
const SESSIONS = `${API}/sessions`;

const SECRET = 'integration-test-secret-not-used-anywhere-else';

const ANNA = { username: 'anna', email: 'anna@example.com', password: 'Correct-Horse-Battery-42' };
const ADMIN = {
  username: 'root-admin',
  email: 'admin@example.com',
  password: 'Admin-Only-Passw0rd-9',
};

/** The three fields of the answer key (AC-08.4). */
const ANSWER_KEY_FIELDS = ['isPhishing', 'indicators', 'explanation'];

/** The properties of `ScenarioPublic` in `api/openapi.yaml`: all a learner may see. */
const PUBLIC_SCENARIO_FIELDS = [
  'id',
  'subject',
  'senderName',
  'senderAddress',
  'replyTo',
  'body',
  'displayedLinks',
];

/** A text that exists only in the `explanation` column of the stored scenarios. */
const EXPLANATION_MARKER = 'ANSWER-KEY-MARKER';

/** Every indicator code of the contract; each stored phishing scenario carries some of them. */
const INDICATOR_CODES: IndicatorCode[] = [
  'sender_domain_mismatch',
  'urgent_language',
  'suspicious_link',
  'credential_request',
  'unexpected_attachment',
  'generic_greeting',
  'spelling_grammar',
  'too_good_to_be_true',
  'mismatched_reply_to',
];

const DIFFICULTIES: Difficulty[] = ['easy', 'medium', 'hard'];

/** More than the largest session (20), so the count limit is reached before the pool limit. */
const POOL_SIZE = 22;

interface PublicScenario {
  id: string;
  subject: string;
  [field: string]: unknown;
}

interface StartedSession {
  id: string;
  startedAt: string;
  scenarios: PublicScenario[];
}

interface Problem {
  type?: string;
  title?: string;
  status?: number;
  detail?: string;
  errors?: { field: string; message: string }[];
}

/** `is_phishing`, `IsPhishing` and `isPhishing` are the same name for the scan. */
function normalise(key: string): string {
  return key.replace(/[^a-z0-9]/gi, '').toLowerCase();
}

/**
 * The recursive key scan: the path of every key, at any depth of objects and arrays, whose
 * name is one of the answer-key fields. An empty result means the value carries no answer key.
 */
function answerKeyPaths(value: unknown, path = '$'): string[] {
  if (Array.isArray(value)) {
    return value.flatMap((entry, index) => answerKeyPaths(entry, `${path}[${index}]`));
  }
  if (typeof value !== 'object' || value === null) return [];
  const forbidden = ANSWER_KEY_FIELDS.map(normalise);
  return Object.entries(value).flatMap(([key, child]) => [
    ...(forbidden.includes(normalise(key)) ? [`${path}.${key}`] : []),
    ...answerKeyPaths(child, `${path}.${key}`),
  ]);
}

/** The test database URL with this file's own schema. */
function schemaUrl(databaseUrl: string): string {
  const url = new URL(databaseUrl);
  url.searchParams.set('schema', SCHEMA);
  return url.toString();
}

describe.skipIf(!TEST_DATABASE_URL)('Starting a session on the test database (US-08)', () => {
  let prisma: PrismaClient;
  let app: Express;
  let annaId: string;
  let annaToken: string;
  let adminId: string;
  let adminToken: string;

  /** The API on the test database; `random` replaces the random source of the selection. */
  function buildApp(random?: RandomSource, logger = { error: vi.fn() }): Express {
    const tokens = createTokenService({ secret: SECRET });
    const authService = createAuthService({ users: createUserRepository(prisma), tokens });
    const trainingService = createTrainingService({
      selector: createScenarioSelector(createScenarioRepository(prisma), random),
      sessions: createSessionRepository(prisma),
    });
    const router = Router();
    router.use(createAuthRouter(authService));
    router.use(createSessionsRouter(trainingService, createRequireAuth(tokens)));
    // Response validation is off on purpose: a leaked field must reach the assertions of this
    // file instead of being turned into a 500 by the validator.
    return createApp({ router, logger, validateResponses: false });
  }

  async function login(user: typeof ANNA): Promise<string> {
    const response = await request(app)
      .post(LOGIN)
      .send({ username: user.username, password: user.password })
      .expect(200);
    return (response.body as { accessToken: string }).accessToken;
  }

  /** `POST /sessions`; without `body` the request has no body at all. */
  function start(token: string | undefined, body?: object, target: Express = app) {
    const call = request(target).post(SESSIONS);
    if (token !== undefined) void call.set('Authorization', `Bearer ${token}`);
    return body === undefined ? call : call.send(body);
  }

  /**
   * Stores `count` scenarios directly, like the seed does. Scenario n is phishing unless n is
   * a multiple of 3, has the difficulties in turn, and its answer key is filled in every
   * column, so a leak of any of the three fields would be visible.
   */
  async function storeScenarios(count: number, offset = 0): Promise<string[]> {
    const ids: string[] = [];
    for (let n = offset + 1; n <= offset + count; n += 1) {
      const isPhishing = n % 3 !== 0;
      const scenario = await prisma.scenario.create({
        data: {
          subject: `Message ${String(n).padStart(2, '0')}`,
          senderName: 'Example Bank',
          senderAddress: 'service@bank.example.com',
          replyTo: n % 2 === 0 ? 'reply@bank.example.org' : null,
          body: 'Please read this message carefully.',
          displayedLinks: [{ label: 'Open the portal', target: 'http://portal.test/login' }],
          isPhishing,
          indicators: isPhishing
            ? [
                INDICATOR_CODES[n % INDICATOR_CODES.length] as IndicatorCode,
                INDICATOR_CODES[(n + 4) % INDICATOR_CODES.length] as IndicatorCode,
              ]
            : [],
          difficulty: DIFFICULTIES[n % DIFFICULTIES.length] as Difficulty,
          explanation: `${EXPLANATION_MARKER} number ${n}`,
          createdById: adminId,
        },
      });
      ids.push(scenario.id);
    }
    return ids;
  }

  function storedSessions() {
    return prisma.trainingSession.findMany({
      include: { items: { orderBy: { position: 'asc' } } },
    });
  }

  async function expectNothingStored(): Promise<void> {
    expect(await prisma.trainingSession.count()).toBe(0);
    expect(await prisma.sessionItem.count()).toBe(0);
  }

  function ids(session: StartedSession): string[] {
    return session.scenarios.map((scenario) => scenario.id);
  }

  /** Everything TC-30 asks of one `startSession` response. */
  function expectNoAnswerKey(response: request.Response): void {
    expect(response.status).toBe(201);
    const session = response.body as StartedSession;
    expect(session.scenarios.length).toBeGreaterThan(0);

    // 1. The recursive key scan over the whole body, not only over the scenarios.
    expect(answerKeyPaths(response.body)).toEqual([]);
    // 2. Allow-list: the session and every scenario carry contract fields only, so the answer
    //    key cannot hide under another name (for example `difficulty` or `answer`).
    expect(Object.keys(session).sort()).toEqual(['id', 'scenarios', 'startedAt']);
    for (const scenario of session.scenarios) {
      expect(PUBLIC_SCENARIO_FIELDS).toEqual(expect.arrayContaining(Object.keys(scenario)));
      for (const link of scenario.displayedLinks as object[]) {
        expect(Object.keys(link).sort()).toEqual(['label', 'target']);
      }
    }
    // 3. The values: no explanation text and no indicator code anywhere in the raw response.
    expect(response.text).not.toContain(EXPLANATION_MARKER);
    for (const code of INDICATOR_CODES) expect(response.text).not.toContain(code);
    for (const field of ANSWER_KEY_FIELDS) expect(response.text).not.toContain(field);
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

    const anna = await request(app).post(REGISTER).send(ANNA).expect(201);
    annaId = (anna.body as { id: string }).id;
    annaToken = await login(ANNA);

    // The admin: registered like everyone, role set in the database, then logged in.
    const admin = await request(app).post(REGISTER).send(ADMIN).expect(201);
    adminId = (admin.body as { id: string }).id;
    await prisma.user.update({ where: { id: adminId }, data: { role: 'admin' } });
    adminToken = await login(ADMIN);

    await storeScenarios(POOL_SIZE);
  });

  afterAll(async () => {
    await prisma.$executeRawUnsafe(`DROP SCHEMA IF EXISTS "${SCHEMA}" CASCADE`);
    await prisma.$disconnect();
  });

  describe('TC-27 start without a number gives 201 with 10 different scenarios (AC-08.1)', () => {
    it.each([
      ['no request body', undefined],
      ['an empty object', {}],
    ])('answers 201 with the session and 10 different scenarios for %s', async (_name, body) => {
      const response = await start(annaToken, body);

      expect(response.status).toBe(201);
      expect(response.type).toBe('application/json');
      const session = response.body as StartedSession;
      expect(session.id).toMatch(/^[0-9a-f-]{36}$/);
      expect(Number.isNaN(Date.parse(session.startedAt))).toBe(false);
      expect(session.scenarios).toHaveLength(10);
      expect(new Set(ids(session)).size).toBe(10);
    });

    it('stores the session for the caller with the returned scenarios in the same order', async () => {
      const session = (await start(annaToken).expect(201)).body as StartedSession;

      const stored = await storedSessions();
      expect(stored).toHaveLength(1);
      expect(stored[0]).toMatchObject({
        id: session.id,
        userId: annaId,
        scenarioCount: 10,
        completedAt: null,
      });
      expect(stored[0]?.items.map((item) => item.scenarioId)).toEqual(ids(session));
    });

    it('returns only scenarios of the pool, each with its stored public fields', async () => {
      const session = (await start(annaToken).expect(201)).body as StartedSession;

      for (const scenario of session.scenarios) {
        const row = await prisma.scenario.findUniqueOrThrow({ where: { id: scenario.id } });
        expect(scenario).toMatchObject({
          subject: row.subject,
          senderName: row.senderName,
          senderAddress: row.senderAddress,
          body: row.body,
          displayedLinks: [{ label: 'Open the portal', target: 'http://portal.test/login' }],
        });
      }
    });

    it('answers 401 without a token and creates no session', async () => {
      const response = await start(undefined);

      expect(response.status).toBe(401);
      expect(response.type).toBe('application/problem+json');
      await expectNothingStored();
    });
  });

  describe('TC-28 count 1 and 20 give exactly that many; 0, 21 and 2.5 give 400 (AC-08.2)', () => {
    it.each([1, 2, 10, 19, 20])('returns exactly %i different scenarios', async (scenarioCount) => {
      const response = await start(annaToken, { scenarioCount });

      expect(response.status).toBe(201);
      const session = response.body as StartedSession;
      expect(session.scenarios).toHaveLength(scenarioCount);
      expect(new Set(ids(session)).size).toBe(scenarioCount);
      const stored = await storedSessions();
      expect(stored).toHaveLength(1);
      expect(stored[0]?.scenarioCount).toBe(scenarioCount);
      expect(stored[0]?.items).toHaveLength(scenarioCount);
    });

    it.each([
      ['0', 0],
      ['21', 21],
      ['2.5', 2.5],
      ['-1', -1],
      ['the text "5"', '5'],
      ['null', null],
    ])('answers 400 for %s and creates no session', async (_name, scenarioCount) => {
      const response = await start(annaToken, { scenarioCount });

      expect(response.status).toBe(400);
      expect(response.type).toBe('application/problem+json');
      const problem = response.body as Problem;
      expect(problem).toMatchObject({ title: 'Bad Request', status: 400 });
      expect((problem.errors ?? []).map((entry) => entry.field).join()).toContain('scenarioCount');
      await expectNothingStored();
    });
  });

  describe('TC-29 same seed and pool give the same scenarios in the same order (AC-08.3)', () => {
    it('repeats the selection over HTTP when the selector gets the same seeded source', async () => {
      const first = (await start(annaToken, undefined, buildApp(createSeededRandom(2026))).expect(
        201,
      )) as { body: StartedSession };
      const second = (await start(annaToken, undefined, buildApp(createSeededRandom(2026))).expect(
        201,
      )) as { body: StartedSession };
      const other = (await start(annaToken, undefined, buildApp(createSeededRandom(7))).expect(
        201,
      )) as { body: StartedSession };

      expect(ids(first.body)).toHaveLength(10);
      expect(new Set(ids(first.body)).size).toBe(10);
      expect(ids(second.body)).toEqual(ids(first.body));
      expect(second.body.id).not.toBe(first.body.id);
      // The seed is what decides: another seed gives another selection.
      expect(ids(other.body)).not.toEqual(ids(first.body));
    });
  });

  describe('TC-30 startSession response contains no answer key at any depth (AC-08.4)', () => {
    it('has a key scan that finds the fields at any depth, in any spelling', () => {
      expect(
        answerKeyPaths({
          id: 'x',
          isPhishing: true,
          scenarios: [
            { subject: 'a', displayedLinks: [{ label: 'l', meta: { explanation: 'e' } }] },
            { subject: 'b', answer: { is_phishing: false, Indicators: [] } },
          ],
        }),
      ).toEqual([
        '$.isPhishing',
        '$.scenarios[0].displayedLinks[0].meta.explanation',
        '$.scenarios[1].answer.is_phishing',
        '$.scenarios[1].answer.Indicators',
      ]);
      expect(
        answerKeyPaths({ id: 'x', scenarios: [{ subject: 'a', body: 'explanation' }] }),
      ).toEqual([]);
    });

    it('stores an answer key for every scenario, so there is something that could leak', async () => {
      const rows = await prisma.scenario.findMany();

      expect(rows).toHaveLength(POOL_SIZE);
      expect(rows.every((row) => row.explanation.includes(EXPLANATION_MARKER))).toBe(true);
      expect(rows.some((row) => row.isPhishing)).toBe(true);
      expect(rows.some((row) => !row.isPhishing)).toBe(true);
      expect(new Set(rows.flatMap((row) => row.indicators))).toEqual(new Set(INDICATOR_CODES));
    });

    it.each([
      ['the default session', undefined],
      ['the smallest session', { scenarioCount: 1 }],
      ['the largest session', { scenarioCount: 20 }],
      ['a session with a difficulty', { scenarioCount: 5, difficulty: 'medium' }],
    ])('returns no answer-key field and no answer-key value for %s', async (_name, body) => {
      expectNoAnswerKey(await start(annaToken, body));
    });

    it('returns no answer key to an admin either: startSession is a learner response', async () => {
      expectNoAnswerKey(await start(adminToken, { scenarioCount: 20 }));
    });

    it('covers every stored scenario: each one is returned at least once without its key', async () => {
      const seen = new Set<string>();
      // 22 scenarios, 20 per session: a few sessions return every scenario at least once.
      for (let round = 0; round < 12 && seen.size < POOL_SIZE; round += 1) {
        const response = await start(annaToken, { scenarioCount: 20 });
        expectNoAnswerKey(response);
        for (const id of ids(response.body as StartedSession)) seen.add(id);
      }

      expect(seen.size).toBe(POOL_SIZE);
    });

    it('drops answer-key fields that are nested in the stored displayed links', async () => {
      await prisma.scenario.updateMany({
        data: {
          displayedLinks: [
            {
              label: 'Open the portal',
              target: 'http://portal.test/login',
              isPhishing: true,
              explanation: `${EXPLANATION_MARKER} nested`,
              meta: { indicators: ['suspicious_link'] },
            },
          ],
        },
      });

      expectNoAnswerKey(await start(annaToken, { scenarioCount: 20 }));
    });

    it('keeps the answer key out of the refused answers too (400, 401, 422)', async () => {
      const responses = [
        await start(annaToken, { scenarioCount: 21 }),
        await start(undefined),
        await start(annaToken, { scenarioCount: 20, difficulty: 'hard' }),
      ];

      expect(responses.map((response) => response.status)).toEqual([400, 401, 422]);
      for (const response of responses) {
        expect(answerKeyPaths(response.body)).toEqual([]);
        expect(response.text).not.toContain(EXPLANATION_MARKER);
        expect(response.text).not.toContain('Message ');
      }
    });
  });

  describe('TC-31 pool smaller than the requested number gives 422, no session (AC-08.5)', () => {
    async function keepOnly(count: number): Promise<void> {
      const rows = await prisma.scenario.findMany({ orderBy: { subject: 'asc' }, skip: count });
      await prisma.scenario.deleteMany({ where: { id: { in: rows.map((row) => row.id) } } });
    }

    function expectUnprocessable(response: request.Response): void {
      expect(response.status).toBe(422);
      expect(response.type).toBe('application/problem+json');
      expect(response.body).toMatchObject({
        title: 'Unprocessable Content',
        status: 422,
        detail: 'Not enough scenarios are available for this request',
      });
      // Only the problem fields of RFC 9457: no partly filled session in the answer.
      expect(
        Object.keys(response.body as object).filter(
          (key) => !['type', 'title', 'status', 'detail', 'instance'].includes(key),
        ),
      ).toEqual([]);
    }

    it('answers 422 for the default of 10 when the pool has 9 scenarios', async () => {
      await keepOnly(9);

      expectUnprocessable(await start(annaToken));
      await expectNothingStored();
    });

    it('answers 422 for one more than the pool and 201 for exactly the pool', async () => {
      await keepOnly(5);

      expectUnprocessable(await start(annaToken, { scenarioCount: 6 }));
      await expectNothingStored();

      const response = await start(annaToken, { scenarioCount: 5 });
      expect(response.status).toBe(201);
      expect((response.body as StartedSession).scenarios).toHaveLength(5);
      expect(await prisma.trainingSession.count()).toBe(1);
    });

    it('answers 422 for any number when the pool is empty', async () => {
      await keepOnly(0);

      expectUnprocessable(await start(annaToken, { scenarioCount: 1 }));
      await expectNothingStored();
    });

    it('does not count deleted scenarios: the pool is all scenarios that are not deleted', async () => {
      // 22 stored, 13 of them soft-deleted: the pool is 9.
      const rows = await prisma.scenario.findMany({ orderBy: { subject: 'asc' }, skip: 9 });
      const deletedIds = rows.map((row) => row.id);
      await prisma.scenario.updateMany({
        where: { id: { in: deletedIds } },
        data: { deletedAt: new Date() },
      });

      expectUnprocessable(await start(annaToken, { scenarioCount: 10 }));
      await expectNothingStored();

      const response = await start(annaToken, { scenarioCount: 9 });
      expect(response.status).toBe(201);
      const returned = ids(response.body as StartedSession);
      expect(returned).toHaveLength(9);
      expect(returned.filter((id) => deletedIds.includes(id))).toEqual([]);
    });

    it('leaves the sessions of other users as they are when a start is refused', async () => {
      const kept = (await start(adminToken, { scenarioCount: 3 }).expect(201))
        .body as StartedSession;
      const before = await storedSessions();

      expectUnprocessable(await start(annaToken, { scenarioCount: 20, difficulty: 'easy' }));

      expect(await storedSessions()).toEqual(before);
      expect(before.map((session) => session.id)).toEqual([kept.id]);
    });
  });

  describe('a still valid token of an account that no longer exists (audit P3-05)', () => {
    it('answers 401 like a bad token, creates no session and logs no error', async () => {
      const logger = { error: vi.fn() };
      const target = buildApp(undefined, logger);
      // Anna owns no session and no scenario, so the account can be removed; her token stays
      // valid until it expires (ADR-0003).
      await prisma.user.delete({ where: { id: annaId } });

      const response = await start(annaToken, undefined, target);

      expect(response.status).toBe(401);
      expect(response.type).toBe('application/problem+json');
      expect(response.body).toMatchObject({ title: 'Unauthorized', status: 401 });
      expect(logger.error).not.toHaveBeenCalled();
      await expectNothingStored();
    });
  });
});
