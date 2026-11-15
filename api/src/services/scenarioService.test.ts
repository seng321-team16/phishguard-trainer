import type { Scenario } from '@prisma/client';
import { beforeEach, describe, expect, it } from 'vitest';
import { NotFoundError } from '../errors/index.js';
import type { ScenarioData, ScenarioRepository } from '../repositories/scenarioRepository.js';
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

const scenarioId = (n: number) => `10000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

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

/**
 * An in-memory repository with the rules of the real one: deleted rows are invisible, the
 * list is oldest first, an update replaces every editable column, a delete only sets
 * `deletedAt`. `rows` is the "table", so a test can look at what is really stored.
 */
function createFakeRepository() {
  const rows: Scenario[] = [];
  const calls = { update: 0, softDelete: 0 };

  const toColumns = (data: ScenarioData) => ({
    subject: data.subject,
    senderName: data.senderName,
    senderAddress: data.senderAddress,
    replyTo: data.replyTo ?? null,
    body: data.body,
    displayedLinks: data.displayedLinks ?? [],
    isPhishing: data.isPhishing,
    indicators: data.indicators ?? [],
    difficulty: data.difficulty,
    explanation: data.explanation,
  });
  const visible = () => rows.filter((row) => row.deletedAt === null);

  const repository: Pick<
    ScenarioRepository,
    'list' | 'findById' | 'create' | 'update' | 'softDelete'
  > = {
    list({ limit, offset }) {
      const all = visible();
      return Promise.resolve({ items: all.slice(offset, offset + limit), total: all.length });
    },
    findById(id) {
      return Promise.resolve(visible().find((row) => row.id === id) ?? null);
    },
    create(data, createdById) {
      const n = rows.length + 1;
      const createdAt = new Date(Date.UTC(2026, 10, 15, 9, n));
      const row: Scenario = {
        id: scenarioId(n),
        ...toColumns(data),
        createdById,
        createdAt,
        updatedAt: createdAt,
        deletedAt: null,
      };
      rows.push(row);
      return Promise.resolve(row);
    },
    update(id, data) {
      calls.update += 1;
      const index = rows.findIndex((row) => row.id === id);
      const current = rows[index];
      if (current === undefined) return Promise.reject(new Error('no such row'));
      const row: Scenario = { ...current, ...toColumns(data), updatedAt: NOW };
      rows[index] = row;
      return Promise.resolve(row);
    },
    softDelete(id, now) {
      calls.softDelete += 1;
      const index = rows.findIndex((row) => row.id === id && row.deletedAt === null);
      const current = rows[index];
      if (current === undefined) return Promise.resolve(false);
      rows[index] = { ...current, deletedAt: now };
      return Promise.resolve(true);
    },
  };

  return { repository, rows, calls };
}

let fake: ReturnType<typeof createFakeRepository>;
let service: ScenarioService;

beforeEach(() => {
  fake = createFakeRepository();
  service = createScenarioService({ scenarios: fake.repository, now: () => NOW });
});

describe('toAdminScenario', () => {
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

  it('maps a stored scenario to the AdminScenario schema, answer key included', () => {
    expect(toAdminScenario(stored)).toEqual({
      ...fullInput,
      id: scenarioId(1),
      createdAt: '2026-11-15T09:01:00.000Z',
      createdBy: ADMIN_ID,
    });
  });

  it.each(['createdById', 'updatedAt', 'deletedAt'])('has no internal column %s', (field) => {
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
  it('stores the scenario and returns it with id, createdAt and createdBy (AC-14.1)', async () => {
    const created = await service.createScenario(ADMIN_ID, fullInput);

    expect(created).toEqual({
      ...fullInput,
      id: scenarioId(1),
      createdAt: '2026-11-15T09:01:00.000Z',
      createdBy: ADMIN_ID,
    });
    expect(fake.rows).toHaveLength(1);
    expect(fake.rows[0]).toMatchObject({ subject: fullInput.subject, createdById: ADMIN_ID });
  });

  it('takes the creator from its argument: the admin of the token', async () => {
    const created = await service.createScenario(OTHER_ADMIN_ID, minimalInput);

    expect(created.createdBy).toBe(OTHER_ADMIN_ID);
  });

  it('stores empty optional fields when only the required fields are given', async () => {
    const created = await service.createScenario(ADMIN_ID, minimalInput);

    expect(created).toEqual({
      ...minimalInput,
      displayedLinks: [],
      indicators: [],
      id: scenarioId(1),
      createdAt: '2026-11-15T09:01:00.000Z',
      createdBy: ADMIN_ID,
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
    expect(fake.rows[0]?.deletedAt).toBeNull();
    expect(fake.rows[0]?.displayedLinks).toEqual([
      { label: 'Open', target: 'http://portal.example.com' },
    ]);
  });
});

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

  it('pages with limit and offset; the total counts all pages', async () => {
    const page = await service.listScenarios({ limit: 2, offset: 3 });

    expect(page.items.map((item) => item.subject)).toEqual(['Scenario 4', 'Scenario 5']);
    expect(page.total).toBe(5);
  });

  it('uses the defaults of the contract when no page is given', async () => {
    const seen: unknown[] = [];
    const spying = createScenarioService({
      scenarios: {
        ...fake.repository,
        list: (page) => {
          seen.push(page);
          return fake.repository.list(page);
        },
      },
    });

    await spying.listScenarios();
    await spying.listScenarios({ offset: 2 });

    expect(seen).toEqual([
      { limit: DEFAULT_LIMIT, offset: 0 },
      { limit: DEFAULT_LIMIT, offset: 2 },
    ]);
  });

  it('answers an empty page beyond the last scenario', async () => {
    expect(await service.listScenarios({ limit: 20, offset: 50 })).toEqual({ items: [], total: 5 });
  });

  it('does not list a deleted scenario and does not count it', async () => {
    await service.deleteScenario(scenarioId(2));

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

  it('throws 404 for an unknown scenario', async () => {
    await expect(service.getScenario(UNKNOWN_ID)).rejects.toThrow(
      new NotFoundError(SCENARIO_NOT_FOUND_DETAIL),
    );
  });

  it('throws 404 for a deleted scenario', async () => {
    const created = await service.createScenario(ADMIN_ID, fullInput);
    await service.deleteScenario(created.id);

    await expect(service.getScenario(created.id)).rejects.toBeInstanceOf(NotFoundError);
  });
});

describe('updateScenario', () => {
  it('replaces the editable fields and returns the new state (AC-14.3)', async () => {
    const created = await service.createScenario(ADMIN_ID, minimalInput);

    const updated = await service.updateScenario(created.id, fullInput);

    expect(updated).toEqual({
      ...fullInput,
      id: created.id,
      createdAt: created.createdAt,
      createdBy: created.createdBy,
    });
    expect(await service.getScenario(created.id)).toEqual(updated);
  });

  it('empties the optional fields that the new data leaves out (PUT, not PATCH)', async () => {
    const created = await service.createScenario(ADMIN_ID, fullInput);

    const updated = await service.updateScenario(created.id, minimalInput);

    expect(updated).not.toHaveProperty('replyTo');
    expect(updated.displayedLinks).toEqual([]);
    expect(updated.indicators).toEqual([]);
  });

  it('keeps id, createdAt and createdBy', async () => {
    const created = await service.createScenario(ADMIN_ID, fullInput);
    const hostile = { ...minimalInput, id: UNKNOWN_ID, createdById: OTHER_ADMIN_ID };

    const updated = await service.updateScenario(created.id, hostile as ScenarioInputDto);

    expect(updated.id).toBe(created.id);
    expect(updated.createdAt).toBe(created.createdAt);
    expect(updated.createdBy).toBe(ADMIN_ID);
  });

  it('throws 404 for an unknown scenario and writes nothing', async () => {
    await expect(service.updateScenario(UNKNOWN_ID, fullInput)).rejects.toThrow(
      new NotFoundError(SCENARIO_NOT_FOUND_DETAIL),
    );
    expect(fake.calls.update).toBe(0);
  });

  it('throws 404 for a deleted scenario: an update cannot bring it back', async () => {
    const created = await service.createScenario(ADMIN_ID, fullInput);
    await service.deleteScenario(created.id);

    await expect(service.updateScenario(created.id, minimalInput)).rejects.toBeInstanceOf(
      NotFoundError,
    );
    expect(fake.calls.update).toBe(0);
    expect(fake.rows[0]?.subject).toBe(fullInput.subject);
  });
});

describe('deleteScenario', () => {
  it('soft-deletes: the row stays and gets deletedAt from the clock (AC-14.4)', async () => {
    const created = await service.createScenario(ADMIN_ID, fullInput);

    await expect(service.deleteScenario(created.id)).resolves.toBeUndefined();

    // Nothing is removed, so session items and audit events that point to the row stay valid.
    expect(fake.rows).toHaveLength(1);
    expect(fake.rows[0]).toMatchObject({ id: created.id, deletedAt: NOW });
    expect(fake.rows[0]?.explanation).toBe(fullInput.explanation);
  });

  it('leaves the other scenarios untouched', async () => {
    const first = await service.createScenario(ADMIN_ID, fullInput);
    const second = await service.createScenario(ADMIN_ID, minimalInput);

    await service.deleteScenario(first.id);

    expect(await service.getScenario(second.id)).toEqual(second);
    expect(fake.rows[1]?.deletedAt).toBeNull();
  });

  it('throws 404 for an unknown scenario', async () => {
    await expect(service.deleteScenario(UNKNOWN_ID)).rejects.toThrow(
      new NotFoundError(SCENARIO_NOT_FOUND_DETAIL),
    );
  });

  it('throws 404 for a second delete and keeps the first deletedAt', async () => {
    const created = await service.createScenario(ADMIN_ID, fullInput);
    await service.deleteScenario(created.id);
    const later = createScenarioService({
      scenarios: fake.repository,
      now: () => new Date('2026-11-16T08:00:00.000Z'),
    });

    await expect(later.deleteScenario(created.id)).rejects.toBeInstanceOf(NotFoundError);
    expect(fake.rows[0]?.deletedAt).toEqual(NOW);
  });
});
