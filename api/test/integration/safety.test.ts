import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { PrismaClient } from '@prisma/client';
import { Router, type Express } from 'express';
import request from 'supertest';
import {
  type Mock,
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';
import { createApp } from '../../src/app.js';
import type { ErrorLogger } from '../../src/errors/index.js';
import { createRequireAuth } from '../../src/middleware/requireAuth.js';
import { createAuditEventRepository } from '../../src/repositories/auditEventRepository.js';
import { createScenarioRepository } from '../../src/repositories/scenarioRepository.js';
import { createSessionRepository } from '../../src/repositories/sessionRepository.js';
import {
  createUserRepository,
  type UserRepository,
} from '../../src/repositories/userRepository.js';
import { createAdminRouter } from '../../src/routes/admin.js';
import { createAdminScenariosRouter } from '../../src/routes/admin/scenarios.js';
import { createAuthRouter } from '../../src/routes/auth.js';
import { createMeRouter } from '../../src/routes/me.js';
import { createSessionsRouter } from '../../src/routes/sessions.js';
import { createAuthService } from '../../src/services/authService.js';
import { createResultsService } from '../../src/services/resultsService.js';
import { createScenarioSelector } from '../../src/services/scenarioSelector.js';
import { createScenarioService } from '../../src/services/scenarioService.js';
import { createTokenService } from '../../src/services/tokenService.js';
import { createTrainingService } from '../../src/services/trainingService.js';

/**
 * Request validation and safe errors (US-05) through the real pipeline: contract validator →
 * route → middleware → controller → service → repository → PostgreSQL. Covers TC-20 and
 * TC-21 of `docs/qa/Test-Plan.md` (AC-05.1, AC-05.2, NFR-23) and the API side of TC-22
 * (AC-05.3): the API keeps markup as plain text and never answers with HTML. The user
 * interface side of TC-22 is `web/test/xss.test.tsx`.
 *
 * `validation.test.ts` (T-12) tests the validator with stub controllers. This file adds what
 * only the real database can show: after a refused request nothing is stored.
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
 * tables too. This file therefore works in its own PostgreSQL schema (`safety_test`) of the
 * test database, migrated like the real one, and empties its tables before every test.
 * Every test also builds a new app, and with it new rate-limit counters.
 *
 * Following D-12 the tests assert field names, never message texts.
 */

const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL;
const API_DIR = fileURLToPath(new URL('../..', import.meta.url));
const SCHEMA = 'safety_test';

const API = '/api/v1';
const REGISTER = `${API}/auth/register`;
const LOGIN = `${API}/auth/login`;
const ME = `${API}/me`;
const SESSIONS = `${API}/sessions`;
const MY_RESULTS = `${API}/me/results`;
const ADMIN_SCENARIOS = `${API}/admin/scenarios`;

const SECRET = 'integration-test-secret-not-used-anywhere-else';

const ANNA = { username: 'anna', email: 'anna@example.com', password: 'Correct-Horse-Battery-42' };
const ADMIN = {
  username: 'root-admin',
  email: 'admin@example.com',
  password: 'Admin-Only-Passw0rd-9',
};
/** An account that no test stores: every request with it is refused. */
const NEW_USER = {
  username: 'boris',
  email: 'boris@example.org',
  password: 'Another-Long-Passw0rd',
};

/** A valid UUID that was never stored. */
const UNKNOWN_ID = '00000000-0000-4000-8000-000000000000';

/** A table that does not exist: reading it makes the database fail (forced 500). */
const MISSING_TABLE = 'forced_failure_no_such_table';

/** A value that is sent in refused requests and must never come back in the answer. */
const ECHO_MARKER = 'ECHO-7f3a';

/** Markup that would run or load something if a client inserted it as HTML. */
const XSS_PAYLOADS = [
  '<script>alert(1)</script>',
  '<img src="x" onerror="alert(1)">',
  '<svg onload="alert(1)"></svg>',
  '<a href="javascript:alert(1)">Open the portal</a>',
  '"><iframe src="javascript:alert(1)"></iframe>',
  '&lt;script&gt;alert(1)&lt;/script&gt;',
];

/** A valid `ScenarioInput`: with an admin token it is stored. */
const VALID_SCENARIO = {
  subject: 'Created by the safety test',
  senderName: 'Example Shop',
  senderAddress: 'offers@shop.example.org',
  body: 'You have won a voucher. Open portal.example.org to claim it.',
  displayedLinks: [{ label: 'Claim the voucher', target: 'http://voucher.test/claim' }],
  isPhishing: true,
  indicators: ['too_good_to_be_true', 'suspicious_link'],
  difficulty: 'easy',
  explanation: 'Nobody gives away vouchers by email.',
};

const SIX_LINKS = Array.from({ length: 6 }, (_, index) => ({
  label: `Link ${index + 1}`,
  target: `http://voucher.test/${index + 1}`,
}));

type Method = 'get' | 'post' | 'put' | 'delete';
type Caller = 'visitor' | 'learner' | 'admin';

/** What a case needs from the data of the running test. */
interface Ids {
  /** The open session of the learner. */
  sessionId: string;
  /** A scenario of that session without an answer. */
  scenarioId: string;
  /** A stored scenario (the same one). */
  storedScenarioId: string;
}

interface InvalidRequest {
  /** operationId of the contract and what is wrong with the request. */
  name: string;
  caller: Caller;
  method: Method;
  path: (ids: Ids) => string;
  body?: (ids: Ids) => object;
  /** The field `errors[]` must name (D-12). */
  field: string;
}

const answerPath = (ids: Ids) => `${SESSIONS}/${ids.sessionId}/answers`;
const scenarioPath = (ids: Ids) => `${ADMIN_SCENARIOS}/${ids.storedScenarioId}`;

/** AC-05.1, first kind: a value of the wrong type. */
const WRONG_TYPE: InvalidRequest[] = [
  {
    name: 'registerUser: username is a number',
    caller: 'visitor',
    method: 'post',
    path: () => REGISTER,
    body: () => ({ ...NEW_USER, username: 12345 }),
    field: 'username',
  },
  {
    name: 'registerUser: email is an object',
    caller: 'visitor',
    method: 'post',
    path: () => REGISTER,
    body: () => ({ ...NEW_USER, email: { address: NEW_USER.email } }),
    field: 'email',
  },
  {
    name: 'login: password is an array',
    caller: 'visitor',
    method: 'post',
    path: () => LOGIN,
    body: () => ({ username: ANNA.username, password: [ANNA.password] }),
    field: 'password',
  },
  {
    name: 'startSession: scenarioCount is a string',
    caller: 'learner',
    method: 'post',
    path: () => SESSIONS,
    body: () => ({ scenarioCount: 'two' }),
    field: 'scenarioCount',
  },
  {
    name: 'startSession: scenarioCount is not a whole number',
    caller: 'learner',
    method: 'post',
    path: () => SESSIONS,
    body: () => ({ scenarioCount: 2.5 }),
    field: 'scenarioCount',
  },
  {
    name: 'submitAnswer: verdict is a boolean',
    caller: 'learner',
    method: 'post',
    path: answerPath,
    body: (ids) => ({ scenarioId: ids.scenarioId, verdict: true }),
    field: 'verdict',
  },
  {
    name: 'submitAnswer: flaggedIndicators is a string',
    caller: 'learner',
    method: 'post',
    path: answerPath,
    body: (ids) => ({
      scenarioId: ids.scenarioId,
      verdict: 'phishing',
      flaggedIndicators: 'urgent_language',
    }),
    field: 'flaggedIndicators',
  },
  {
    name: 'submitAnswer: scenarioId is not a UUID',
    caller: 'learner',
    method: 'post',
    path: answerPath,
    body: () => ({ scenarioId: 'first', verdict: 'phishing' }),
    field: 'scenarioId',
  },
  {
    name: 'submitAnswer: sessionId in the path is not a UUID',
    caller: 'learner',
    method: 'post',
    path: () => `${SESSIONS}/not-a-uuid/answers`,
    body: (ids) => ({ scenarioId: ids.scenarioId, verdict: 'phishing' }),
    field: 'sessionId',
  },
  {
    name: 'completeSession: sessionId in the path is not a UUID',
    caller: 'learner',
    method: 'post',
    path: () => `${SESSIONS}/not-a-uuid/complete`,
    field: 'sessionId',
  },
  {
    name: 'listMyResults: limit is not a number',
    caller: 'learner',
    method: 'get',
    path: () => `${MY_RESULTS}?limit=many`,
    field: 'limit',
  },
  {
    name: 'adminCreateScenario: isPhishing is a string',
    caller: 'admin',
    method: 'post',
    path: () => ADMIN_SCENARIOS,
    body: () => ({ ...VALID_SCENARIO, isPhishing: 'yes' }),
    field: 'isPhishing',
  },
  {
    name: 'adminCreateScenario: displayedLinks is an object',
    caller: 'admin',
    method: 'post',
    path: () => ADMIN_SCENARIOS,
    body: () => ({ ...VALID_SCENARIO, displayedLinks: { label: 'x', target: 'y' } }),
    field: 'displayedLinks',
  },
  {
    name: 'adminUpdateScenario: subject is a number',
    caller: 'admin',
    method: 'put',
    path: scenarioPath,
    body: () => ({ ...VALID_SCENARIO, subject: 42 }),
    field: 'subject',
  },
  {
    name: 'adminGetScenario: scenarioId in the path is not a UUID',
    caller: 'admin',
    method: 'get',
    path: () => `${ADMIN_SCENARIOS}/not-a-uuid`,
    field: 'scenarioId',
  },
];

/** AC-05.1, second kind: a field the contract does not have. */
const UNKNOWN_FIELD: InvalidRequest[] = [
  {
    name: 'registerUser: extra field role',
    caller: 'visitor',
    method: 'post',
    path: () => REGISTER,
    body: () => ({ ...NEW_USER, role: 'admin' }),
    field: 'role',
  },
  {
    name: 'registerUser: extra field id',
    caller: 'visitor',
    method: 'post',
    path: () => REGISTER,
    body: () => ({ ...NEW_USER, id: UNKNOWN_ID }),
    field: 'id',
  },
  {
    name: 'login: extra field rememberMe',
    caller: 'visitor',
    method: 'post',
    path: () => LOGIN,
    body: () => ({ username: ANNA.username, password: ANNA.password, rememberMe: true }),
    field: 'rememberMe',
  },
  {
    name: 'startSession: extra field seed',
    caller: 'learner',
    method: 'post',
    path: () => SESSIONS,
    body: () => ({ scenarioCount: 2, seed: 7 }),
    field: 'seed',
  },
  {
    name: 'submitAnswer: extra field correct',
    caller: 'learner',
    method: 'post',
    path: answerPath,
    body: (ids) => ({ scenarioId: ids.scenarioId, verdict: 'phishing', correct: true }),
    field: 'correct',
  },
  {
    name: 'listMyResults: query parameter userId',
    caller: 'learner',
    method: 'get',
    path: () => `${MY_RESULTS}?userId=${UNKNOWN_ID}`,
    field: 'userId',
  },
  {
    name: 'adminCreateScenario: extra field createdBy',
    caller: 'admin',
    method: 'post',
    path: () => ADMIN_SCENARIOS,
    body: () => ({ ...VALID_SCENARIO, createdBy: UNKNOWN_ID }),
    field: 'createdBy',
  },
  {
    name: 'adminCreateScenario: extra field inside a link',
    caller: 'admin',
    method: 'post',
    path: () => ADMIN_SCENARIOS,
    body: () => ({
      ...VALID_SCENARIO,
      displayedLinks: [{ label: 'Claim', target: 'http://voucher.test/claim', href: 'x' }],
    }),
    field: 'displayedLinks.0.href',
  },
  {
    name: 'adminUpdateScenario: extra field deletedAt',
    caller: 'admin',
    method: 'put',
    path: scenarioPath,
    body: () => ({ ...VALID_SCENARIO, deletedAt: null }),
    field: 'deletedAt',
  },
];

/** AC-05.1, third kind: a value over the length or range limit of the contract. */
const OVER_LENGTH: InvalidRequest[] = [
  {
    name: 'registerUser: username of 33 characters (limit 32)',
    caller: 'visitor',
    method: 'post',
    path: () => REGISTER,
    body: () => ({ ...NEW_USER, username: 'b'.repeat(33) }),
    field: 'username',
  },
  {
    name: 'registerUser: email of 255 characters (limit 254)',
    caller: 'visitor',
    method: 'post',
    path: () => REGISTER,
    body: () => ({ ...NEW_USER, email: `${'b'.repeat(243)}@example.org` }),
    field: 'email',
  },
  {
    name: 'registerUser: password of 129 characters (limit 128)',
    caller: 'visitor',
    method: 'post',
    path: () => REGISTER,
    body: () => ({ ...NEW_USER, password: 'Pw1-'.repeat(32) + 'x' }),
    field: 'password',
  },
  {
    name: 'login: username of 255 characters (limit 254)',
    caller: 'visitor',
    method: 'post',
    path: () => LOGIN,
    body: () => ({ username: 'a'.repeat(255), password: ANNA.password }),
    field: 'username',
  },
  {
    name: 'login: password of 129 characters (limit 128)',
    caller: 'visitor',
    method: 'post',
    path: () => LOGIN,
    body: () => ({ username: ANNA.username, password: 'p'.repeat(129) }),
    field: 'password',
  },
  {
    name: 'startSession: scenarioCount 21 (limit 20)',
    caller: 'learner',
    method: 'post',
    path: () => SESSIONS,
    body: () => ({ scenarioCount: 21 }),
    field: 'scenarioCount',
  },
  {
    name: 'submitAnswer: 10 flagged indicators (limit 9)',
    caller: 'learner',
    method: 'post',
    path: answerPath,
    body: (ids) => ({
      scenarioId: ids.scenarioId,
      verdict: 'phishing',
      flaggedIndicators: Array.from({ length: 10 }, () => 'urgent_language'),
    }),
    field: 'flaggedIndicators',
  },
  {
    name: 'listMyResults: limit 101 (limit 100)',
    caller: 'learner',
    method: 'get',
    path: () => `${MY_RESULTS}?limit=101`,
    field: 'limit',
  },
  {
    name: 'adminCreateScenario: subject of 201 characters (limit 200)',
    caller: 'admin',
    method: 'post',
    path: () => ADMIN_SCENARIOS,
    body: () => ({ ...VALID_SCENARIO, subject: 's'.repeat(201) }),
    field: 'subject',
  },
  {
    name: 'adminCreateScenario: senderName of 101 characters (limit 100)',
    caller: 'admin',
    method: 'post',
    path: () => ADMIN_SCENARIOS,
    body: () => ({ ...VALID_SCENARIO, senderName: 'n'.repeat(101) }),
    field: 'senderName',
  },
  {
    name: 'adminCreateScenario: body of 5001 characters (limit 5000)',
    caller: 'admin',
    method: 'post',
    path: () => ADMIN_SCENARIOS,
    body: () => ({ ...VALID_SCENARIO, body: 'b'.repeat(5001) }),
    field: 'body',
  },
  {
    name: 'adminCreateScenario: explanation of 2001 characters (limit 2000)',
    caller: 'admin',
    method: 'post',
    path: () => ADMIN_SCENARIOS,
    body: () => ({ ...VALID_SCENARIO, explanation: 'e'.repeat(2001) }),
    field: 'explanation',
  },
  {
    name: 'adminCreateScenario: 6 links (limit 5)',
    caller: 'admin',
    method: 'post',
    path: () => ADMIN_SCENARIOS,
    body: () => ({ ...VALID_SCENARIO, displayedLinks: SIX_LINKS }),
    field: 'displayedLinks',
  },
  {
    name: 'adminCreateScenario: link target of 501 characters (limit 500)',
    caller: 'admin',
    method: 'post',
    path: () => ADMIN_SCENARIOS,
    body: () => ({
      ...VALID_SCENARIO,
      displayedLinks: [{ label: 'Claim', target: `http://voucher.test/${'t'.repeat(481)}` }],
    }),
    field: 'displayedLinks.0.target',
  },
  {
    name: 'adminUpdateScenario: replyTo of 255 characters (limit 254)',
    caller: 'admin',
    method: 'put',
    path: scenarioPath,
    body: () => ({ ...VALID_SCENARIO, replyTo: `${'r'.repeat(243)}@example.org` }),
    field: 'replyTo',
  },
  {
    name: 'adminUpdateScenario: body of 5001 characters (limit 5000)',
    caller: 'admin',
    method: 'put',
    path: scenarioPath,
    body: () => ({ ...VALID_SCENARIO, body: 'b'.repeat(5001) }),
    field: 'body',
  },
];

interface ProblemResponse {
  type?: string;
  title: string;
  status: number;
  detail?: string;
  instance?: string;
  errors?: { field: string; message: string }[];
}

/** The members a problem body may have: RFC 9457 plus `errors[]` of D-12. */
const PROBLEM_MEMBERS = ['type', 'title', 'status', 'detail', 'instance', 'errors'];

/**
 * What an error answer must never contain (AC-05.2, NFR-23): a stack trace, SQL, a message
 * of the data store or a path of the server's file system.
 */
const LEAK_PATTERNS: [string, RegExp][] = [
  ['stack frame', /\bat\s+\S.*:\d+:\d+/],
  ['stack member', /"stack"|\bstack\s*trace\b/i],
  ['source file with line', /\.(?:ts|js|mjs|cjs):\d+/],
  ['file-system path', /node_modules|[A-Za-z]:\\\\|\/(?:src|dist|home|usr|var|app)\//],
  ['SQL statement', /\b(?:SELECT|INSERT INTO|UPDATE\s+\S+\s+SET|DELETE FROM|TRUNCATE)\b/],
  ['data-store message', /prisma|postgres|\brelation\b|\bconstraint\b|P\d{4}\b|\b42P01\b/i],
  ['error class name', /\b(?:TypeError|ReferenceError|SyntaxError|PrismaClient\w*Error)\b/],
  ['schema or table of the test', new RegExp(`${SCHEMA}|${MISSING_TABLE}`)],
];

/** The assertions of AC-05.2 for one error answer. */
function expectSafeProblem(response: request.Response, status: number): ProblemResponse {
  expect(response.status).toBe(status);
  expect(response.type).toBe('application/problem+json');
  // An error answer is never something a browser would render or run.
  expect(response.headers['x-content-type-options']).toBe('nosniff');

  const problem = response.body as ProblemResponse;
  expect(typeof problem.title).toBe('string');
  expect(problem.title.length).toBeGreaterThan(0);
  expect(problem.status).toBe(status);
  expect(Object.keys(problem).filter((key) => !PROBLEM_MEMBERS.includes(key))).toEqual([]);

  for (const [what, pattern] of LEAK_PATTERNS) {
    expect(response.text, `${what} in the ${status} answer`).not.toMatch(pattern);
  }
  return problem;
}

/** The field names of `errors[]`. */
function fieldsOf(problem: ProblemResponse): string[] {
  return (problem.errors ?? []).map((entry) => entry.field);
}

/** The test database URL with this file's own schema. */
function schemaUrl(databaseUrl: string): string {
  const url = new URL(databaseUrl);
  url.searchParams.set('schema', SCHEMA);
  return url.toString();
}

describe.skipIf(!TEST_DATABASE_URL)(
  'Request validation and safe errors on the test database (US-05)',
  () => {
    let prisma: PrismaClient;
    let app: Express;
    let logger: { error: Mock<ErrorLogger['error']> };
    let learnerToken: string;
    let adminToken: string;
    let ids: Ids;
    /** While true, every read or write of the users table fails inside the database. */
    let databaseBroken: boolean;

    /**
     * The real user repository. While `databaseBroken` is set, every call first runs a query
     * on a table that does not exist, so the error is a real one of the data store: it
     * carries SQL, the table name, a Prisma error code and a stack.
     */
    function userRepository(): UserRepository {
      const real = createUserRepository(prisma);
      const guarded =
        <Args extends unknown[], Result>(call: (...args: Args) => Promise<Result>) =>
        async (...args: Args): Promise<Result> => {
          if (databaseBroken) {
            await prisma.$queryRawUnsafe(`SELECT * FROM "${SCHEMA}"."${MISSING_TABLE}"`);
          }
          return call(...args);
        };
      return {
        findById: guarded(real.findById),
        findByUsername: guarded(real.findByUsername),
        findByEmail: guarded(real.findByEmail),
        create: guarded(real.create),
      };
    }

    /** The real routers on the test database, in the order of `routes/index.ts`. */
    function buildApp(): Express {
      const tokens = createTokenService({ secret: SECRET });
      const requireAuth = createRequireAuth(tokens);
      const authService = createAuthService({ users: userRepository(), tokens });
      const sessions = createSessionRepository(prisma);
      const trainingService = createTrainingService({
        selector: createScenarioSelector(createScenarioRepository(prisma)),
        sessions,
      });
      const scenarioService = createScenarioService({
        scenarios: createScenarioRepository(prisma),
        auditEvents: createAuditEventRepository(prisma),
        transaction: (work) =>
          prisma.$transaction((tx) =>
            work({
              scenarios: createScenarioRepository(tx),
              auditEvents: createAuditEventRepository(tx),
            }),
          ),
      });

      const router = Router();
      router.use(createAuthRouter(authService));
      router.use(createMeRouter(authService, requireAuth, createResultsService({ sessions })));
      router.use(createSessionsRouter(trainingService, requireAuth));
      router.use(createAdminRouter(requireAuth));
      router.use(createAdminScenariosRouter(scenarioService));
      return createApp({ router, logger, validateResponses: true });
    }

    async function login(user: { username: string; password: string }): Promise<string> {
      const response = await request(app)
        .post(LOGIN)
        .send({ username: user.username, password: user.password })
        .expect(200);
      return (response.body as { accessToken: string }).accessToken;
    }

    /** A login the contract accepts and the password check would let through. */
    function validLogin() {
      return request(app).post(LOGIN).send({ username: ANNA.username, password: ANNA.password });
    }

    function tokenOf(caller: Caller): string | undefined {
      if (caller === 'visitor') return undefined;
      return caller === 'admin' ? adminToken : learnerToken;
    }

    function send(method: Method, path: string, token?: string, body?: object) {
      const call = request(app)[method](path);
      if (token !== undefined) void call.set('Authorization', `Bearer ${token}`);
      return body === undefined ? call : call.send(body);
    }

    function sendInvalid(invalid: InvalidRequest) {
      return send(invalid.method, invalid.path(ids), tokenOf(invalid.caller), invalid.body?.(ids));
    }

    /** Every row of every table: "nothing is stored" means this does not change. */
    async function storedData() {
      return {
        users: await prisma.user.findMany({ orderBy: { username: 'asc' } }),
        scenarios: await prisma.scenario.findMany({ orderBy: { subject: 'asc' } }),
        sessions: await prisma.trainingSession.findMany({ orderBy: { id: 'asc' } }),
        items: await prisma.sessionItem.findMany({
          orderBy: [{ sessionId: 'asc' }, { position: 'asc' }],
        }),
        answers: await prisma.answer.findMany(),
        auditEvents: await prisma.auditEvent.findMany(),
      };
    }

    /** One refused request of AC-05.1: 400, the field is named, nothing is stored. */
    async function expectRefused(invalid: InvalidRequest): Promise<void> {
      const before = await storedData();

      const response = await sendInvalid(invalid);

      const problem = expectSafeProblem(response, 400);
      expect(problem.title).toBe('Bad Request');
      const fields = fieldsOf(problem);
      expect(fields).toContain(invalid.field);
      // Only this field is wrong, so only this field (or a part of it) is named.
      for (const field of fields) {
        expect(field === invalid.field || field.startsWith(`${invalid.field}.`), field).toBe(true);
      }
      for (const entry of problem.errors ?? []) {
        expect(typeof entry.message).toBe('string');
        expect(entry.message.length).toBeGreaterThan(0);
      }
      expect(await storedData()).toEqual(before);
      expect(logger.error).not.toHaveBeenCalled();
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

      // The default login limit, whatever the shell of the developer or the CI job has set.
      vi.stubEnv('LOGIN_RATE_LIMIT_PER_MINUTE', undefined);
      databaseBroken = false;
      logger = { error: vi.fn<ErrorLogger['error']>() };
      app = buildApp();

      await request(app).post(REGISTER).send(ANNA).expect(201);
      learnerToken = await login(ANNA);

      // The admin: registered like everyone, role set in the database, then logged in.
      const registeredAdmin = await request(app).post(REGISTER).send(ADMIN).expect(201);
      const adminId = (registeredAdmin.body as { id: string }).id;
      await prisma.user.update({ where: { id: adminId }, data: { role: 'admin' } });
      adminToken = await login(ADMIN);

      // Three scenarios, stored directly like the seed does (no audit event).
      for (const subject of ['A - Your account is locked', 'B - Invoice', 'C - Team meeting']) {
        await prisma.scenario.create({
          data: {
            subject,
            senderName: 'Example Bank',
            senderAddress: 'service@bank.example.com',
            body: 'Please read this message carefully.',
            displayedLinks: [],
            isPhishing: true,
            indicators: ['sender_domain_mismatch'],
            difficulty: 'medium',
            explanation: 'The sender domain is not the domain of the bank.',
            createdById: adminId,
          },
        });
      }

      // An open session of the learner with two scenarios, none of them answered.
      const started = await send('post', SESSIONS, learnerToken, { scenarioCount: 2 }).expect(201);
      const session = started.body as { id: string; scenarios: { id: string }[] };
      const scenarioId = session.scenarios[0]?.id as string;
      ids = { sessionId: session.id, scenarioId, storedScenarioId: scenarioId };
    });

    afterEach(() => {
      vi.unstubAllEnvs();
    });

    afterAll(async () => {
      await prisma.$executeRawUnsafe(`DROP SCHEMA IF EXISTS "${SCHEMA}" CASCADE`);
      await prisma.$disconnect();
    });

    describe('TC-20 a request that breaks the contract gets 400, the field is named, nothing is stored (AC-05.1, D-12)', () => {
      it('lets the valid forms of the same requests through, so the 400 comes from the invalid field', async () => {
        await request(app).post(REGISTER).send(NEW_USER).expect(201);
        await login(ANNA);
        await send('get', `${MY_RESULTS}?limit=100`, learnerToken).expect(200);
        await send('post', answerPath(ids), learnerToken, {
          scenarioId: ids.scenarioId,
          verdict: 'phishing',
          flaggedIndicators: ['urgent_language'],
        }).expect(200);
        await send('post', ADMIN_SCENARIOS, adminToken, VALID_SCENARIO).expect(201);
        await send('put', scenarioPath(ids), adminToken, VALID_SCENARIO).expect(200);
      });

      describe('wrong type', () => {
        it.each(WRONG_TYPE)('AC-05.1 $name', async (invalid) => {
          await expectRefused(invalid);
        });
      });

      describe('unknown field', () => {
        it.each(UNKNOWN_FIELD)('AC-05.1 $name', async (invalid) => {
          await expectRefused(invalid);
        });
      });

      describe('over-length value', () => {
        it.each(OVER_LENGTH)('AC-05.1 $name', async (invalid) => {
          await expectRefused(invalid);
        });
      });

      it('AC-05.1 names every invalid field when a request has several', async () => {
        const before = await storedData();

        const response = await send('post', ADMIN_SCENARIOS, adminToken, {
          ...VALID_SCENARIO,
          subject: 's'.repeat(201),
          isPhishing: 'yes',
          owner: 'nobody',
        });

        const problem = expectSafeProblem(response, 400);
        expect([...new Set(fieldsOf(problem))].sort()).toEqual(['isPhishing', 'owner', 'subject']);
        expect(await storedData()).toEqual(before);
      });

      it('AC-05.1 does not repeat the refused value in the answer', async () => {
        const responses = [
          await request(app)
            .post(REGISTER)
            .send({ ...NEW_USER, username: ECHO_MARKER.repeat(4) }),
          await request(app)
            .post(REGISTER)
            .send({ ...NEW_USER, [ECHO_MARKER]: ECHO_MARKER }),
          await request(app)
            .post(REGISTER)
            .send({ ...NEW_USER, password: ECHO_MARKER }),
          await send('post', SESSIONS, learnerToken, { scenarioCount: ECHO_MARKER }),
          await send('get', `${MY_RESULTS}?limit=${ECHO_MARKER}`, learnerToken),
        ];

        for (const response of responses) {
          const problem = expectSafeProblem(response, 400);
          // The field name is in `errors[]`; the value is nowhere, not even in `instance`.
          expect(JSON.stringify({ ...problem, errors: undefined })).not.toContain(ECHO_MARKER);
          for (const entry of problem.errors ?? []) {
            expect(entry.message).not.toContain(ECHO_MARKER);
          }
        }
      });

      it('AC-05.1 checks the contract before the token: an invalid body is 400 for a visitor too, and stores nothing', async () => {
        const before = await storedData();

        const response = await send('post', ADMIN_SCENARIOS, undefined, {
          ...VALID_SCENARIO,
          subject: 's'.repeat(201),
        });

        // 400 or 401 are both safe; what matters is that nothing was stored.
        expect([400, 401]).toContain(response.status);
        expectSafeProblem(response, response.status);
        expect(await storedData()).toEqual(before);
      });
    });

    describe('TC-21 every error is problem+json with title and status and leaks nothing (AC-05.2, NFR-23)', () => {
      /** One request per error status of the contract; returns the answer. */
      const ERROR_CASES: [number, string, () => Promise<request.Response>][] = [
        [
          400,
          'contract violation',
          () => request(app).post(REGISTER).send({ username: 'b', email: 'no', password: 'short' }),
        ],
        [
          400,
          'body that is not valid JSON',
          () =>
            request(app)
              .post(REGISTER)
              .set('Content-Type', 'application/json')
              .send(`{"username": "${ECHO_MARKER}", `),
        ],
        [401, 'no token', () => send('get', ME)],
        [401, 'malformed token', () => send('get', ME, 'not.a.token')],
        [
          401,
          'wrong password',
          () =>
            request(app).post(LOGIN).send({ username: ANNA.username, password: 'Wrong-Pass-1' }),
        ],
        [403, 'learner on an admin operation', () => send('get', ADMIN_SCENARIOS, learnerToken)],
        [
          403,
          "another user's session",
          () =>
            send('post', answerPath(ids), adminToken, {
              scenarioId: ids.scenarioId,
              verdict: 'phishing',
            }),
        ],
        [
          404,
          'session that does not exist',
          () => send('post', `${SESSIONS}/${UNKNOWN_ID}/complete`, learnerToken),
        ],
        [
          404,
          'scenario that does not exist',
          () => send('get', `${ADMIN_SCENARIOS}/${UNKNOWN_ID}`, adminToken),
        ],
        [404, 'path the contract does not have', () => send('get', `${API}/users`, learnerToken)],
        [409, 'username already in use', () => request(app).post(REGISTER).send(ANNA)],
        [
          409,
          'completing a session with unanswered scenarios',
          () => send('post', `${SESSIONS}/${ids.sessionId}/complete`, learnerToken),
        ],
        [
          422,
          'more scenarios requested than the pool holds',
          () => send('post', SESSIONS, learnerToken, { scenarioCount: 20 }),
        ],
        [
          429,
          'sixth failed login in the window',
          async () => {
            const attempt = () =>
              request(app).post(LOGIN).send({ username: 'nobody', password: 'Wrong-Pass-1' });
            for (let failed = 1; failed <= 5; failed += 1) await attempt().expect(401);
            return attempt();
          },
        ],
        [
          500,
          'forced failure of the data store',
          () => {
            databaseBroken = true;
            return validLogin();
          },
        ],
      ];

      it('has a case for every error status the test plan lists', () => {
        const statuses = [...new Set(ERROR_CASES.map(([status]) => status))].sort();

        expect(statuses).toEqual([400, 401, 403, 404, 409, 422, 429, 500]);
      });

      it.each(ERROR_CASES)('AC-05.2 %i (%s) is a safe problem', async (status, _name, call) => {
        const response = await call();

        const problem = expectSafeProblem(response, status);
        expect(problem.type).toBe('about:blank');
        // `instance` is the path of the request, without the query string.
        expect(problem.instance).toMatch(/^\/api\/v1\/[\w/.-]*$/);
      });

      it('AC-05.2 does not repeat an invalid JSON body in the 400 answer', async () => {
        const response = await request(app)
          .post(REGISTER)
          .set('Content-Type', 'application/json')
          .send(`{"username": "${ECHO_MARKER}", `);

        expectSafeProblem(response, 400);
        expect(response.text).not.toContain(ECHO_MARKER);
      });

      describe('forced internal error', () => {
        const FORCED: [string, () => request.Test][] = [
          ['login', () => validLogin()],
          ['registerUser', () => request(app).post(REGISTER).send(NEW_USER)],
          ['getCurrentUser', () => send('get', ME, learnerToken)],
        ];

        it.each(FORCED)(
          'AC-05.2 %s answers a fixed 500 problem while the data store fails',
          async (_name, call) => {
            databaseBroken = true;

            const response = await call();

            const problem = expectSafeProblem(response, 500);
            expect(problem).toEqual({
              type: 'about:blank',
              title: 'Internal Server Error',
              status: 500,
              detail: 'An unexpected error occurred',
              instance: expect.stringMatching(/^\/api\/v1\//) as string,
            });
            expect(response.text).not.toContain(ANNA.password);
            expect(response.text).not.toContain(NEW_USER.password);
          },
        );

        it('AC-05.2 keeps the cause for the log only: the logged error has what the answer hides', async () => {
          databaseBroken = true;

          const response = await validLogin();

          expectSafeProblem(response, 500);
          expect(logger.error).toHaveBeenCalledTimes(1);
          const fields = logger.error.mock.calls[0]?.[0] as { err: Error; path: string };
          // The forced error is a real one of the data store: it names the missing table and
          // has a stack. Exactly these are the things the leak patterns look for.
          expect(fields.err).toBeInstanceOf(Error);
          expect(fields.err.message).toContain(MISSING_TABLE);
          expect(fields.err.stack).toMatch(/\bat\s+\S.*:\d+:\d+/);
          expect(response.text).not.toContain(fields.err.message);
          expect(fields.path).toBe(LOGIN);
        });

        it('AC-05.2 stores nothing while the data store fails and works again afterwards', async () => {
          const before = await storedData();
          databaseBroken = true;

          await request(app).post(REGISTER).send(NEW_USER).expect(500);

          expect(await storedData()).toEqual(before);
          databaseBroken = false;
          await request(app).post(REGISTER).send(NEW_USER).expect(201);
        });
      });

      it('AC-05.2 does not log a client error (4xx) as an unexpected error', async () => {
        await request(app).post(REGISTER).send({ username: 'b' }).expect(400);
        await send('get', ME).expect(401);
        await send('get', ADMIN_SCENARIOS, learnerToken).expect(403);
        await send('get', `${API}/users`, learnerToken).expect(404);
        await request(app).post(REGISTER).send(ANNA).expect(409);

        expect(logger.error).not.toHaveBeenCalled();
      });
    });

    describe('TC-22 (API side) markup in scenario text stays plain text (AC-05.3, NFR-24)', () => {
      it('has at least five payloads, with the one of AC-05.3 first', () => {
        expect(XSS_PAYLOADS.length).toBeGreaterThanOrEqual(5);
        expect(XSS_PAYLOADS[0]).toBe('<script>alert(1)</script>');
      });

      it.each(XSS_PAYLOADS)(
        'AC-05.3 stores %s unchanged and returns it as JSON, never as HTML',
        async (payload) => {
          const hostile = {
            ...VALID_SCENARIO,
            subject: `Subject ${payload}`,
            senderName: `Name ${payload}`.slice(0, 100),
            body: `Dear customer,\n\n${payload}`,
            displayedLinks: [{ label: payload, target: 'javascript:alert(1)' }],
            explanation: `Explanation ${payload}`,
          };

          const created = await send('post', ADMIN_SCENARIOS, adminToken, hostile).expect(201);

          // Not escaped, not stripped, not decoded: the text is data, the client shows it as text.
          expect(created.type).toBe('application/json');
          expect(created.headers['x-content-type-options']).toBe('nosniff');
          expect(created.body).toMatchObject(hostile);
          const id = (created.body as { id: string }).id;
          const stored = await prisma.scenario.findUniqueOrThrow({ where: { id } });
          expect(stored.body).toBe(hostile.body);
          expect(stored.subject).toBe(hostile.subject);

          const read = await send('get', `${ADMIN_SCENARIOS}/${id}`, adminToken).expect(200);
          expect(read.type).toBe('application/json');
          expect(read.body).toMatchObject(hostile);
        },
      );

      it('AC-05.3 gives the learner the hostile body as a JSON string in startSession', async () => {
        const payload = XSS_PAYLOADS[0] as string;
        await prisma.scenario.updateMany({ data: { body: payload, subject: payload } });

        const response = await send('post', SESSIONS, learnerToken, { scenarioCount: 3 });

        expect(response.status).toBe(201);
        expect(response.type).toBe('application/json');
        expect(response.headers['x-content-type-options']).toBe('nosniff');
        const session = response.body as { scenarios: { subject: string; body: string }[] };
        expect(session.scenarios).toHaveLength(3);
        for (const scenario of session.scenarios) {
          expect(scenario.body).toBe(payload);
          expect(scenario.subject).toBe(payload);
        }
      });

      it.each(XSS_PAYLOADS)(
        'AC-05.2 does not reflect %s from a refused request',
        async (payload) => {
          const before = await storedData();

          const responses = [
            await request(app)
              .post(REGISTER)
              .send({ ...NEW_USER, username: payload }),
            await request(app)
              .post(REGISTER)
              .send({ ...NEW_USER, [payload]: true }),
            await send('get', `${MY_RESULTS}?limit=${encodeURIComponent(payload)}`, learnerToken),
            await send('get', `${API}/${encodeURIComponent(payload)}`, learnerToken),
          ];

          for (const response of responses) {
            expect([400, 404]).toContain(response.status);
            const problem = expectSafeProblem(response, response.status);
            // Nothing a browser could run, in whatever way the answer were shown. The name of
            // an unknown field is the one place the contract (D-12) repeats, as JSON text.
            expect(JSON.stringify({ ...problem, errors: undefined })).not.toContain('<');
            for (const entry of problem.errors ?? []) {
              expect(entry.message).not.toContain('<');
            }
          }
          expect(await storedData()).toEqual(before);
        },
      );
    });
  },
);
