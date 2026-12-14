import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { PrismaClient } from '@prisma/client';
import { Router, type Express } from 'express';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../../src/app.js';
import { createRequireAuth } from '../../src/middleware/requireAuth.js';
import { createAuditEventRepository } from '../../src/repositories/auditEventRepository.js';
import { createScenarioRepository } from '../../src/repositories/scenarioRepository.js';
import { createSessionRepository } from '../../src/repositories/sessionRepository.js';
import { createStatsRepository } from '../../src/repositories/statsRepository.js';
import { createUserRepository } from '../../src/repositories/userRepository.js';
import { createAdminRouter } from '../../src/routes/admin.js';
import { createAdminScenariosRouter } from '../../src/routes/admin/scenarios.js';
import { createAdminStatsRouter } from '../../src/routes/admin/stats.js';
import { createAuthRouter } from '../../src/routes/auth.js';
import { createMeRouter } from '../../src/routes/me.js';
import { createSessionsRouter } from '../../src/routes/sessions.js';
import { createAuthService } from '../../src/services/authService.js';
import { createResultsService } from '../../src/services/resultsService.js';
import { createScenarioSelector } from '../../src/services/scenarioSelector.js';
import { createScenarioService } from '../../src/services/scenarioService.js';
import { createStatsService } from '../../src/services/statsService.js';
import { createTokenService } from '../../src/services/tokenService.js';
import { createTrainingService } from '../../src/services/trainingService.js';

/**
 * Role checks and ownership (US-03) through the real pipeline: contract validator → route →
 * middleware → controller → service → repository → PostgreSQL. Covers TC-11 … TC-14 of
 * `docs/qa/Test-Plan.md` (AC-03.1 … AC-03.4) and the part of TC-50 (AC-13.2) that belongs
 * to this task.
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
 * tables too. This file therefore works in its own PostgreSQL schema (`authorization_test`)
 * of the test database, migrated like the real one, and empties its tables before every test.
 *
 * The admin account is made like the bootstrap makes it: a registered user whose stored role
 * is `admin` before the login, so the role in the token comes from the database.
 */

const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL;
const API_DIR = fileURLToPath(new URL('../..', import.meta.url));
const SCHEMA = 'authorization_test';

const API = '/api/v1';
const REGISTER = `${API}/auth/register`;
const LOGIN = `${API}/auth/login`;
const SESSIONS = `${API}/sessions`;
const MY_RESULTS = `${API}/me/results`;
const ADMIN_SCENARIOS = `${API}/admin/scenarios`;

const SECRET = 'integration-test-secret-not-used-anywhere-else';

const ANNA = { username: 'anna', email: 'anna@example.com', password: 'Correct-Horse-Battery-42' };
const BORIS = { username: 'boris', email: 'boris@example.org', password: 'Another-Long-Passw0rd' };
const ADMIN = {
  username: 'root-admin',
  email: 'admin@example.com',
  password: 'Admin-Only-Passw0rd-9',
};

/** A session id that is a valid UUID but was never stored. */
const UNKNOWN_SESSION_ID = '00000000-0000-4000-8000-000000000000';

/** A text that exists only in the answer key of the stored scenarios. */
const SECRET_EXPLANATION = 'ANSWER-KEY-MARKER the sender domain is not the domain of the bank';

/** A valid `ScenarioInput`: with an admin token it would be stored. */
const VALID_SCENARIO = {
  subject: 'Created by the authorization test',
  senderName: 'Example Shop',
  senderAddress: 'offers@shop.example.org',
  body: 'You have won a voucher. Open portal.example.org to claim it.',
  displayedLinks: [{ label: 'Claim the voucher', target: 'http://voucher.test/claim' }],
  isPhishing: true,
  indicators: ['too_good_to_be_true', 'suspicious_link'],
  difficulty: 'easy',
  explanation: 'Nobody gives away vouchers by email.',
};

type Method = 'get' | 'post' | 'put' | 'delete';

interface AdminOperation {
  operationId: string;
  method: Method;
  /** Path below the API prefix; `scenarioId` is the id of a stored scenario. */
  path: (scenarioId: string) => string;
  /** A valid request body, so the contract validator lets the request through. */
  body?: object;
  /** What an admin gets for the same request. */
  adminStatus: number;
}

/**
 * Every operation under `/admin` of the contract. The first test compares this table with
 * `api/openapi.yaml`, so a new admin operation cannot be added without being tested here.
 */
const ADMIN_OPERATIONS: AdminOperation[] = [
  {
    operationId: 'adminListScenarios',
    method: 'get',
    path: () => '/admin/scenarios',
    adminStatus: 200,
  },
  {
    operationId: 'adminCreateScenario',
    method: 'post',
    path: () => '/admin/scenarios',
    body: VALID_SCENARIO,
    adminStatus: 201,
  },
  {
    operationId: 'adminGetScenario',
    method: 'get',
    path: (id) => `/admin/scenarios/${id}`,
    adminStatus: 200,
  },
  {
    operationId: 'adminUpdateScenario',
    method: 'put',
    path: (id) => `/admin/scenarios/${id}`,
    body: VALID_SCENARIO,
    adminStatus: 200,
  },
  {
    operationId: 'adminDeleteScenario',
    method: 'delete',
    path: (id) => `/admin/scenarios/${id}`,
    adminStatus: 204,
  },
  { operationId: 'adminGetStats', method: 'get', path: () => '/admin/stats', adminStatus: 200 },
];

/** The operationIds of all paths that start with `/admin` in `api/openapi.yaml`. */
function adminOperationIdsOfContract(): string[] {
  const lines = readFileSync(new URL('../../openapi.yaml', import.meta.url), 'utf8').split(/\r?\n/);
  const found: string[] = [];
  let path = '';
  for (const line of lines) {
    const pathLine = /^ {2}(\/\S*):\s*$/.exec(line);
    if (pathLine) path = pathLine[1] ?? '';
    const operation = /^ {6}operationId:\s*(\w+)/.exec(line);
    if (operation?.[1] !== undefined && path.startsWith('/admin')) found.push(operation[1]);
  }
  return found;
}

interface StartedSession {
  id: string;
  startedAt: string;
  scenarios: { id: string; subject: string }[];
}

interface SessionResult {
  sessionId: string;
  completedAt: string;
  totalScenarios: number;
  correctCount: number;
  score: number;
}

interface ResultsPage {
  items: (SessionResult & { trend?: string })[];
  total: number;
}

/** The test database URL with this file's own schema. */
function schemaUrl(databaseUrl: string): string {
  const url = new URL(databaseUrl);
  url.searchParams.set('schema', SCHEMA);
  return url.toString();
}

function base64url(value: object): string {
  return Buffer.from(JSON.stringify(value)).toString('base64url');
}

/** A problem body without `instance` (the path of the request), to compare two answers. */
function withoutInstance(response: { body: unknown }): object {
  const { instance: _instance, ...rest } = response.body as Record<string, unknown>;
  return rest;
}

describe.skipIf(!TEST_DATABASE_URL)(
  'Role checks and ownership on the test database (US-03)',
  () => {
    let prisma: PrismaClient;
    let app: Express;
    let annaToken: string;
    let borisToken: string;
    let adminToken: string;
    let annaId: string;
    let borisId: string;
    let adminId: string;
    /** Ids of the three stored scenarios: two phishing, one legitimate. */
    let scenarioIds: string[];

    async function registerAndLogin(user: typeof ANNA): Promise<{ id: string; token: string }> {
      const registered = await request(app).post(REGISTER).send(user).expect(201);
      const id = (registered.body as { id: string }).id;
      return { id, token: await login(user) };
    }

    async function login(user: typeof ANNA): Promise<string> {
      const response = await request(app)
        .post(LOGIN)
        .send({ username: user.username, password: user.password })
        .expect(200);
      return (response.body as { accessToken: string }).accessToken;
    }

    function send(method: Method, path: string, token?: string, body?: object) {
      const call = request(app)[method](path);
      if (token !== undefined) void call.set('Authorization', `Bearer ${token}`);
      return body === undefined ? call : call.send(body);
    }

    function callAdmin(operation: AdminOperation, token?: string) {
      return send(
        operation.method,
        `${API}${operation.path(scenarioIds[0] as string)}`,
        token,
        operation.body,
      );
    }

    /** Everything an admin operation could read or change: scenarios and audit events. */
    async function adminData() {
      return {
        scenarios: await prisma.scenario.findMany({ orderBy: { subject: 'asc' } }),
        auditEvents: await prisma.auditEvent.findMany(),
      };
    }

    /** The stored state of one session with its items and answers. */
    function storedSession(sessionId: string) {
      return prisma.trainingSession.findUniqueOrThrow({
        where: { id: sessionId },
        include: { items: { include: { answer: true }, orderBy: { position: 'asc' } } },
      });
    }

    async function startSession(token: string, scenarioCount = 2): Promise<StartedSession> {
      const response = await send('post', SESSIONS, token, { scenarioCount }).expect(201);
      return response.body as StartedSession;
    }

    function answer(
      token: string | undefined,
      sessionId: string,
      scenarioId: string,
      verdict: string,
    ) {
      return send('post', `${SESSIONS}/${sessionId}/answers`, token, { scenarioId, verdict });
    }

    function complete(token: string | undefined, sessionId: string) {
      return send('post', `${SESSIONS}/${sessionId}/complete`, token);
    }

    /** The right (or the wrong) verdict for a stored scenario, read from the database. */
    async function verdictFor(scenarioId: string, correct: boolean): Promise<string> {
      const scenario = await prisma.scenario.findUniqueOrThrow({ where: { id: scenarioId } });
      return scenario.isPhishing === correct ? 'phishing' : 'legitimate';
    }

    /** Starts a session, answers every scenario (all right or all wrong) and completes it. */
    async function playSession(token: string, correct: boolean): Promise<SessionResult> {
      const session = await startSession(token);
      for (const scenario of session.scenarios) {
        await answer(token, session.id, scenario.id, await verdictFor(scenario.id, correct)).expect(
          200,
        );
      }
      const response = await complete(token, session.id).expect(200);
      return response.body as SessionResult;
    }

    function expectForbidden(response: request.Response): void {
      expect(response.status).toBe(403);
      expect(response.type).toBe('application/problem+json');
      expect(response.body).toMatchObject({ title: 'Forbidden', status: 403 });
      // A refused answer carries the problem fields of RFC 9457 only, never data.
      expect(
        Object.keys(response.body as object).filter(
          (key) => !['type', 'title', 'status', 'detail', 'instance'].includes(key),
        ),
      ).toEqual([]);
      expect(response.text).not.toContain('ANSWER-KEY-MARKER');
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

      // The real routers on the test database, in the order of `routes/index.ts`.
      const tokens = createTokenService({ secret: SECRET });
      const requireAuth = createRequireAuth(tokens);
      const authService = createAuthService({ users: createUserRepository(prisma), tokens });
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
      router.use(
        createAdminStatsRouter(createStatsService({ stats: createStatsRepository(prisma) })),
      );
      app = createApp({ router, logger: { error: vi.fn() }, validateResponses: true });

      ({ id: annaId, token: annaToken } = await registerAndLogin(ANNA));
      ({ id: borisId, token: borisToken } = await registerAndLogin(BORIS));

      // The admin: registered like everyone, role set in the database, then logged in.
      const registeredAdmin = await request(app).post(REGISTER).send(ADMIN).expect(201);
      adminId = (registeredAdmin.body as { id: string }).id;
      await prisma.user.update({ where: { id: adminId }, data: { role: 'admin' } });
      adminToken = await login(ADMIN);

      // Three scenarios, stored directly like the seed does (no audit event).
      scenarioIds = [];
      const seeded = [
        { subject: 'A - Your account is locked', isPhishing: true },
        { subject: 'B - Invoice for your order', isPhishing: true },
        { subject: 'C - Minutes of the team meeting', isPhishing: false },
      ];
      for (const { subject, isPhishing } of seeded) {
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
        scenarioIds.push(scenario.id);
      }
    });

    afterAll(async () => {
      await prisma.$executeRawUnsafe(`DROP SCHEMA IF EXISTS "${SCHEMA}" CASCADE`);
      await prisma.$disconnect();
    });

    describe('TC-11 learner on every /admin operation gets 403 (AC-03.1)', () => {
      it('tests every admin operation of the contract', () => {
        const tested = ADMIN_OPERATIONS.map((operation) => operation.operationId).sort();

        expect(tested).toEqual(adminOperationIdsOfContract().sort());
        expect(tested).toHaveLength(6);
      });

      it('gives the test accounts the roles learner, learner and admin', async () => {
        const roles = await prisma.user.findMany({ select: { id: true, role: true } });

        expect(roles).toHaveLength(3);
        expect(roles).toEqual(
          expect.arrayContaining([
            { id: annaId, role: 'learner' },
            { id: borisId, role: 'learner' },
            { id: adminId, role: 'admin' },
          ]),
        );
      });

      describe.each(ADMIN_OPERATIONS)('$operationId', (operation) => {
        it('answers 403 problem+json to a learner and reads or changes nothing', async () => {
          const before = await adminData();

          const response = await callAdmin(operation, annaToken);

          expectForbidden(response);
          // Nothing read: no scenario field is in the answer. Nothing changed: same rows.
          expect(response.text).not.toContain('Your account is locked');
          expect(response.text).not.toContain('bank.example.com');
          expect(await adminData()).toEqual(before);
          expect(before.auditEvents).toEqual([]);
        });

        it('answers 401 without a token and reads or changes nothing', async () => {
          const before = await adminData();

          const response = await callAdmin(operation);

          expect(response.status).toBe(401);
          expect(response.type).toBe('application/problem+json');
          expect(response.headers['www-authenticate']).toBe('Bearer');
          expect(response.text).not.toContain('ANSWER-KEY-MARKER');
          expect(await adminData()).toEqual(before);
        });

        it('lets an admin through with the same request, so the 403 comes from the role', async () => {
          const response = await callAdmin(operation, adminToken);

          expect(response.status).toBe(operation.adminStatus);
        });
      });

      it('answers 404 to everybody on an /admin path that has no operation', async () => {
        const response = await send('get', `${API}/admin/users`, annaToken);
        const asAdmin = await send('get', `${API}/admin/users`, adminToken);

        expect(response.status).toBe(404);
        expect(response.type).toBe('application/problem+json');
        expect(asAdmin.status).toBe(404);
      });

      it('gives the same 403 body for every admin operation: it does not say what exists', async () => {
        const existing = await send('get', `${ADMIN_SCENARIOS}/${scenarioIds[0]}`, annaToken);
        const missing = await send('get', `${ADMIN_SCENARIOS}/${UNKNOWN_SESSION_ID}`, annaToken);

        expectForbidden(existing);
        expect(missing.status).toBe(403);
        expect(withoutInstance(missing)).toEqual(withoutInstance(existing));
      });
    });

    describe('TC-12 extra role information of the request is ignored (AC-03.2)', () => {
      const roleHeaders = ['Role', 'X-Role', 'X-User-Role', 'X-Admin'];

      describe.each(ADMIN_OPERATIONS)('$operationId', (operation) => {
        it.each(roleHeaders)('still answers 403 with the header %s: admin', async (header) => {
          const before = await adminData();

          const response = await callAdmin(operation, annaToken).set(header, 'admin');

          expectForbidden(response);
          expect(await adminData()).toEqual(before);
        });
      });

      it('refuses a role field in the body of adminCreateScenario and stores nothing', async () => {
        const before = await adminData();

        const response = await send('post', ADMIN_SCENARIOS, annaToken, {
          ...VALID_SCENARIO,
          role: 'admin',
        });

        // The contract validator runs first and refuses the unknown field; either way no 2xx.
        expect([400, 403]).toContain(response.status);
        expect(response.type).toBe('application/problem+json');
        expect(await adminData()).toEqual(before);
      });

      it('refuses a role field in the body of adminUpdateScenario and changes nothing', async () => {
        const before = await adminData();

        const response = await send('put', `${ADMIN_SCENARIOS}/${scenarioIds[0]}`, annaToken, {
          ...VALID_SCENARIO,
          role: 'admin',
        });

        expect([400, 403]).toContain(response.status);
        expect(await adminData()).toEqual(before);
      });

      it('refuses a role in the query string', async () => {
        const response = await send('get', ADMIN_SCENARIOS, annaToken).query({ role: 'admin' });

        expect([400, 403]).toContain(response.status);
        expect(response.type).toBe('application/problem+json');
        expect(response.text).not.toContain('ANSWER-KEY-MARKER');
      });

      it('refuses a role cookie', async () => {
        const response = await send('get', ADMIN_SCENARIOS, annaToken).set('Cookie', 'role=admin');

        expectForbidden(response);
      });

      it('answers 401 when the role inside the token is changed to admin (signature broken)', async () => {
        const [header, payload = '', signature] = annaToken.split('.');
        const claims = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as object;
        const forged = `${header}.${base64url({ ...claims, role: 'admin' })}.${signature}`;

        const response = await send('get', ADMIN_SCENARIOS, forged);

        expect(response.status).toBe(401);
        expect(response.text).not.toContain('ANSWER-KEY-MARKER');
      });

      it('answers 401 for an admin token that was signed with another secret', async () => {
        const foreign = createTokenService({ secret: 'some-other-secret' });
        const forged = foreign.issue({ id: annaId, role: 'admin' }).accessToken;

        const response = await send('get', ADMIN_SCENARIOS, forged);

        expect(response.status).toBe(401);
      });

      it('takes the role from the signed token: the learner token carries role learner', () => {
        const payload = annaToken.split('.')[1] ?? '';
        const claims = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as object;

        expect(claims).toMatchObject({ sub: annaId, role: 'learner' });
      });
    });

    describe("TC-13 a learner cannot answer or complete another learner's session (AC-03.3)", () => {
      let borisSession: StartedSession;

      beforeEach(async () => {
        borisSession = await startSession(borisToken);
      });

      it('answers 403 when A submits a verdict for B and stores no answer', async () => {
        const before = await storedSession(borisSession.id);
        const scenarioId = borisSession.scenarios[0]?.id as string;

        const response = await answer(annaToken, borisSession.id, scenarioId, 'phishing');

        expectForbidden(response);
        expect(await storedSession(borisSession.id)).toEqual(before);
        expect(await prisma.answer.count()).toBe(0);
      });

      it('does not show A the answer key of the scenario', async () => {
        const scenarioId = borisSession.scenarios[0]?.id as string;

        const response = await answer(annaToken, borisSession.id, scenarioId, 'phishing');

        expect(response.status).toBe(403);
        for (const field of ['correct', 'correctVerdict', 'correctIndicators', 'explanation']) {
          expect(response.body).not.toHaveProperty(field);
        }
      });

      it('answers 403 when A completes the open session of B and leaves it open', async () => {
        const before = await storedSession(borisSession.id);

        const response = await complete(annaToken, borisSession.id);

        expectForbidden(response);
        const after = await storedSession(borisSession.id);
        expect(after).toEqual(before);
        expect(after.completedAt).toBeNull();
        expect(after.score).toBeNull();
      });

      it('answers 403 when A completes the fully answered session of B; B can still finish it', async () => {
        for (const scenario of borisSession.scenarios) {
          await answer(borisToken, borisSession.id, scenario.id, 'phishing').expect(200);
        }
        const before = await storedSession(borisSession.id);

        const response = await complete(annaToken, borisSession.id);

        expectForbidden(response);
        expect(response.body).not.toHaveProperty('score');
        expect(await storedSession(borisSession.id)).toEqual(before);
        const own = await complete(borisToken, borisSession.id).expect(200);
        expect(own.body).toMatchObject({ sessionId: borisSession.id, totalScenarios: 2 });
      });

      it('lets B answer the scenario after the refused attempt of A', async () => {
        const scenarioId = borisSession.scenarios[0]?.id as string;
        await answer(annaToken, borisSession.id, scenarioId, 'phishing').expect(403);

        await answer(borisToken, borisSession.id, scenarioId, 'phishing').expect(200);

        const stored = await storedSession(borisSession.id);
        expect(stored.userId).toBe(borisId);
        expect(stored.items.filter((item) => item.answer !== null)).toHaveLength(1);
      });

      it('answers 403, not 409, on the completed session of B: A does not learn its state', async () => {
        const result = await playSession(borisToken, true);
        const before = await storedSession(result.sessionId);
        const scenarioId = before.items[0]?.scenarioId as string;

        const answered = await answer(annaToken, result.sessionId, scenarioId, 'legitimate');
        const completed = await complete(annaToken, result.sessionId);

        expectForbidden(answered);
        expectForbidden(completed);
        expect(withoutInstance(completed)).toEqual(withoutInstance(answered));
        expect(await storedSession(result.sessionId)).toEqual(before);
      });

      it('answers 403 when A uses a scenario that is not part of the session of B', async () => {
        const inSession = borisSession.scenarios.map((scenario) => scenario.id);
        const outside = scenarioIds.find((id) => !inSession.includes(id)) as string;

        const response = await answer(annaToken, borisSession.id, outside, 'phishing');

        expectForbidden(response);
      });

      it('answers 404 for a session that does not exist, and stores nothing', async () => {
        const scenarioId = scenarioIds[0] as string;

        const answered = await answer(annaToken, UNKNOWN_SESSION_ID, scenarioId, 'phishing');
        const completed = await complete(annaToken, UNKNOWN_SESSION_ID);

        expect(answered.status).toBe(404);
        expect(answered.type).toBe('application/problem+json');
        expect(completed.status).toBe(404);
        expect(await prisma.answer.count()).toBe(0);
      });

      it('answers 401 without a token and changes nothing', async () => {
        const before = await storedSession(borisSession.id);
        const scenarioId = borisSession.scenarios[0]?.id as string;

        await answer(undefined, borisSession.id, scenarioId, 'phishing').expect(401);
        await complete(undefined, borisSession.id).expect(401);

        expect(await storedSession(borisSession.id)).toEqual(before);
      });

      it('makes no exception for the admin role: an admin is not the owner either', async () => {
        const before = await storedSession(borisSession.id);
        const scenarioId = borisSession.scenarios[0]?.id as string;

        expectForbidden(await answer(adminToken, borisSession.id, scenarioId, 'phishing'));
        expectForbidden(await complete(adminToken, borisSession.id));

        expect(await storedSession(borisSession.id)).toEqual(before);
      });

      it('works in both directions: B is refused on the session of A', async () => {
        const annaSession = await startSession(annaToken);
        const before = await storedSession(annaSession.id);
        const scenarioId = annaSession.scenarios[0]?.id as string;

        expectForbidden(await answer(borisToken, annaSession.id, scenarioId, 'phishing'));
        expectForbidden(await complete(borisToken, annaSession.id));

        expect(await storedSession(annaSession.id)).toEqual(before);
      });

      it('offers no operation that reads a session by its id', async () => {
        const response = await send('get', `${SESSIONS}/${borisSession.id}`, annaToken);

        expect([404, 405]).toContain(response.status);
        expect(response.type).toBe('application/problem+json');
        expect(response.text).not.toContain(borisSession.scenarios[0]?.subject);
      });
    });

    describe('TC-14 / TC-50 the score history holds only own results (AC-03.4, AC-13.2)', () => {
      let annaResult: SessionResult;
      let borisResults: SessionResult[];

      beforeEach(async () => {
        // A: one session, everything right. B: two sessions, everything wrong.
        annaResult = await playSession(annaToken, true);
        borisResults = [await playSession(borisToken, false), await playSession(borisToken, false)];
      });

      it('gives the two learners different results to tell apart', () => {
        expect(annaResult.score).toBe(100);
        expect(borisResults.map((result) => result.score)).toEqual([0, 0]);
      });

      it("returns only A's session to A", async () => {
        const response = await send('get', MY_RESULTS, annaToken).expect(200);

        const page = response.body as ResultsPage;
        expect(page.total).toBe(1);
        expect(page.items.map((item) => item.sessionId)).toEqual([annaResult.sessionId]);
        expect(page.items[0]).toMatchObject({ score: 100, correctCount: 2, totalScenarios: 2 });
        for (const result of borisResults) {
          expect(response.text).not.toContain(result.sessionId);
        }
      });

      it("returns only B's sessions to B", async () => {
        const response = await send('get', MY_RESULTS, borisToken).expect(200);

        const page = response.body as ResultsPage;
        expect(page.total).toBe(2);
        expect(page.items.map((item) => item.sessionId).sort()).toEqual(
          borisResults.map((result) => result.sessionId).sort(),
        );
        expect(page.items.every((item) => item.score === 0)).toBe(true);
        expect(response.text).not.toContain(annaResult.sessionId);
      });

      it('lists exactly the completed sessions the database holds for the caller', async () => {
        const response = await send('get', MY_RESULTS, annaToken).expect(200);

        const own = await prisma.trainingSession.findMany({
          where: { userId: annaId, status: 'completed' },
        });
        const page = response.body as ResultsPage;
        expect(page.items.map((item) => item.sessionId)).toEqual(own.map((session) => session.id));
        expect(await prisma.trainingSession.count({ where: { status: 'completed' } })).toBe(3);
      });

      it("does not let the sessions of B change the trend of A's history", async () => {
        // B (score 0) completed after A's first session; A's second one is compared with A's
        // first (100 → 0 = declining), which only works when B's sessions are left out.
        const second = await playSession(annaToken, false);

        const response = await send('get', MY_RESULTS, annaToken).expect(200);

        const page = response.body as ResultsPage;
        expect(page.total).toBe(2);
        expect(page.items.map((item) => item.sessionId)).toEqual([
          second.sessionId,
          annaResult.sessionId,
        ]);
        expect(page.items[0]?.trend).toBe('declining');
        expect(page.items[1]).not.toHaveProperty('trend');
      });

      it('never pages into the results of another user', async () => {
        const response = await send('get', MY_RESULTS, annaToken)
          .query({ limit: 100, offset: 1 })
          .expect(200);

        expect(response.body).toEqual({ items: [], total: 1 });
      });

      it('has no way to ask for the history of another user', async () => {
        const response = await send('get', MY_RESULTS, annaToken).query({ userId: borisId });

        // The contract has no such parameter: the validator refuses it, or it is ignored.
        if (response.status === 200) {
          const page = response.body as ResultsPage;
          expect(page.items.map((item) => item.sessionId)).toEqual([annaResult.sessionId]);
        } else {
          expect(response.status).toBe(400);
        }
        for (const result of borisResults) {
          expect(response.text).not.toContain(result.sessionId);
        }
      });

      it('gives an admin the own history only, too', async () => {
        const response = await send('get', MY_RESULTS, adminToken).expect(200);

        expect(response.body).toEqual({ items: [], total: 0 });
      });

      it('answers 401 without a token', async () => {
        const response = await send('get', MY_RESULTS);

        expect(response.status).toBe(401);
        expect(response.text).not.toContain(annaResult.sessionId);
      });
    });
  },
);
