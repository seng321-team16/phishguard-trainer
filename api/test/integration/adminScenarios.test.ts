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
import { createAuditEventRepository } from '../../src/repositories/auditEventRepository.js';
import { createScenarioRepository } from '../../src/repositories/scenarioRepository.js';
import { createSessionRepository } from '../../src/repositories/sessionRepository.js';
import { createUserRepository } from '../../src/repositories/userRepository.js';
import { createAdminRouter } from '../../src/routes/admin.js';
import { createAdminScenariosRouter } from '../../src/routes/admin/scenarios.js';
import { createAuthRouter } from '../../src/routes/auth.js';
import { createSessionsRouter } from '../../src/routes/sessions.js';
import { createAuthService } from '../../src/services/authService.js';
import { createScenarioSelector } from '../../src/services/scenarioSelector.js';
import { createScenarioService } from '../../src/services/scenarioService.js';
import { createTokenService } from '../../src/services/tokenService.js';
import { createTrainingService } from '../../src/services/trainingService.js';

/**
 * The admin scenario operations (US-14) through the real pipeline: contract validator →
 * route → middleware → service → repository → PostgreSQL. Covers TC-54 … TC-60 of
 * `docs/qa/Test-Plan.md` (AC-14.1 … AC-14.7): create, list and read with the answer key,
 * replace, soft delete and its effect on the selection of new sessions, the validation errors
 * of the contract, and the audit events of D-06 (one per successful write with the names of
 * the changed fields, none for a rejected request, never changed or deleted).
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
 * tables too. This file therefore works in its own PostgreSQL schema (`admin_scenarios_test`)
 * of the test database, migrated like the real one, and empties its tables before every test.
 */

const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL;
const API_DIR = fileURLToPath(new URL('../..', import.meta.url));
const SCHEMA = 'admin_scenarios_test';

const API = '/api/v1';
const REGISTER = `${API}/auth/register`;
const LOGIN = `${API}/auth/login`;
const SESSIONS = `${API}/sessions`;
const SCENARIOS = `${API}/admin/scenarios`;

const SECRET = 'integration-test-secret-not-used-anywhere-else';

const ADA = { username: 'ada-admin', email: 'ada@example.com', password: 'Admin-Only-Passw0rd-9' };
const BELA = {
  username: 'bela-admin',
  email: 'bela@example.org',
  password: 'Second-Admin-Passw0rd',
};
const LEO = { username: 'leo', email: 'leo@example.com', password: 'Correct-Horse-Battery-42' };

/** A scenario id that is a valid UUID but was never stored. */
const UNKNOWN_ID = '00000000-0000-4000-8000-000000000000';

/** The editable fields of a scenario (`ScenarioInput`), in the order of the contract. */
const INPUT_FIELDS = [
  'subject',
  'senderName',
  'senderAddress',
  'replyTo',
  'body',
  'displayedLinks',
  'isPhishing',
  'indicators',
  'difficulty',
  'explanation',
];

/** The fields of `ScenarioInput` that the contract requires. */
const REQUIRED_FIELDS = [
  'subject',
  'senderName',
  'senderAddress',
  'body',
  'isPhishing',
  'difficulty',
  'explanation',
];

/** The answer key of a scenario (FR-31). */
const ANSWER_KEY_FIELDS = ['isPhishing', 'indicators', 'explanation'];

/** The properties of `AdminScenario` in `api/openapi.yaml`. */
const ADMIN_SCENARIO_FIELDS = [
  ...INPUT_FIELDS,
  'id',
  'createdAt',
  'createdBy',
  'updatedAt',
  'updatedBy',
].sort();

/** The columns of an audit event (D-06): no column can hold a field value. */
const AUDIT_EVENT_FIELDS = ['action', 'actorId', 'changedFields', 'createdAt', 'id', 'scenarioId'];

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

/** Every field set. The texts are markers: none of them may appear in an audit event. */
const FULL_SCENARIO = {
  subject: 'VALUE-MARKER subject: your mailbox is almost full',
  senderName: 'VALUE-MARKER Example Mail Team',
  senderAddress: 'value-marker@mail.example.org',
  replyTo: 'value-marker-reply@mailbox.test',
  body: 'VALUE-MARKER body: confirm your password within 24 hours to keep your mailbox.',
  displayedLinks: [
    { label: 'VALUE-MARKER Keep my mailbox', target: 'http://value-marker.test/login' },
    { label: 'VALUE-MARKER Help page', target: 'http://help.example.com/mailbox' },
  ],
  isPhishing: true,
  indicators: ['urgent_language', 'credential_request', 'mismatched_reply_to'],
  difficulty: 'hard',
  explanation: 'VALUE-MARKER explanation: the reply-to address is not the address of the sender.',
};

/** Only the required fields: no reply-to address, no links, no indicators. */
const MINIMAL_SCENARIO = {
  subject: 'Minutes of the team meeting',
  senderName: 'Office Team',
  senderAddress: 'office@example.org',
  body: 'The minutes of the meeting on Monday are on the shared drive.',
  isPhishing: false,
  difficulty: 'easy',
  explanation: 'A normal internal message without any red flag.',
};

type ScenarioBody = Record<string, unknown>;

interface AdminScenario {
  id: string;
  subject: string;
  replyTo?: string;
  displayedLinks: { label: string; target: string }[];
  isPhishing: boolean;
  indicators: string[];
  explanation: string;
  createdAt: string;
  createdBy: string;
  updatedAt: string;
  updatedBy: string;
}

interface AdminScenarioPage {
  items: AdminScenario[];
  total: number;
}

interface StartedSession {
  id: string;
  scenarios: { id: string }[];
}

interface ProblemBody {
  title: string;
  status: number;
  errors?: { field: string; message: string }[];
}

type Method = 'get' | 'post' | 'put' | 'delete';

/** A copy of `body` without one of its fields. */
function without(body: ScenarioBody, field: string): ScenarioBody {
  return Object.fromEntries(Object.entries(body).filter(([key]) => key !== field));
}

function links(count: number): { label: string; target: string }[] {
  return Array.from({ length: count }, (_, index) => ({
    label: `Link ${index + 1}`,
    target: `http://portal.test/page-${index + 1}`,
  }));
}

/**
 * Bodies that break `ScenarioInput` (AC-14.5): description, body, and the field that
 * `errors[]` must name. Following D-12 only field names are asserted, never message texts.
 */
const INVALID_BODIES: Array<[string, ScenarioBody, string]> = [
  ...REQUIRED_FIELDS.map((field): [string, ScenarioBody, string] => [
    `missing required field ${field}`,
    without(FULL_SCENARIO, field),
    field,
  ]),
  ['empty subject', { ...FULL_SCENARIO, subject: '' }, 'subject'],
  ['subject of 201 characters', { ...FULL_SCENARIO, subject: 's'.repeat(201) }, 'subject'],
  ['senderName of 101 characters', { ...FULL_SCENARIO, senderName: 'n'.repeat(101) }, 'senderName'],
  [
    'senderAddress of 255 characters',
    { ...FULL_SCENARIO, senderAddress: `${'a'.repeat(243)}@example.com` },
    'senderAddress',
  ],
  [
    'replyTo of 255 characters',
    { ...FULL_SCENARIO, replyTo: `${'r'.repeat(243)}@example.com` },
    'replyTo',
  ],
  ['body of 5001 characters', { ...FULL_SCENARIO, body: 'b'.repeat(5001) }, 'body'],
  [
    'explanation of 2001 characters',
    { ...FULL_SCENARIO, explanation: 'e'.repeat(2001) },
    'explanation',
  ],
  [
    'link label of 201 characters',
    { ...FULL_SCENARIO, displayedLinks: [{ label: 'l'.repeat(201), target: 'http://a.test/' }] },
    'displayedLinks.0.label',
  ],
  [
    'link target of 501 characters',
    { ...FULL_SCENARIO, displayedLinks: [{ label: 'Open', target: 't'.repeat(501) }] },
    'displayedLinks.0.target',
  ],
  ['six links', { ...FULL_SCENARIO, displayedLinks: links(6) }, 'displayedLinks'],
  [
    'link without a target',
    { ...FULL_SCENARIO, displayedLinks: [{ label: 'Open' }] },
    'displayedLinks.0.target',
  ],
  [
    'unknown field inside a link',
    {
      ...FULL_SCENARIO,
      displayedLinks: [{ label: 'Open', target: 'http://a.test/', href: 'http://a.test/' }],
    },
    'displayedLinks.0.href',
  ],
  ['unknown field', { ...FULL_SCENARIO, category: 'banking' }, 'category'],
  ['id sent by the caller', { ...FULL_SCENARIO, id: UNKNOWN_ID }, 'id'],
  ['createdBy sent by the caller', { ...FULL_SCENARIO, createdBy: UNKNOWN_ID }, 'createdBy'],
  [
    'deletedAt sent by the caller',
    { ...FULL_SCENARIO, deletedAt: '2026-12-01T10:00:00.000Z' },
    'deletedAt',
  ],
  [
    'unknown indicator code',
    { ...FULL_SCENARIO, indicators: ['urgent_language', 'scary_logo'] },
    'indicators.1',
  ],
  [
    'the same indicator code twice',
    { ...FULL_SCENARIO, indicators: ['urgent_language', 'urgent_language'] },
    'indicators',
  ],
  ['isPhishing as text', { ...FULL_SCENARIO, isPhishing: 'yes' }, 'isPhishing'],
  ['unknown difficulty', { ...FULL_SCENARIO, difficulty: 'extreme' }, 'difficulty'],
];

/** The test database URL with this file's own schema. */
function schemaUrl(databaseUrl: string): string {
  const url = new URL(databaseUrl);
  url.searchParams.set('schema', SCHEMA);
  return url.toString();
}

describe.skipIf(!TEST_DATABASE_URL)('Admin scenario CRUD on the test database (US-14)', () => {
  let prisma: PrismaClient;
  let app: Express;
  let adaId: string;
  let adaToken: string;
  let belaId: string;
  let belaToken: string;
  let leoToken: string;

  /** The real routers on the test database, in the order of `routes/index.ts`. */
  function buildApp(): Express {
    const tokens = createTokenService({ secret: SECRET });
    const requireAuth = createRequireAuth(tokens);
    const authService = createAuthService({ users: createUserRepository(prisma), tokens });
    const trainingService = createTrainingService({
      selector: createScenarioSelector(createScenarioRepository(prisma)),
      sessions: createSessionRepository(prisma),
    });
    const scenarioService = createScenarioService({
      scenarios: createScenarioRepository(prisma),
      auditEvents: createAuditEventRepository(prisma),
      // Scenario change and audit event in one database transaction, like the running API.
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
    router.use(createSessionsRouter(trainingService, requireAuth));
    router.use(createAdminRouter(requireAuth));
    router.use(createAdminScenariosRouter(scenarioService));
    // Response validation is on: every scenario and every problem must match the contract.
    return createApp({ router, logger: { error: vi.fn() }, validateResponses: true });
  }

  async function login(user: typeof ADA): Promise<string> {
    const response = await request(app)
      .post(LOGIN)
      .send({ username: user.username, password: user.password })
      .expect(200);
    return (response.body as { accessToken: string }).accessToken;
  }

  /**
   * An account like the bootstrap makes it: a registered user whose stored role is set before
   * the login, so the role in the token comes from the database.
   */
  async function account(
    user: typeof ADA,
    role: 'admin' | 'learner',
  ): Promise<{ id: string; token: string }> {
    const registered = await request(app).post(REGISTER).send(user).expect(201);
    const id = (registered.body as { id: string }).id;
    if (role === 'admin') await prisma.user.update({ where: { id }, data: { role } });
    return { id, token: await login(user) };
  }

  function send(method: Method, path: string, token?: string, body?: object) {
    const call = request(app)[method](path);
    if (token !== undefined) void call.set('Authorization', `Bearer ${token}`);
    return body === undefined ? call : call.send(body);
  }

  /** Creates a scenario through the API (one `create` audit event) and returns it. */
  async function create(body: ScenarioBody = FULL_SCENARIO, token = adaToken) {
    const response = await send('post', SCENARIOS, token, body).expect(201);
    return response.body as AdminScenario;
  }

  /** Stores scenarios directly, like the seed does: no audit event. */
  async function seed(count: number): Promise<string[]> {
    const ids: string[] = [];
    for (let n = 1; n <= count; n += 1) {
      const scenario = await prisma.scenario.create({
        data: {
          subject: `Seeded message ${n}`,
          senderName: 'Example Bank',
          senderAddress: 'service@bank.example.com',
          body: 'Please read this message carefully.',
          displayedLinks: [],
          isPhishing: n % 2 === 1,
          indicators: n % 2 === 1 ? ['sender_domain_mismatch'] : [],
          difficulty: 'medium',
          explanation: `Explanation of seeded message ${n}`,
          createdById: adaId,
        },
      });
      ids.push(scenario.id);
    }
    return ids;
  }

  function storedScenario(id: string) {
    return prisma.scenario.findUniqueOrThrow({ where: { id } });
  }

  /** All audit events, oldest first, read directly from the data store. */
  function auditEvents() {
    return prisma.auditEvent.findMany({ orderBy: [{ createdAt: 'asc' }, { id: 'asc' }] });
  }

  /** Everything an admin operation could change: scenarios and audit events. */
  async function storedState() {
    return {
      scenarios: await prisma.scenario.findMany({ orderBy: { id: 'asc' } }),
      auditEvents: await auditEvents(),
    };
  }

  async function startSession(token: string, scenarioCount: number) {
    return send('post', SESSIONS, token, { scenarioCount });
  }

  function fieldsOf(response: request.Response): string[] {
    return ((response.body as ProblemBody).errors ?? []).map((entry) => entry.field);
  }

  /** A refusal is a problem document of the contract and carries no part of a scenario. */
  function expectProblem(response: request.Response, status: number, title: string): void {
    expect(response.status).toBe(status);
    expect(response.type).toBe('application/problem+json');
    expect(response.body).toMatchObject({ title, status });
    for (const field of ANSWER_KEY_FIELDS) expect(response.body).not.toHaveProperty(field);
    expect(response.text).not.toContain('VALUE-MARKER');
  }

  /** A 400 of the validator: `errors[]` names the field, each entry has a message (D-12). */
  function expectValidationError(response: request.Response, field: string): void {
    expectProblem(response, 400, 'Bad Request');
    const { errors } = response.body as ProblemBody;
    expect(Array.isArray(errors)).toBe(true);
    expect(fieldsOf(response)).toContain(field);
    for (const entry of errors ?? []) {
      expect(typeof entry.message).toBe('string');
      expect(entry.message.length).toBeGreaterThan(0);
    }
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

    ({ id: adaId, token: adaToken } = await account(ADA, 'admin'));
    ({ id: belaId, token: belaToken } = await account(BELA, 'admin'));
    ({ token: leoToken } = await account(LEO, 'learner'));
  });

  afterAll(async () => {
    await prisma.$executeRawUnsafe(`DROP SCHEMA IF EXISTS "${SCHEMA}" CASCADE`);
    await prisma.$disconnect();
  });

  describe('TC-54 an admin creates a valid scenario and gets 201 (AC-14.1)', () => {
    it('returns the stored scenario with identifier, creation time and creating admin', async () => {
      const before = Date.now();

      const response = await send('post', SCENARIOS, adaToken, FULL_SCENARIO);

      const after = Date.now();
      expect(response.status).toBe(201);
      expect(response.type).toBe('application/json');
      expect(Object.keys(response.body as object).sort()).toEqual(ADMIN_SCENARIO_FIELDS);
      const scenario = response.body as AdminScenario;
      expect(scenario).toMatchObject(FULL_SCENARIO);
      expect(scenario.id).toMatch(UUID);
      expect(scenario.createdBy).toBe(adaId);
      expect(scenario.updatedBy).toBe(adaId);
      const createdAt = new Date(scenario.createdAt).getTime();
      expect(new Date(createdAt).toISOString()).toBe(scenario.createdAt);
      // Five seconds of tolerance: the time may come from the clock of the database container.
      expect(createdAt).toBeGreaterThanOrEqual(before - 5000);
      expect(createdAt).toBeLessThanOrEqual(after + 5000);
    });

    it('stores what it returns', async () => {
      const scenario = await create(FULL_SCENARIO);

      expect(await prisma.scenario.count()).toBe(1);
      const row = await storedScenario(scenario.id);
      expect(row).toMatchObject({ ...FULL_SCENARIO, createdById: adaId, deletedAt: null });
      expect(row.createdAt.toISOString()).toBe(scenario.createdAt);
      expect(row.updatedAt.toISOString()).toBe(scenario.updatedAt);
    });

    it('stores a scenario with only the required fields: optional fields are empty', async () => {
      const response = await send('post', SCENARIOS, adaToken, MINIMAL_SCENARIO);

      expect(response.status).toBe(201);
      const scenario = response.body as AdminScenario;
      expect(scenario).toMatchObject(MINIMAL_SCENARIO);
      expect(scenario).not.toHaveProperty('replyTo');
      expect(scenario.displayedLinks).toEqual([]);
      expect(scenario.indicators).toEqual([]);
      expect(await storedScenario(scenario.id)).toMatchObject({
        replyTo: null,
        displayedLinks: [],
        indicators: [],
      });
    });

    it('accepts the longest texts and five links the contract allows', async () => {
      const longest = {
        ...FULL_SCENARIO,
        subject: 's'.repeat(200),
        senderName: 'n'.repeat(100),
        senderAddress: `${'a'.repeat(242)}@example.com`,
        replyTo: `${'r'.repeat(242)}@example.com`,
        body: 'b'.repeat(5000),
        explanation: 'e'.repeat(2000),
        displayedLinks: links(5),
      };

      const response = await send('post', SCENARIOS, adaToken, longest);

      expect(response.status).toBe(201);
      expect(response.body).toMatchObject(longest);
      expect(await storedScenario((response.body as AdminScenario).id)).toMatchObject(longest);
    });

    it('takes the creator from the token: each admin is the creator of their own scenario', async () => {
      const first = await create(FULL_SCENARIO, adaToken);
      const second = await create(MINIMAL_SCENARIO, belaToken);

      expect(first.createdBy).toBe(adaId);
      expect(second.createdBy).toBe(belaId);
      expect(second.id).not.toBe(first.id);
      expect((await storedScenario(second.id)).createdById).toBe(belaId);
    });
  });

  describe('TC-55 an admin lists (paged) and reads scenarios with the answer key (AC-14.2)', () => {
    it('reads one scenario: 200 with the answer key and the audit fields', async () => {
      const created = await create(FULL_SCENARIO);

      const response = await send('get', `${SCENARIOS}/${created.id}`, belaToken);

      expect(response.status).toBe(200);
      expect(response.type).toBe('application/json');
      expect(response.body).toEqual(created);
      expect(response.body).toMatchObject({
        isPhishing: FULL_SCENARIO.isPhishing,
        indicators: FULL_SCENARIO.indicators,
        explanation: FULL_SCENARIO.explanation,
      });
    });

    it('lists the library: 200 with items, total and the answer key of every item', async () => {
      const first = await create(FULL_SCENARIO);
      const second = await create(MINIMAL_SCENARIO);

      const response = await send('get', SCENARIOS, adaToken);

      expect(response.status).toBe(200);
      expect(response.type).toBe('application/json');
      const page = response.body as AdminScenarioPage;
      expect(Object.keys(page).sort()).toEqual(['items', 'total']);
      expect(page.total).toBe(2);
      expect(page.items).toHaveLength(2);
      expect(page.items).toEqual(expect.arrayContaining([first, second]));
      for (const item of page.items) {
        for (const field of ANSWER_KEY_FIELDS) expect(item).toHaveProperty(field);
      }
    });

    it('gives one page at a time: limit and offset walk through the library, oldest first', async () => {
      const ids = await seed(5);

      const pages: AdminScenarioPage[] = [];
      for (const offset of [0, 2, 4]) {
        const response = await send('get', SCENARIOS, adaToken).query({ limit: 2, offset });
        expect(response.status).toBe(200);
        pages.push(response.body as AdminScenarioPage);
      }

      expect(pages.map((page) => page.total)).toEqual([5, 5, 5]);
      expect(pages.map((page) => page.items.length)).toEqual([2, 2, 1]);
      const listed = pages.flatMap((page) => page.items);
      // Every scenario exactly once over the three pages.
      expect(listed.map((item) => item.id).sort()).toEqual([...ids].sort());
      const times = listed.map((item) => new Date(item.createdAt).getTime());
      expect(times).toEqual([...times].sort((a, b) => a - b));
    });

    it('gives an empty page with the total after the last scenario', async () => {
      await seed(3);

      const response = await send('get', SCENARIOS, adaToken).query({ limit: 2, offset: 3 });

      expect(response.status).toBe(200);
      expect(response.body).toEqual({ items: [], total: 3 });
    });

    it('uses a page size of 20 when no limit is given', async () => {
      await seed(21);

      const response = await send('get', SCENARIOS, adaToken);

      expect(response.status).toBe(200);
      const page = response.body as AdminScenarioPage;
      expect(page.total).toBe(21);
      expect(page.items).toHaveLength(20);
    });

    it('gives an empty library as an empty page', async () => {
      const response = await send('get', SCENARIOS, adaToken);

      expect(response.status).toBe(200);
      expect(response.body).toEqual({ items: [], total: 0 });
    });

    it.each([
      ['limit', { limit: 0 }],
      ['limit', { limit: 101 }],
      ['limit', { limit: 'many' }],
      ['offset', { offset: -1 }],
    ])('refuses a paging value outside the contract (%s: %j) with 400', async (field, query) => {
      await seed(1);

      const response = await send('get', SCENARIOS, adaToken).query(query);

      expectValidationError(response, field);
    });

    it('shows a seeded scenario (no audit event) as last changed by its creator', async () => {
      const [id] = await seed(1);

      const response = await send('get', `${SCENARIOS}/${id as string}`, belaToken);

      expect(response.status).toBe(200);
      expect(response.body).toMatchObject({ id, createdBy: adaId, updatedBy: adaId });
    });

    it('gives 404 for a scenario that does not exist and 400 for an id that is no UUID', async () => {
      await seed(1);

      expectProblem(await send('get', `${SCENARIOS}/${UNKNOWN_ID}`, adaToken), 404, 'Not Found');
      expectValidationError(await send('get', `${SCENARIOS}/not-a-uuid`, adaToken), 'scenarioId');
    });
  });

  describe('TC-56 replacing a scenario gives 200 with the new state, unknown gives 404 (AC-14.3)', () => {
    const REPLACEMENT = {
      subject: 'Reminder: fire drill on Thursday',
      senderName: 'Facility Team',
      senderAddress: 'facility@example.com',
      replyTo: 'facility-desk@example.com',
      body: 'The fire drill starts at 10:00. Please leave the building by the stairs.',
      displayedLinks: [{ label: 'Evacuation plan', target: 'http://intranet.test/evacuation' }],
      isPhishing: false,
      indicators: [],
      difficulty: 'easy',
      explanation: 'An expected announcement from a known internal sender.',
    };

    it('returns the new state and keeps id, creation time and creator', async () => {
      const created = await create(FULL_SCENARIO, adaToken);

      const response = await send('put', `${SCENARIOS}/${created.id}`, belaToken, REPLACEMENT);

      expect(response.status).toBe(200);
      expect(response.type).toBe('application/json');
      expect(Object.keys(response.body as object).sort()).toEqual(ADMIN_SCENARIO_FIELDS);
      const updated = response.body as AdminScenario;
      expect(updated).toMatchObject(REPLACEMENT);
      expect(updated.id).toBe(created.id);
      expect(updated.createdAt).toBe(created.createdAt);
      expect(updated.createdBy).toBe(adaId);
      // The last change is by the admin of the token of this request.
      expect(updated.updatedBy).toBe(belaId);
      expect(new Date(updated.updatedAt).getTime()).toBeGreaterThanOrEqual(
        new Date(created.updatedAt).getTime(),
      );
    });

    it('stores the new state: the row, a later read and the list show it', async () => {
      const created = await create(FULL_SCENARIO);

      const response = await send('put', `${SCENARIOS}/${created.id}`, belaToken, REPLACEMENT);

      expect(await prisma.scenario.count()).toBe(1);
      expect(await storedScenario(created.id)).toMatchObject({
        ...REPLACEMENT,
        createdById: adaId,
        deletedAt: null,
      });
      const read = await send('get', `${SCENARIOS}/${created.id}`, adaToken).expect(200);
      expect(read.body).toEqual(response.body);
      const list = await send('get', SCENARIOS, adaToken).expect(200);
      expect(list.body).toEqual({ items: [response.body], total: 1 });
    });

    it('replaces every field: an optional field that is left out becomes empty', async () => {
      const created = await create(FULL_SCENARIO);

      const response = await send('put', `${SCENARIOS}/${created.id}`, adaToken, MINIMAL_SCENARIO);

      expect(response.status).toBe(200);
      const updated = response.body as AdminScenario;
      expect(updated).toMatchObject(MINIMAL_SCENARIO);
      expect(updated).not.toHaveProperty('replyTo');
      expect(updated.displayedLinks).toEqual([]);
      expect(updated.indicators).toEqual([]);
      expect(await storedScenario(created.id)).toMatchObject({
        replyTo: null,
        displayedLinks: [],
        indicators: [],
      });
    });

    it('changes only the scenario of the request', async () => {
      const target = await create(FULL_SCENARIO);
      const other = await create(MINIMAL_SCENARIO);
      const otherRow = await storedScenario(other.id);

      await send('put', `${SCENARIOS}/${target.id}`, adaToken, REPLACEMENT).expect(200);

      expect(await storedScenario(other.id)).toEqual(otherRow);
    });

    it('gives 404 for a scenario that does not exist and stores nothing', async () => {
      await create(FULL_SCENARIO);
      const before = await storedState();

      const response = await send('put', `${SCENARIOS}/${UNKNOWN_ID}`, adaToken, REPLACEMENT);

      expectProblem(response, 404, 'Not Found');
      expect(await storedState()).toEqual(before);
    });

    it('gives 404 for a deleted scenario: an update cannot bring it back', async () => {
      const created = await create(FULL_SCENARIO);
      await send('delete', `${SCENARIOS}/${created.id}`, adaToken).expect(204);
      const before = await storedState();

      const response = await send('put', `${SCENARIOS}/${created.id}`, adaToken, REPLACEMENT);

      expectProblem(response, 404, 'Not Found');
      expect(await storedState()).toEqual(before);
    });
  });

  describe('TC-57 deleting gives 204 and the scenario is never offered again, unknown gives 404 (AC-14.4)', () => {
    it('answers 204 without a body', async () => {
      const created = await create(FULL_SCENARIO);

      const response = await send('delete', `${SCENARIOS}/${created.id}`, adaToken);

      expect(response.status).toBe(204);
      expect(response.text).toBe('');
    });

    it('is a soft delete: the row stays and the admin operations no longer show it', async () => {
      const kept = await create(MINIMAL_SCENARIO);
      const deleted = await create(FULL_SCENARIO);
      const before = Date.now();

      await send('delete', `${SCENARIOS}/${deleted.id}`, adaToken).expect(204);

      // The row is still there with everything it had; only `deletedAt` is set.
      expect(await prisma.scenario.count()).toBe(2);
      const row = await storedScenario(deleted.id);
      expect(row).toMatchObject({ ...FULL_SCENARIO, createdById: adaId });
      expect(row.deletedAt?.getTime()).toBeGreaterThanOrEqual(before - 5000);
      expect((await storedScenario(kept.id)).deletedAt).toBeNull();
      // Invisible for read and list.
      expectProblem(await send('get', `${SCENARIOS}/${deleted.id}`, adaToken), 404, 'Not Found');
      const list = await send('get', SCENARIOS, adaToken).expect(200);
      expect(list.body).toEqual({ items: [kept], total: 1 });
    });

    it('never offers the deleted scenario in a new session', async () => {
      const ids = await seed(4);
      const deletedId = ids[1] as string;
      await send('delete', `${SCENARIOS}/${deletedId}`, adaToken).expect(204);

      // The selection is random: many sessions of the largest possible size and of size one.
      const offered = new Set<string>();
      for (let round = 0; round < 10; round += 1) {
        for (const scenarioCount of [3, 1]) {
          const response = await startSession(leoToken, scenarioCount);
          expect(response.status).toBe(201);
          for (const scenario of (response.body as StartedSession).scenarios) {
            offered.add(scenario.id);
          }
        }
      }

      expect(offered.has(deletedId)).toBe(false);
      expect([...offered].sort()).toEqual(ids.filter((id) => id !== deletedId).sort());
      expect(await prisma.sessionItem.count({ where: { scenarioId: deletedId } })).toBe(0);
    });

    it('takes the deleted scenario out of the pool: a session of the old pool size gets 422', async () => {
      const ids = await seed(3);
      // Before the delete the pool is large enough for a session of three.
      expect((await startSession(leoToken, 3)).status).toBe(201);
      await send('delete', `${SCENARIOS}/${ids[0] as string}`, adaToken).expect(204);
      const sessionsBefore = await prisma.trainingSession.count();

      const response = await startSession(leoToken, 3);

      expectProblem(response, 422, 'Unprocessable Content');
      expect(await prisma.trainingSession.count()).toBe(sessionsBefore);
      // The two scenarios that are left can still be practised.
      expect((await startSession(leoToken, 2)).status).toBe(201);
    });

    it('keeps a session that already contains the scenario valid', async () => {
      const [id] = await seed(1);
      const started = await startSession(leoToken, 1);
      expect(started.status).toBe(201);
      const session = started.body as StartedSession;

      await send('delete', `${SCENARIOS}/${id as string}`, adaToken).expect(204);

      const answered = await send('post', `${SESSIONS}/${session.id}/answers`, leoToken, {
        scenarioId: id,
        verdict: 'phishing',
      });
      expect(answered.status).toBe(200);
      await send('post', `${SESSIONS}/${session.id}/complete`, leoToken).expect(200);
    });

    it('gives 404 for a scenario that does not exist', async () => {
      await create(FULL_SCENARIO);
      const before = await storedState();

      const response = await send('delete', `${SCENARIOS}/${UNKNOWN_ID}`, adaToken);

      expectProblem(response, 404, 'Not Found');
      expect(await storedState()).toEqual(before);
    });

    it('gives 404 for a second delete and does not move the deletion time', async () => {
      const created = await create(FULL_SCENARIO);
      await send('delete', `${SCENARIOS}/${created.id}`, adaToken).expect(204);
      const before = await storedState();

      const response = await send('delete', `${SCENARIOS}/${created.id}`, belaToken);

      expectProblem(response, 404, 'Not Found');
      expect(await storedState()).toEqual(before);
    });

    it('deletes only the scenario of the request', async () => {
      const ids = await seed(3);

      await send('delete', `${SCENARIOS}/${ids[1] as string}`, adaToken).expect(204);

      const rows = await prisma.scenario.findMany({ where: { deletedAt: null } });
      expect(rows.map((row) => row.id).sort()).toEqual([ids[0], ids[2]].sort());
    });
  });

  describe('TC-58 data that breaks the contract gives 400 with errors[] and nothing is stored (AC-14.5)', () => {
    it.each(INVALID_BODIES)('create with %s: 400 and no scenario', async (_case, body, field) => {
      const response = await send('post', SCENARIOS, adaToken, body);

      expectValidationError(response, field);
      expect(await prisma.scenario.count()).toBe(0);
      expect(await prisma.auditEvent.count()).toBe(0);
    });

    it.each(INVALID_BODIES)(
      'replace with %s: 400 and the stored scenario is unchanged',
      async (_case, body, field) => {
        const created = await create(MINIMAL_SCENARIO);
        const before = await storedState();

        const response = await send('put', `${SCENARIOS}/${created.id}`, adaToken, body);

        expectValidationError(response, field);
        expect(await storedState()).toEqual(before);
      },
    );

    it('names every broken field when a request has several', async () => {
      const response = await send('post', SCENARIOS, adaToken, {
        ...without(FULL_SCENARIO, 'explanation'),
        subject: 's'.repeat(201),
        displayedLinks: links(6),
        indicators: ['scary_logo'],
        category: 'banking',
      });

      expectProblem(response, 400, 'Bad Request');
      expect(fieldsOf(response)).toEqual(
        expect.arrayContaining([
          'explanation',
          'subject',
          'displayedLinks',
          'indicators.0',
          'category',
        ]),
      );
      expect(await prisma.scenario.count()).toBe(0);
    });

    it('refuses a request without a body and a body that is not JSON', async () => {
      const empty = await send('post', SCENARIOS, adaToken);
      const broken = await request(app)
        .post(SCENARIOS)
        .set('Authorization', `Bearer ${adaToken}`)
        .set('Content-Type', 'application/json')
        .send('{"subject": "Half a scenario"');

      expect(empty.status).toBeGreaterThanOrEqual(400);
      expect(empty.status).toBeLessThan(500);
      expectProblem(broken, 400, 'Bad Request');
      expect(await prisma.scenario.count()).toBe(0);
    });

    it('refuses a scenario id that is no UUID before anything is looked up', async () => {
      await create(MINIMAL_SCENARIO);
      const before = await storedState();

      const replaced = await send('put', `${SCENARIOS}/not-a-uuid`, adaToken, FULL_SCENARIO);
      const deleted = await send('delete', `${SCENARIOS}/not-a-uuid`, adaToken);

      expectValidationError(replaced, 'scenarioId');
      expectValidationError(deleted, 'scenarioId');
      expect(await storedState()).toEqual(before);
    });
  });

  describe('TC-59 each successful create, update and delete writes exactly one audit event (AC-14.6, D-06)', () => {
    it('create: one event with actor, UTC time, action, scenarioId and every field that was set', async () => {
      const before = Date.now();

      const scenario = await create(FULL_SCENARIO, adaToken);

      const after = Date.now();
      const events = await auditEvents();
      expect(events).toHaveLength(1);
      const [event] = events;
      expect(event).toMatchObject({ actorId: adaId, action: 'create', scenarioId: scenario.id });
      expect([...(event?.changedFields ?? [])].sort()).toEqual([...INPUT_FIELDS].sort());
      // A point in time (timestamptz), read back as UTC, at the moment of the request.
      const time = event?.createdAt.getTime() ?? 0;
      expect(event?.createdAt.toISOString()).toMatch(/Z$/);
      expect(time).toBeGreaterThanOrEqual(before - 5000);
      expect(time).toBeLessThanOrEqual(after + 5000);
    });

    it('create with only the required fields: the event names only those fields', async () => {
      const scenario = await create(MINIMAL_SCENARIO, belaToken);

      const events = await auditEvents();
      expect(events).toHaveLength(1);
      expect(events[0]).toMatchObject({
        actorId: belaId,
        action: 'create',
        scenarioId: scenario.id,
      });
      expect([...(events[0]?.changedFields ?? [])].sort()).toEqual([...REQUIRED_FIELDS].sort());
    });

    it('update: one new event with only the fields that differ', async () => {
      const scenario = await create(FULL_SCENARIO, adaToken);

      await send('put', `${SCENARIOS}/${scenario.id}`, belaToken, {
        ...FULL_SCENARIO,
        subject: 'A new subject',
        isPhishing: false,
      }).expect(200);

      const events = await auditEvents();
      expect(events).toHaveLength(2);
      const update = events.find((event) => event.action === 'update');
      expect(update).toMatchObject({ actorId: belaId, scenarioId: scenario.id });
      expect([...(update?.changedFields ?? [])].sort()).toEqual(['isPhishing', 'subject']);
    });

    it.each<[string, ScenarioBody, string[]]>([
      ['every field', MINIMAL_SCENARIO, INPUT_FIELDS],
      ['the reply-to address left out', without(FULL_SCENARIO, 'replyTo'), ['replyTo']],
      ['the links left out', without(FULL_SCENARIO, 'displayedLinks'), ['displayedLinks']],
      ['the indicators left out', without(FULL_SCENARIO, 'indicators'), ['indicators']],
      [
        'the links in another order',
        { ...FULL_SCENARIO, displayedLinks: [...FULL_SCENARIO.displayedLinks].reverse() },
        ['displayedLinks'],
      ],
      [
        'one more indicator',
        { ...FULL_SCENARIO, indicators: [...FULL_SCENARIO.indicators, 'generic_greeting'] },
        ['indicators'],
      ],
      ['another difficulty', { ...FULL_SCENARIO, difficulty: 'medium' }, ['difficulty']],
      [
        'another explanation and body',
        { ...FULL_SCENARIO, explanation: 'A new explanation.', body: 'A new body.' },
        ['body', 'explanation'],
      ],
    ])(
      'update with %s: the event names exactly the changed fields',
      async (_case, body, changed) => {
        const scenario = await create(FULL_SCENARIO);

        await send('put', `${SCENARIOS}/${scenario.id}`, adaToken, body).expect(200);

        const events = await prisma.auditEvent.findMany({ where: { action: 'update' } });
        expect(events).toHaveLength(1);
        expect([...(events[0]?.changedFields ?? [])].sort()).toEqual([...changed].sort());
      },
    );

    it.each<[string, ScenarioBody]>([
      ['the same data', FULL_SCENARIO],
      [
        'the indicators in another order',
        { ...FULL_SCENARIO, indicators: [...FULL_SCENARIO.indicators].reverse() },
      ],
    ])('update with %s: one event with an empty list of fields', async (_case, body) => {
      const scenario = await create(FULL_SCENARIO);

      await send('put', `${SCENARIOS}/${scenario.id}`, belaToken, body).expect(200);

      const events = await prisma.auditEvent.findMany({ where: { action: 'update' } });
      expect(events).toHaveLength(1);
      expect(events[0]).toMatchObject({
        actorId: belaId,
        scenarioId: scenario.id,
        changedFields: [],
      });
    });

    it('delete: one new event with an empty list, and the scenarioId is kept', async () => {
      const scenario = await create(FULL_SCENARIO, adaToken);
      const before = Date.now();

      await send('delete', `${SCENARIOS}/${scenario.id}`, belaToken).expect(204);

      const events = await auditEvents();
      expect(events).toHaveLength(2);
      const deletion = events.find((event) => event.action === 'delete');
      expect(deletion).toMatchObject({
        actorId: belaId,
        scenarioId: scenario.id,
        changedFields: [],
      });
      expect(deletion?.createdAt.getTime()).toBeGreaterThanOrEqual(before - 5000);
      // The event still points at a stored (soft-deleted) scenario.
      expect((await storedScenario(scenario.id)).deletedAt).not.toBeNull();
    });

    it('writes one event per write, each for its own scenario and actor, in the order of the writes', async () => {
      const first = await create(FULL_SCENARIO, adaToken);
      const second = await create(MINIMAL_SCENARIO, belaToken);
      await send('put', `${SCENARIOS}/${first.id}`, belaToken, MINIMAL_SCENARIO).expect(200);
      await send('delete', `${SCENARIOS}/${second.id}`, adaToken).expect(204);
      await send('delete', `${SCENARIOS}/${first.id}`, adaToken).expect(204);

      const events = await auditEvents();
      // Events of the same millisecond have no defined order, so the history is compared as a set.
      expect(
        events.map((event) => `${event.action} ${event.scenarioId} ${event.actorId}`).sort(),
      ).toEqual(
        [
          `create ${first.id} ${adaId}`,
          `create ${second.id} ${belaId}`,
          `update ${first.id} ${belaId}`,
          `delete ${second.id} ${adaId}`,
          `delete ${first.id} ${adaId}`,
        ].sort(),
      );
      expect(new Set(events.map((event) => event.id)).size).toBe(5);
      const times = events.map((event) => event.createdAt.getTime());
      expect(times).toEqual([...times].sort((a, b) => a - b));
    });

    it('stores field names only: no value of the scenario is in any event', async () => {
      const scenario = await create(FULL_SCENARIO);
      await send('put', `${SCENARIOS}/${scenario.id}`, adaToken, {
        ...FULL_SCENARIO,
        subject: 'VALUE-MARKER a new subject',
        explanation: 'VALUE-MARKER a new explanation',
      }).expect(200);
      await send('delete', `${SCENARIOS}/${scenario.id}`, adaToken).expect(204);

      const events = await auditEvents();
      expect(events).toHaveLength(3);
      for (const event of events) {
        // No column besides who, when, what kind, which scenario and the field names.
        expect(Object.keys(event).sort()).toEqual(AUDIT_EVENT_FIELDS);
        for (const name of event.changedFields) expect(INPUT_FIELDS).toContain(name);
        expect(JSON.stringify(event)).not.toMatch(/value-marker/i);
      }
      // The same for the table itself, whatever the Prisma model says.
      const columns = await prisma.$queryRawUnsafe<{ column_name: string }[]>(
        `SELECT column_name FROM information_schema.columns WHERE table_schema = '${SCHEMA}' AND table_name = 'audit_events'`,
      );
      expect(columns.map((column) => column.column_name).sort()).toEqual([
        'action',
        'actor_id',
        'changed_fields',
        'created_at',
        'id',
        'scenario_id',
      ]);
    });

    it('writes no event for reading: list and read leave the events as they are', async () => {
      const scenario = await create(FULL_SCENARIO);
      const before = await auditEvents();

      await send('get', SCENARIOS, adaToken).expect(200);
      await send('get', `${SCENARIOS}/${scenario.id}`, belaToken).expect(200);

      expect(await auditEvents()).toEqual(before);
    });
  });

  describe('TC-60 a rejected request writes no audit event and no operation changes one (AC-14.7)', () => {
    /** One scenario created through the API, so one event exists before the rejected request. */
    let existing: AdminScenario;

    beforeEach(async () => {
      existing = await create(FULL_SCENARIO, adaToken);
    });

    it.each<[string, Method, (id: string) => string, ScenarioBody | undefined]>([
      ['create', 'post', () => SCENARIOS, without(FULL_SCENARIO, 'subject')],
      ['replace', 'put', (id) => `${SCENARIOS}/${id}`, { ...FULL_SCENARIO, category: 'x' }],
      ['delete', 'delete', () => `${SCENARIOS}/not-a-uuid`, undefined],
    ])('400: an invalid %s request writes no event', async (_operation, method, path, body) => {
      const before = await storedState();

      const response = await send(method, path(existing.id), adaToken, body);

      expectProblem(response, 400, 'Bad Request');
      expect(await storedState()).toEqual(before);
    });

    it.each<[string, Method, (id: string) => string, ScenarioBody | undefined]>([
      ['create', 'post', () => SCENARIOS, MINIMAL_SCENARIO],
      ['replace', 'put', (id) => `${SCENARIOS}/${id}`, MINIMAL_SCENARIO],
      ['delete', 'delete', (id) => `${SCENARIOS}/${id}`, undefined],
    ])('403: a %s request of a learner writes no event', async (_operation, method, path, body) => {
      const before = await storedState();

      const response = await send(method, path(existing.id), leoToken, body);

      expectProblem(response, 403, 'Forbidden');
      expect(await storedState()).toEqual(before);
    });

    it.each<[string, Method, (id: string) => string, ScenarioBody | undefined]>([
      ['create', 'post', () => SCENARIOS, MINIMAL_SCENARIO],
      ['replace', 'put', (id) => `${SCENARIOS}/${id}`, MINIMAL_SCENARIO],
      ['delete', 'delete', (id) => `${SCENARIOS}/${id}`, undefined],
    ])(
      '401: a %s request without a token writes no event',
      async (_operation, method, path, body) => {
        const before = await storedState();

        const response = await send(method, path(existing.id), undefined, body);

        expectProblem(response, 401, 'Unauthorized');
        expect(await storedState()).toEqual(before);
      },
    );

    it.each<[string, Method, ScenarioBody | undefined]>([
      ['replace', 'put', MINIMAL_SCENARIO],
      ['delete', 'delete', undefined],
    ])(
      '404: a %s request for an unknown scenario writes no event',
      async (_operation, method, body) => {
        const before = await storedState();

        const response = await send(method, `${SCENARIOS}/${randomUUID()}`, adaToken, body);

        expectProblem(response, 404, 'Not Found');
        expect(await storedState()).toEqual(before);
      },
    );

    it('404: replace and delete of an already deleted scenario write no event', async () => {
      await send('delete', `${SCENARIOS}/${existing.id}`, adaToken).expect(204);
      const before = await storedState();
      expect(before.auditEvents).toHaveLength(2);

      const replaced = await send('put', `${SCENARIOS}/${existing.id}`, adaToken, MINIMAL_SCENARIO);
      const deleted = await send('delete', `${SCENARIOS}/${existing.id}`, adaToken);

      expectProblem(replaced, 404, 'Not Found');
      expectProblem(deleted, 404, 'Not Found');
      expect(await storedState()).toEqual(before);
    });

    it('never changes or deletes an event: later operations only add events', async () => {
      const history = [await auditEvents()];
      const other = await create(MINIMAL_SCENARIO, belaToken);
      history.push(await auditEvents());
      await send('put', `${SCENARIOS}/${existing.id}`, belaToken, MINIMAL_SCENARIO).expect(200);
      history.push(await auditEvents());
      await send('put', `${SCENARIOS}/${existing.id}`, adaToken, FULL_SCENARIO).expect(200);
      history.push(await auditEvents());
      await send('delete', `${SCENARIOS}/${existing.id}`, adaToken).expect(204);
      history.push(await auditEvents());
      await send('delete', `${SCENARIOS}/${other.id}`, adaToken).expect(204);
      history.push(await auditEvents());
      // Reads and rejected requests in between.
      await send('get', SCENARIOS, adaToken).expect(200);
      await send('delete', `${SCENARIOS}/${existing.id}`, adaToken).expect(404);
      await send('post', SCENARIOS, leoToken, MINIMAL_SCENARIO).expect(403);
      history.push(await auditEvents());

      expect(history.map((events) => events.length)).toEqual([1, 2, 3, 4, 5, 6, 6]);
      // Every earlier state of the table is still there, row for row.
      const final = history[history.length - 1] ?? [];
      for (const earlier of history) {
        for (const event of earlier) {
          expect(final.find((candidate) => candidate.id === event.id)).toEqual(event);
        }
      }
    });

    it('offers no operation on audit events: every such request is refused and changes nothing', async () => {
      const [event] = await auditEvents();
      const before = await storedState();
      const paths = [
        `${API}/admin/audit-events`,
        `${API}/admin/audit-events/${event?.id ?? ''}`,
        `${SCENARIOS}/${existing.id}/audit-events`,
      ];

      for (const path of paths) {
        for (const method of ['get', 'post', 'put', 'delete'] as const) {
          const response = await send(method, path, adaToken, method === 'get' ? undefined : {});
          expect(response.status).toBeGreaterThanOrEqual(400);
          expect(response.status).toBeLessThan(500);
        }
      }

      expect(await storedState()).toEqual(before);
    });
  });
});
