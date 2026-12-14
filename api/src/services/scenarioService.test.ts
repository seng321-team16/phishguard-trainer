import type { Scenario } from '@prisma/client';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  auditEventId,
  createScenarioStore,
  scenarioId,
  type ScenarioStore,
} from '../../test/helpers/scenarioStore.js';
import { NotFoundError } from '../errors/index.js';
import { AUDITED_FIELDS } from './auditService.js';
import {
  createScenarioService,
  DEFAULT_LIMIT,
  SCENARIO_NOT_FOUND_DETAIL,
  toAdminScenario,
  type ScenarioInputDto,
  type ScenarioService,
} from './scenarioService.js';

const ADMIN_ID = 'd2b7f4c1-9a3e-4c5d-a1f8-6b0e2c7d4a19';
const OTHER_ADMIN_ID = '7c1d2e3f-4a5b-4c6d-8e7f-9a0b1c2d3e4f';
const UNKNOWN_ID = '99999999-0000-4000-8000-000000000000';
const NOW = new Date('2026-11-15T12:00:00.000Z');
/** The time the store writes to `updatedAt` on an update. */
const UPDATED_AT = new Date('2026-11-15T11:30:00.000Z');
/** `createdAt` of the first scenario of a store; its `updatedAt` too until the first update. */
const FIRST_CREATED_AT = '2026-11-15T09:01:00.000Z';

const fullInput: ScenarioInputDto = {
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

/** Only the required fields of `ScenarioInput`. */
const minimalInput: ScenarioInputDto = {
  subject: 'Team lunch on Friday',
  senderName: 'Office Team',
  senderAddress: 'office@example.org',
  body: 'We meet at 12:30 in the kitchen.',
  isPhishing: false,
  difficulty: 'medium',
  explanation: 'A normal internal message without any red flag.',
};

const MINIMAL_FIELDS = [
  'subject',
  'senderName',
  'senderAddress',
  'body',
  'isPhishing',
  'difficulty',
  'explanation',
];

const stored: Scenario = {
  id: scenarioId(1),
  subject: fullInput.subject,
  senderName: fullInput.senderName,
  senderAddress: fullInput.senderAddress,
  replyTo: 'helpdesk@other-domain.test',
  body: fullInput.body,
  displayedLinks: [{ label: 'Confirm now', target: 'http://login.examp1e-bank.test/confirm' }],
  isPhishing: true,
  indicators: ['sender_domain_mismatch', 'urgent_language'],
  difficulty: 'easy',
  explanation: fullInput.explanation,
  createdById: ADMIN_ID,
  createdAt: new Date('2026-11-15T09:01:00.000Z'),
  updatedAt: new Date('2026-11-15T10:00:00.000Z'),
  deletedAt: null,
};

let store: ScenarioStore;
let service: ScenarioService;

const serviceOn = (target: ScenarioStore, now: () => Date = () => NOW) =>
  createScenarioService({
    scenarios: target.scenarios,
    auditEvents: target.auditEvents,
    transaction: target.transaction,
    now,
  });

beforeEach(() => {
  store = createScenarioStore(UPDATED_AT);
  service = serviceOn(store);
});

describe('toAdminScenario', () => {
  it('maps a stored scenario to the AdminScenario schema, answer key and audit fields included', () => {
    expect(toAdminScenario(stored, OTHER_ADMIN_ID)).toEqual({
      ...fullInput,
      id: scenarioId(1),
      createdAt: '2026-11-15T09:01:00.000Z',
      createdBy: ADMIN_ID,
      updatedAt: '2026-11-15T10:00:00.000Z',
      updatedBy: OTHER_ADMIN_ID,
    });
  });

  it('names the creator as updatedBy when the scenario has no audit event', () => {
    expect(toAdminScenario(stored).updatedBy).toBe(ADMIN_ID);
  });

  it.each(['createdById', 'deletedAt'])('has no internal column %s', (field) => {
    expect(toAdminScenario(stored)).not.toHaveProperty(field);
  });

  it('leaves replyTo out when the scenario has none', () => {
    expect(toAdminScenario({ ...stored, replyTo: null })).not.toHaveProperty('replyTo');
  });

  it('passes on only label and target of a displayed link', () => {
    const dto = toAdminScenario({
      ...stored,
      displayedLinks: [{ label: 'Open', target: 'http://portal.example.com', extra: 'x' }, 'junk'],
    });

    expect(dto.displayedLinks).toEqual([{ label: 'Open', target: 'http://portal.example.com' }]);
  });
});

describe('createScenario', () => {
  it('stores the scenario and returns it with id and audit fields (AC-14.1)', async () => {
    const created = await service.createScenario(ADMIN_ID, fullInput);

    expect(created).toEqual({
      ...fullInput,
      id: scenarioId(1),
      createdAt: FIRST_CREATED_AT,
      createdBy: ADMIN_ID,
      updatedAt: FIRST_CREATED_AT,
      updatedBy: ADMIN_ID,
    });
    expect(store.rows).toHaveLength(1);
    expect(store.rows[0]).toMatchObject({ subject: fullInput.subject, createdById: ADMIN_ID });
  });

  it('takes the creator from its argument: the admin of the token', async () => {
    const created = await service.createScenario(OTHER_ADMIN_ID, minimalInput);

    expect(created.createdBy).toBe(OTHER_ADMIN_ID);
    expect(created.updatedBy).toBe(OTHER_ADMIN_ID);
  });

  it('stores empty optional fields when only the required fields are given', async () => {
    const created = await service.createScenario(ADMIN_ID, minimalInput);

    expect(created).toEqual({
      ...minimalInput,
      displayedLinks: [],
      indicators: [],
      id: scenarioId(1),
      createdAt: FIRST_CREATED_AT,
      createdBy: ADMIN_ID,
      updatedAt: FIRST_CREATED_AT,
      updatedBy: ADMIN_ID,
    });
    expect(created).not.toHaveProperty('replyTo');
  });

  it('writes only the fields of ScenarioInput, whatever else the input carries', async () => {
    const link = { label: 'Open', target: 'http://portal.example.com', onclick: 'x' };
    const hostile: ScenarioInputDto = Object.assign(
      { id: UNKNOWN_ID, createdById: OTHER_ADMIN_ID, createdBy: OTHER_ADMIN_ID, deletedAt: NOW },
      minimalInput,
      { displayedLinks: [link] },
    );

    const created = await service.createScenario(ADMIN_ID, hostile);

    expect(created.id).toBe(scenarioId(1));
    expect(created.createdBy).toBe(ADMIN_ID);
    expect(store.rows[0]?.deletedAt).toBeNull();
    expect(store.rows[0]?.displayedLinks).toEqual([
      { label: 'Open', target: 'http://portal.example.com' },
    ]);
    // The audit event names fields of ScenarioInput only.
    expect(store.events[0]?.changedFields).toEqual(
      [...MINIMAL_FIELDS, 'displayedLinks'].sort(byContract),
    );
  });
});

/** Sorts field names into the order of the contract (the order of the audit events). */
function byContract(a: string, b: string): number {
  const order: readonly string[] = AUDITED_FIELDS;
  return order.indexOf(a) - order.indexOf(b);
}

describe('listScenarios', () => {
  beforeEach(async () => {
    for (let n = 1; n <= 5; n += 1) {
      await service.createScenario(ADMIN_ID, { ...minimalInput, subject: `Scenario ${n}` });
    }
  });

  it('returns the library with the answer keys and the total (AC-14.2)', async () => {
    const page = await service.listScenarios();

    expect(page.total).toBe(5);
    expect(page.items.map((item) => item.subject)).toEqual([
      'Scenario 1',
      'Scenario 2',
      'Scenario 3',
      'Scenario 4',
      'Scenario 5',
    ]);
    expect(page.items[0]).toMatchObject({
      isPhishing: false,
      indicators: [],
      explanation: minimalInput.explanation,
    });
  });

  it('gives every scenario its own audit fields', async () => {
    await service.updateScenario(OTHER_ADMIN_ID, scenarioId(2), minimalInput);

    const page = await service.listScenarios();

    expect(page.items.map((item) => item.updatedBy)).toEqual([
      ADMIN_ID,
      OTHER_ADMIN_ID,
      ADMIN_ID,
      ADMIN_ID,
      ADMIN_ID,
    ]);
    expect(page.items[1]?.updatedAt).toBe(UPDATED_AT.toISOString());
    expect(page.items[0]?.updatedAt).toBe(page.items[0]?.createdAt);
  });

  it('pages with limit and offset; the total counts all pages', async () => {
    const page = await service.listScenarios({ limit: 2, offset: 3 });

    expect(page.items.map((item) => item.subject)).toEqual(['Scenario 4', 'Scenario 5']);
    expect(page.total).toBe(5);
  });

  it('uses the defaults of the contract when no page is given', async () => {
    const seen: unknown[] = [];
    const spying = createScenarioService({
      scenarios: {
        ...store.scenarios,
        list: (page) => {
          seen.push(page);
          return store.scenarios.list(page);
        },
      },
      auditEvents: store.auditEvents,
      transaction: store.transaction,
    });

    await spying.listScenarios();
    await spying.listScenarios({ offset: 2 });

    expect(seen).toEqual([
      { limit: DEFAULT_LIMIT, offset: 0 },
      { limit: DEFAULT_LIMIT, offset: 2 },
    ]);
  });

  it('answers an empty page beyond the last scenario without asking for audit events', async () => {
    const quiet = createScenarioService({
      scenarios: store.scenarios,
      auditEvents: {
        findLastActorIds: () => Promise.reject(new Error('must not be called for an empty page')),
      },
      transaction: store.transaction,
    });

    expect(await quiet.listScenarios({ limit: 20, offset: 50 })).toEqual({ items: [], total: 5 });
  });

  it('does not list a deleted scenario and does not count it', async () => {
    await service.deleteScenario(ADMIN_ID, scenarioId(2));

    const page = await service.listScenarios();

    expect(page.total).toBe(4);
    expect(page.items.map((item) => item.id)).not.toContain(scenarioId(2));
  });
});

describe('getScenario', () => {
  it('returns the scenario with its answer key (AC-14.2)', async () => {
    const created = await service.createScenario(ADMIN_ID, fullInput);

    expect(await service.getScenario(created.id)).toEqual(created);
  });

  it('names the creator as updatedBy for a seeded scenario without audit events', async () => {
    store.seed(stored);

    const scenario = await service.getScenario(stored.id);

    expect(scenario.createdBy).toBe(ADMIN_ID);
    expect(scenario.updatedBy).toBe(ADMIN_ID);
    expect(scenario.updatedAt).toBe('2026-11-15T10:00:00.000Z');
  });

  it('throws 404 for an unknown scenario', async () => {
    await expect(service.getScenario(UNKNOWN_ID)).rejects.toThrow(
      new NotFoundError(SCENARIO_NOT_FOUND_DETAIL),
    );
  });

  it('throws 404 for a deleted scenario', async () => {
    const created = await service.createScenario(ADMIN_ID, fullInput);
    await service.deleteScenario(ADMIN_ID, created.id);

    await expect(service.getScenario(created.id)).rejects.toBeInstanceOf(NotFoundError);
  });
});

describe('updateScenario', () => {
  it('replaces the editable fields and returns the new state (AC-14.3)', async () => {
    const created = await service.createScenario(ADMIN_ID, minimalInput);

    const updated = await service.updateScenario(OTHER_ADMIN_ID, created.id, fullInput);

    expect(updated).toEqual({
      ...fullInput,
      id: created.id,
      createdAt: created.createdAt,
      createdBy: created.createdBy,
      updatedAt: UPDATED_AT.toISOString(),
      updatedBy: OTHER_ADMIN_ID,
    });
    expect(await service.getScenario(created.id)).toEqual(updated);
  });

  it('empties the optional fields that the new data leaves out (PUT, not PATCH)', async () => {
    const created = await service.createScenario(ADMIN_ID, fullInput);

    const updated = await service.updateScenario(ADMIN_ID, created.id, minimalInput);

    expect(updated).not.toHaveProperty('replyTo');
    expect(updated.displayedLinks).toEqual([]);
    expect(updated.indicators).toEqual([]);
  });

  it('keeps id, createdAt and createdBy, also when another admin updates', async () => {
    const created = await service.createScenario(ADMIN_ID, fullInput);
    const hostile = { ...minimalInput, id: UNKNOWN_ID, createdById: OTHER_ADMIN_ID };

    const updated = await service.updateScenario(
      OTHER_ADMIN_ID,
      created.id,
      hostile as ScenarioInputDto,
    );

    expect(updated.id).toBe(created.id);
    expect(updated.createdAt).toBe(created.createdAt);
    expect(updated.createdBy).toBe(ADMIN_ID);
    expect(updated.updatedBy).toBe(OTHER_ADMIN_ID);
  });

  it('throws 404 for an unknown scenario and writes nothing', async () => {
    await expect(service.updateScenario(ADMIN_ID, UNKNOWN_ID, fullInput)).rejects.toThrow(
      new NotFoundError(SCENARIO_NOT_FOUND_DETAIL),
    );
    expect(store.calls.update).toBe(0);
  });

  it('throws 404 for a deleted scenario: an update cannot bring it back', async () => {
    const created = await service.createScenario(ADMIN_ID, fullInput);
    await service.deleteScenario(ADMIN_ID, created.id);

    await expect(service.updateScenario(ADMIN_ID, created.id, minimalInput)).rejects.toBeInstanceOf(
      NotFoundError,
    );
    expect(store.calls.update).toBe(0);
    expect(store.rows[0]?.subject).toBe(fullInput.subject);
  });
});

describe('deleteScenario', () => {
  it('soft-deletes: the row stays and gets deletedAt from the clock (AC-14.4)', async () => {
    const created = await service.createScenario(ADMIN_ID, fullInput);

    await expect(service.deleteScenario(ADMIN_ID, created.id)).resolves.toBeUndefined();

    // Nothing is removed, so session items and audit events that point to the row stay valid.
    expect(store.rows).toHaveLength(1);
    expect(store.rows[0]).toMatchObject({ id: created.id, deletedAt: NOW });
    expect(store.rows[0]?.explanation).toBe(fullInput.explanation);
  });

  it('leaves the other scenarios untouched', async () => {
    const first = await service.createScenario(ADMIN_ID, fullInput);
    const second = await service.createScenario(ADMIN_ID, minimalInput);

    await service.deleteScenario(ADMIN_ID, first.id);

    expect(await service.getScenario(second.id)).toEqual(second);
    expect(store.rows[1]?.deletedAt).toBeNull();
  });

  it('throws 404 for an unknown scenario', async () => {
    await expect(service.deleteScenario(ADMIN_ID, UNKNOWN_ID)).rejects.toThrow(
      new NotFoundError(SCENARIO_NOT_FOUND_DETAIL),
    );
  });

  it('throws 404 for a second delete and keeps the first deletedAt', async () => {
    const created = await service.createScenario(ADMIN_ID, fullInput);
    await service.deleteScenario(ADMIN_ID, created.id);
    const later = serviceOn(store, () => new Date('2026-11-16T08:00:00.000Z'));

    await expect(later.deleteScenario(ADMIN_ID, created.id)).rejects.toBeInstanceOf(NotFoundError);
    expect(store.rows[0]?.deletedAt).toEqual(NOW);
  });
});

describe('audit events (FR-57, D-06)', () => {
  it('create writes exactly one event with every field that was set (AC-14.6)', async () => {
    const created = await service.createScenario(ADMIN_ID, minimalInput);

    expect(store.events).toEqual([
      {
        id: auditEventId(1),
        actorId: ADMIN_ID,
        scenarioId: created.id,
        action: 'create',
        changedFields: MINIMAL_FIELDS,
        createdAt: expect.any(Date) as Date,
      },
    ]);
  });

  it('create with all fields names all ten fields', async () => {
    await service.createScenario(ADMIN_ID, fullInput);

    expect(store.events).toHaveLength(1);
    expect(store.events[0]?.changedFields).toEqual([...AUDITED_FIELDS]);
  });

  it('update writes exactly one event with only the fields that differ (AC-14.6)', async () => {
    const created = await service.createScenario(ADMIN_ID, fullInput);

    await service.updateScenario(OTHER_ADMIN_ID, created.id, {
      ...fullInput,
      subject: 'A new subject',
      difficulty: 'hard',
    });

    expect(store.events).toHaveLength(2);
    expect(store.events[1]).toMatchObject({
      actorId: OTHER_ADMIN_ID,
      scenarioId: created.id,
      action: 'update',
      changedFields: ['subject', 'difficulty'],
    });
  });

  it('update names the optional fields that the new data empties', async () => {
    const created = await service.createScenario(ADMIN_ID, fullInput);

    await service.updateScenario(ADMIN_ID, created.id, {
      ...fullInput,
      replyTo: undefined,
      displayedLinks: undefined,
      indicators: undefined,
    });

    expect(store.events[1]?.changedFields).toEqual(['replyTo', 'displayedLinks', 'indicators']);
  });

  it('an update that changes nothing still writes one event, with an empty list (D-06)', async () => {
    const created = await service.createScenario(ADMIN_ID, fullInput);

    await service.updateScenario(ADMIN_ID, created.id, fullInput);

    expect(store.events).toHaveLength(2);
    expect(store.events[1]).toMatchObject({ action: 'update', changedFields: [] });
  });

  it('delete writes exactly one event with an empty list (AC-14.6)', async () => {
    const created = await service.createScenario(ADMIN_ID, fullInput);

    await service.deleteScenario(OTHER_ADMIN_ID, created.id);

    expect(store.events).toHaveLength(2);
    expect(store.events[1]).toMatchObject({
      actorId: OTHER_ADMIN_ID,
      scenarioId: created.id,
      action: 'delete',
      changedFields: [],
    });
  });

  it('writes one event per write over the life of a scenario, oldest first', async () => {
    const created = await service.createScenario(ADMIN_ID, minimalInput);
    await service.updateScenario(ADMIN_ID, created.id, fullInput);
    await service.updateScenario(OTHER_ADMIN_ID, created.id, minimalInput);
    await service.deleteScenario(ADMIN_ID, created.id);

    expect(store.events.map((event) => event.action)).toEqual([
      'create',
      'update',
      'update',
      'delete',
    ]);
    expect(new Set(store.events.map((event) => event.scenarioId))).toEqual(new Set([created.id]));
  });

  it('stores field names only, never a value', async () => {
    const created = await service.createScenario(ADMIN_ID, fullInput);
    await service.updateScenario(ADMIN_ID, created.id, { ...fullInput, subject: 'Secret subject' });

    const text = JSON.stringify(store.events);

    for (const value of [fullInput.subject, 'Secret subject', fullInput.explanation]) {
      expect(text).not.toContain(value);
    }
  });

  it('the read operations write no event', async () => {
    const created = await service.createScenario(ADMIN_ID, fullInput);

    await service.getScenario(created.id);
    await service.listScenarios();

    expect(store.events).toHaveLength(1);
  });

  it.each([
    [
      'update of an unknown scenario',
      (s: ScenarioService) => s.updateScenario(ADMIN_ID, UNKNOWN_ID, fullInput),
    ],
    [
      'delete of an unknown scenario',
      (s: ScenarioService) => s.deleteScenario(ADMIN_ID, UNKNOWN_ID),
    ],
    [
      'update of a deleted scenario',
      (s: ScenarioService) => s.updateScenario(ADMIN_ID, scenarioId(1), fullInput),
    ],
    ['second delete', (s: ScenarioService) => s.deleteScenario(ADMIN_ID, scenarioId(1))],
  ])('a rejected %s writes no event (AC-14.7)', async (_name, attempt) => {
    await service.createScenario(ADMIN_ID, fullInput);
    await service.deleteScenario(ADMIN_ID, scenarioId(1));
    const before = store.events;

    await expect(attempt(service)).rejects.toBeInstanceOf(NotFoundError);

    expect(store.events).toEqual(before);
  });
});

describe('scenario change and audit event share one transaction (D-06)', () => {
  const failure = new Error('audit write failed');

  it('runs every write in exactly one transaction and no read in one', async () => {
    const created = await service.createScenario(ADMIN_ID, fullInput);
    await service.updateScenario(ADMIN_ID, created.id, minimalInput);
    await service.getScenario(created.id);
    await service.listScenarios();
    await service.deleteScenario(ADMIN_ID, created.id);

    expect(store.calls.transaction).toBe(3);
  });

  it('writes through the repositories of the transaction, not the ones for reading', async () => {
    const readOnly = createScenarioService({
      // Reading repositories without any write method: a write outside the transaction would throw.
      scenarios: { list: store.scenarios.list, findById: store.scenarios.findById },
      auditEvents: { findLastActorIds: store.auditEvents.findLastActorIds },
      transaction: store.transaction,
      now: () => NOW,
    });

    const created = await readOnly.createScenario(ADMIN_ID, fullInput);
    await readOnly.updateScenario(ADMIN_ID, created.id, minimalInput);
    await readOnly.deleteScenario(ADMIN_ID, created.id);

    expect(store.events).toHaveLength(3);
  });

  it('create: no scenario is stored when the audit event cannot be written', async () => {
    store.failAuditWith(failure);

    await expect(service.createScenario(ADMIN_ID, fullInput)).rejects.toBe(failure);

    expect(store.rows).toEqual([]);
    expect(store.events).toEqual([]);
  });

  it('update: the scenario keeps its old state when the audit event cannot be written', async () => {
    const created = await service.createScenario(ADMIN_ID, fullInput);
    store.failAuditWith(failure);

    await expect(service.updateScenario(ADMIN_ID, created.id, minimalInput)).rejects.toBe(failure);

    store.failAuditWith(undefined);
    expect(await service.getScenario(created.id)).toEqual(created);
    expect(store.events).toHaveLength(1);
  });

  it('delete: the scenario stays in the library when the audit event cannot be written', async () => {
    const created = await service.createScenario(ADMIN_ID, fullInput);
    store.failAuditWith(failure);

    await expect(service.deleteScenario(ADMIN_ID, created.id)).rejects.toBe(failure);

    expect(store.rows[0]?.deletedAt).toBeNull();
    expect(store.events).toHaveLength(1);
  });
});
