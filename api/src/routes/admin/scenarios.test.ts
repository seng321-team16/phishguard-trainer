import { Router } from 'express';
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  createScenarioStore,
  scenarioId,
  type ScenarioStore,
} from '../../../test/helpers/scenarioStore.js';
import { createApp } from '../../app.js';
import { createRequireAuth } from '../../middleware/requireAuth.js';
import { createScenarioService } from '../../services/scenarioService.js';
import { createTokenService } from '../../services/tokenService.js';
import { createAdminRouter } from '../admin.js';
import { createAdminScenariosRouter } from './scenarios.js';

const LEARNER_ID = '3f2b8c1e-6d4a-4b7e-9c1f-2a5d8e7b6c4d';
const ADMIN_ID = 'd2b7f4c1-9a3e-4c5d-a1f8-6b0e2c7d4a19';
const OTHER_ADMIN_ID = '7c1d2e3f-4a5b-4c6d-8e7f-9a0b1c2d3e4f';
const UNKNOWN_ID = '99999999-0000-4000-8000-000000000000';
const NOW = new Date('2026-11-15T12:00:00.000Z');
/** The time the store writes to `updatedAt` on an update. */
const UPDATED_AT = new Date('2026-11-15T11:30:00.000Z');

const tokens = createTokenService({ secret: 'unit-test-secret-not-used-anywhere-else' });
const learnerToken = tokens.issue({ id: LEARNER_ID, role: 'learner' }).accessToken;
const adminToken = tokens.issue({ id: ADMIN_ID, role: 'admin' }).accessToken;
const otherAdminToken = tokens.issue({ id: OTHER_ADMIN_ID, role: 'admin' }).accessToken;

// The "tables" behind fake repositories with the rules of the real ones; a new store per test.
let store: ScenarioStore = createScenarioStore(UPDATED_AT);

const serviceOnStore = () =>
  createScenarioService({
    // Looked up on every call, so the service always works on the store of the running test.
    scenarios: {
      list: (page) => store.scenarios.list(page),
      findById: (id) => store.scenarios.findById(id),
    },
    auditEvents: { findLastActorIds: (ids) => store.auditEvents.findLastActorIds(ids) },
    transaction: (work) => store.transaction(work),
    now: () => NOW,
  });

// The real routes and service behind the real contract validator, requests and responses:
// a response that does not match api/openapi.yaml fails the test with a 500.
const logger = { error: vi.fn() };
const router = Router();
router.use(createAdminRouter(createRequireAuth(tokens)));
router.use(createAdminScenariosRouter(serviceOnStore()));
const app = createApp({ router, logger, validateResponses: true });

const fullInput = {
  subject: 'Your account will be closed today',
  senderName: 'Example Bank Support',
  senderAddress: 'support@examp1e-bank.test',
  replyTo: 'helpdesk@other-domain.test',
  body: 'Dear customer, confirm your password within 2 hours.',
  displayedLinks: [{ label: 'Confirm now', target: 'http://login.examp1e-bank.test/confirm' }],
  isPhishing: true,
  indicators: ['sender_domain_mismatch', 'urgent_language'],
  difficulty: 'easy',
  explanation: 'The sender domain is misspelled and the text creates time pressure.',
};

const minimalInput = {
  subject: 'Team lunch on Friday',
  senderName: 'Office Team',
  senderAddress: 'office@example.org',
  body: 'We meet at 12:30 in the kitchen.',
  isPhishing: false,
  difficulty: 'medium',
  explanation: 'A normal internal message without any red flag.',
};

const BASE = '/api/v1/admin/scenarios';
const auth = (token: string) => ({ Authorization: `Bearer ${token}` });

const list = (query = '', token = adminToken) =>
  request(app).get(`${BASE}${query}`).set(auth(token));
const create = (body: object, token = adminToken) =>
  request(app).post(BASE).set(auth(token)).send(body);
const get = (id: string, token = adminToken) => request(app).get(`${BASE}/${id}`).set(auth(token));
const update = (id: string, body: object, token = adminToken) =>
  request(app).put(`${BASE}/${id}`).set(auth(token)).send(body);
const remove = (id: string, token = adminToken) =>
  request(app).delete(`${BASE}/${id}`).set(auth(token));

interface ScenarioBody {
  id: string;
  subject: string;
}
interface AuditedBody extends ScenarioBody {
  createdAt: string;
  createdBy: string;
  updatedAt: string;
  updatedBy: string;
}
interface ListBody {
  items: ScenarioBody[];
  total: number;
}
interface ProblemBody {
  status: number;
  detail?: string;
  errors?: { field: string; message: string }[];
}

beforeEach(() => {
  store = createScenarioStore(UPDATED_AT);
  logger.error.mockClear();
});

describe('POST /api/v1/admin/scenarios (adminCreateScenario)', () => {
  it('answers 201 with the stored scenario, its id, creation time and creator (AC-14.1)', async () => {
    const response = await create(fullInput);

    expect(response.status).toBe(201);
    expect(response.body).toEqual({
      ...fullInput,
      id: scenarioId(1),
      createdAt: '2026-11-15T09:01:00.000Z',
      createdBy: ADMIN_ID,
      updatedAt: '2026-11-15T09:01:00.000Z',
      updatedBy: ADMIN_ID,
    });
    expect(store.rows).toHaveLength(1);
  });

  it('accepts a scenario with only the required fields', async () => {
    const response = await create(minimalInput);

    expect(response.status).toBe(201);
    expect(response.body).toEqual({
      ...minimalInput,
      displayedLinks: [],
      indicators: [],
      id: scenarioId(1),
      createdAt: '2026-11-15T09:01:00.000Z',
      createdBy: ADMIN_ID,
      updatedAt: '2026-11-15T09:01:00.000Z',
      updatedBy: ADMIN_ID,
    });
  });

  it.each([
    ['a missing required field', { ...minimalInput, explanation: undefined }],
    ['an over-length subject', { ...minimalInput, subject: 'x'.repeat(201) }],
    [
      'more than five links',
      { ...minimalInput, displayedLinks: Array(6).fill({ label: 'Open', target: 'portal.test' }) },
    ],
    ['an unknown field', { ...minimalInput, createdBy: LEARNER_ID }],
    ['an unknown indicator code', { ...minimalInput, indicators: ['made_up_code'] }],
    ['an unknown difficulty', { ...minimalInput, difficulty: 'extreme' }],
    ['a verdict that is not a boolean', { ...minimalInput, isPhishing: 'yes' }],
  ])('answers 400 with errors[] for %s and stores nothing (AC-14.5)', async (_name, body) => {
    const response = await create(body);
    const problem = response.body as ProblemBody;

    expect(response.status).toBe(400);
    expect(response.headers['content-type']).toMatch(/application\/problem\+json/);
    expect(problem.errors?.length).toBeGreaterThan(0);
    expect(store.rows).toHaveLength(0);
  });
});

describe('GET /api/v1/admin/scenarios (adminListScenarios)', () => {
  beforeEach(async () => {
    for (let n = 1; n <= 3; n += 1) {
      await create({ ...fullInput, subject: `Scenario ${n}` });
    }
  });

  it('answers 200 with one page of scenarios including the answer key (AC-14.2)', async () => {
    const response = await list();
    const body = response.body as ListBody;

    expect(response.status).toBe(200);
    expect(body.total).toBe(3);
    expect(body.items.map((item) => item.subject)).toEqual([
      'Scenario 1',
      'Scenario 2',
      'Scenario 3',
    ]);
    expect(body.items[0]).toEqual({
      ...fullInput,
      subject: 'Scenario 1',
      id: scenarioId(1),
      createdAt: '2026-11-15T09:01:00.000Z',
      createdBy: ADMIN_ID,
      updatedAt: '2026-11-15T09:01:00.000Z',
      updatedBy: ADMIN_ID,
    });
  });

  it('pages with limit and offset', async () => {
    const response = await list('?limit=2&offset=1');
    const body = response.body as ListBody;

    expect(response.status).toBe(200);
    expect(body.items.map((item) => item.subject)).toEqual(['Scenario 2', 'Scenario 3']);
    expect(body.total).toBe(3);
  });

  it.each(['?limit=0', '?limit=101', '?limit=abc', '?offset=-1'])(
    'answers 400 for the invalid paging value %s',
    async (query) => {
      const response = await list(query);

      expect(response.status).toBe(400);
      expect(response.headers['content-type']).toMatch(/application\/problem\+json/);
    },
  );
});

describe('GET /api/v1/admin/scenarios/{scenarioId} (adminGetScenario)', () => {
  it('answers 200 with the scenario and its answer key (AC-14.2)', async () => {
    const created = (await create(fullInput)).body as ScenarioBody;

    const response = await get(created.id);

    expect(response.status).toBe(200);
    expect(response.body).toEqual(created);
  });

  it('answers 404 problem+json for an unknown scenario', async () => {
    const response = await get(UNKNOWN_ID);

    expect(response.status).toBe(404);
    expect(response.headers['content-type']).toMatch(/application\/problem\+json/);
    expect(response.body).toMatchObject({ status: 404, detail: 'Scenario not found' });
  });

  it('answers 400 for an id that is not a UUID', async () => {
    expect((await get('42')).status).toBe(400);
  });
});

describe('PUT /api/v1/admin/scenarios/{scenarioId} (adminUpdateScenario)', () => {
  it('answers 200 with the new state (AC-14.3)', async () => {
    const created = (await create(fullInput)).body as ScenarioBody;

    const response = await update(created.id, minimalInput, otherAdminToken);

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      ...minimalInput,
      displayedLinks: [],
      indicators: [],
      id: created.id,
      createdAt: '2026-11-15T09:01:00.000Z',
      createdBy: ADMIN_ID,
      updatedAt: UPDATED_AT.toISOString(),
      updatedBy: OTHER_ADMIN_ID,
    });
    expect((await get(created.id)).body).toEqual(response.body);
  });

  it('answers 404 for an unknown scenario (AC-14.3)', async () => {
    const response = await update(UNKNOWN_ID, fullInput);

    expect(response.status).toBe(404);
    expect(store.rows).toHaveLength(0);
  });

  it('answers 400 for invalid data and keeps the stored scenario (AC-14.5)', async () => {
    const created = (await create(fullInput)).body as ScenarioBody;

    const response = await update(created.id, { ...fullInput, body: '' });

    expect(response.status).toBe(400);
    expect((await get(created.id)).body).toEqual(created);
  });
});

describe('DELETE /api/v1/admin/scenarios/{scenarioId} (adminDeleteScenario)', () => {
  it('answers 204 without a body and soft-deletes the scenario (AC-14.4)', async () => {
    const created = (await create(fullInput)).body as ScenarioBody;

    const response = await remove(created.id);

    expect(response.status).toBe(204);
    expect(response.text).toBe('');
    // The row is kept for old sessions; it only carries the deletion time.
    expect(store.rows).toHaveLength(1);
    expect(store.rows[0]?.deletedAt).toEqual(NOW);
  });

  it('hides a deleted scenario from every admin operation', async () => {
    const created = (await create(fullInput)).body as ScenarioBody;
    await remove(created.id);

    expect((await get(created.id)).status).toBe(404);
    expect((await update(created.id, minimalInput)).status).toBe(404);
    expect((await remove(created.id)).status).toBe(404);
    expect((await list()).body).toEqual({ items: [], total: 0 });
  });

  it('answers 404 for an unknown scenario (AC-14.4)', async () => {
    expect((await remove(UNKNOWN_ID)).status).toBe(404);
  });
});

describe('audit events of the admin writes (FR-57, D-06)', () => {
  it('each successful write produces exactly one event, with the admin of the token as actor (AC-14.6)', async () => {
    const created = (await create(fullInput)).body as ScenarioBody;
    expect(store.events).toHaveLength(1);

    await update(created.id, { ...fullInput, subject: 'A new subject' }, otherAdminToken);
    expect(store.events).toHaveLength(2);

    await remove(created.id);
    expect(store.events).toHaveLength(3);

    expect(
      store.events.map(({ actorId, scenarioId: subject, action, changedFields }) => ({
        actorId,
        scenarioId: subject,
        action,
        changedFields,
      })),
    ).toEqual([
      {
        actorId: ADMIN_ID,
        scenarioId: created.id,
        action: 'create',
        changedFields: Object.keys(fullInput),
      },
      {
        actorId: OTHER_ADMIN_ID,
        scenarioId: created.id,
        action: 'update',
        changedFields: ['subject'],
      },
      { actorId: ADMIN_ID, scenarioId: created.id, action: 'delete', changedFields: [] },
    ]);
  });

  it('the read operations produce no event', async () => {
    const created = (await create(fullInput)).body as ScenarioBody;

    await list();
    await get(created.id);

    expect(store.events).toHaveLength(1);
  });

  it('a rejected request writes no event: 400, 401, 403 and 404 (AC-14.7)', async () => {
    const created = (await create(fullInput)).body as ScenarioBody;

    const statuses = [
      (await create({ ...minimalInput, subject: '' })).status,
      (await update(created.id, { ...fullInput, body: '' })).status,
      (await request(app).post(BASE).send(minimalInput)).status,
      (await create(minimalInput, learnerToken)).status,
      (await update(created.id, minimalInput, learnerToken)).status,
      (await remove(created.id, learnerToken)).status,
      (await update(UNKNOWN_ID, fullInput)).status,
      (await remove(UNKNOWN_ID)).status,
    ];

    expect(statuses).toEqual([400, 400, 401, 403, 403, 403, 404, 404]);
    expect(store.events).toHaveLength(1);
  });

  it('shows the last admin and time of change in updatedBy and updatedAt', async () => {
    const created = (await create(fullInput)).body as AuditedBody;
    expect(created).toMatchObject({ updatedBy: ADMIN_ID, updatedAt: created.createdAt });

    await update(created.id, minimalInput, otherAdminToken);

    const read = (await get(created.id)).body as AuditedBody;
    const listed = ((await list()).body as { items: AuditedBody[] }).items[0];
    expect(read).toMatchObject({
      createdBy: ADMIN_ID,
      createdAt: created.createdAt,
      updatedBy: OTHER_ADMIN_ID,
      updatedAt: UPDATED_AT.toISOString(),
    });
    expect(listed).toEqual(read);
  });

  it('answers 500 problem+json and stores nothing when the audit event cannot be written', async () => {
    store.failAuditWith(new Error('audit write failed'));

    const response = await create(fullInput);

    expect(response.status).toBe(500);
    expect(response.headers['content-type']).toMatch(/application\/problem\+json/);
    expect(JSON.stringify(response.body)).not.toContain('audit write failed');
    expect(store.rows).toHaveLength(0);
    expect(store.events).toHaveLength(0);
    // The failure above is logged on purpose; keep it away from the contract check below.
    logger.error.mockClear();
  });
});

describe('access control', () => {
  it('answers 403 for a learner on every operation and changes nothing (AC-03.1)', async () => {
    const created = (await create(fullInput)).body as ScenarioBody;

    const responses = await Promise.all([
      list('', learnerToken),
      create(minimalInput, learnerToken),
      get(created.id, learnerToken),
      update(created.id, minimalInput, learnerToken),
      remove(created.id, learnerToken),
    ]);

    expect(responses.map((response) => response.status)).toEqual([403, 403, 403, 403, 403]);
    expect(JSON.stringify(responses.map((response) => response.body as unknown))).not.toContain(
      fullInput.explanation,
    );
    expect(store.rows).toHaveLength(1);
    expect(store.rows[0]).toMatchObject({ subject: fullInput.subject, deletedAt: null });
  });

  it('answers 401 without a token', async () => {
    const response = await request(app).get(BASE);

    expect(response.status).toBe(401);
    expect(response.headers['www-authenticate']).toBe('Bearer');
  });

  it('fails closed when mounted without the authentication in front', async () => {
    const alone = Router();
    alone.use(createAdminScenariosRouter(serviceOnStore()));
    const unguarded = createApp({ router: alone, logger, validateResponses: true });

    const response = await request(unguarded).get(BASE).set(auth(adminToken));

    expect(response.status).toBe(401);
  });

  it('never answers with a contract violation', () => {
    // Response validation is on: a response outside api/openapi.yaml would have been logged.
    expect(logger.error).not.toHaveBeenCalled();
  });
});
