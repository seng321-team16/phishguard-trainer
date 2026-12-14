import type { Prisma, Scenario } from '@prisma/client';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createScenarioRepository, type ScenarioData } from './scenarioRepository.js';

const adminId = '3f2b8c1e-6d4a-4b7e-9c1f-2a5d8e7b6c4d';
const scenarioId = '9a1d7c52-1b8e-4d0b-9a3e-2f9d7c1a5b10';

const fullInput: ScenarioData = {
  subject: 'Your mailbox is almost full',
  senderName: 'IT Service Desk',
  senderAddress: 'it-desk@examp1e-support.test',
  replyTo: 'helpdesk@example.org',
  body: 'Your mailbox will be locked today. Confirm your password to keep it.',
  displayedLinks: [
    { label: 'Keep my mailbox', target: 'http://mailbox.examp1e-support.test/login' },
  ],
  isPhishing: true,
  indicators: ['sender_domain_mismatch', 'urgent_language'],
  difficulty: 'easy',
  explanation: 'The sender domain is not the company domain and the message creates time pressure.',
};

const minimalInput: ScenarioData = {
  subject: 'Canteen menu for next week',
  senderName: 'Canteen',
  senderAddress: 'canteen@example.org',
  body: 'The menu for next week is on the notice board.',
  isPhishing: false,
  difficulty: 'medium',
  explanation: 'A plain internal notice: no link, no request, the sender domain is correct.',
};

const storedScenario: Scenario = {
  id: scenarioId,
  subject: fullInput.subject,
  senderName: fullInput.senderName,
  senderAddress: fullInput.senderAddress,
  replyTo: 'helpdesk@example.org',
  body: fullInput.body,
  displayedLinks: [
    { label: 'Keep my mailbox', target: 'http://mailbox.examp1e-support.test/login' },
  ],
  isPhishing: true,
  indicators: ['sender_domain_mismatch', 'urgent_language'],
  difficulty: 'easy',
  explanation: fullInput.explanation,
  createdById: adminId,
  createdAt: new Date('2026-11-15T10:00:00.000Z'),
  updatedAt: new Date('2026-11-15T10:00:00.000Z'),
  deletedAt: null,
};

const findMany = vi.fn();
const findFirst = vi.fn();
const count = vi.fn();
const create = vi.fn();
const update = vi.fn();
const updateMany = vi.fn();
// Only the calls the repository makes are mocked; no database is involved.
const db = {
  scenario: { findMany, findFirst, count, create, update, updateMany },
} as unknown as Pick<Prisma.TransactionClient, 'scenario'>;
const repository = createScenarioRepository(db);

beforeEach(() => {
  vi.resetAllMocks();
});

describe('scenarioRepository.listSelectableIds', () => {
  it('returns the ids of all scenarios that are not deleted, in a stable order', async () => {
    findMany.mockResolvedValue([{ id: 'a' }, { id: 'b' }]);

    await expect(repository.listSelectableIds()).resolves.toEqual(['a', 'b']);
    expect(findMany).toHaveBeenCalledExactlyOnceWith({
      where: { deletedAt: null, difficulty: undefined },
      select: { id: true },
      orderBy: { id: 'asc' },
    });
  });

  it('filters the pool by difficulty when one is given', async () => {
    findMany.mockResolvedValue([]);

    await expect(repository.listSelectableIds('hard')).resolves.toEqual([]);
    expect(findMany).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ where: { deletedAt: null, difficulty: 'hard' } }),
    );
  });

  it('never selects the answer key', async () => {
    findMany.mockResolvedValue([]);

    await repository.listSelectableIds();
    expect(findMany).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ select: { id: true } }),
    );
  });
});

describe('scenarioRepository.findById', () => {
  it('finds a scenario that is not deleted', async () => {
    findFirst.mockResolvedValue(storedScenario);

    await expect(repository.findById(scenarioId)).resolves.toEqual(storedScenario);
    expect(findFirst).toHaveBeenCalledExactlyOnceWith({
      where: { id: scenarioId, deletedAt: null },
    });
  });

  it('returns null for an unknown or soft-deleted scenario', async () => {
    findFirst.mockResolvedValue(null);

    await expect(repository.findById(scenarioId)).resolves.toBeNull();
  });
});

describe('scenarioRepository.list', () => {
  it('returns one page of the not-deleted scenarios with the total', async () => {
    findMany.mockResolvedValue([storedScenario]);
    count.mockResolvedValue(31);

    await expect(repository.list({ limit: 20, offset: 20 })).resolves.toEqual({
      items: [storedScenario],
      total: 31,
    });
    expect(findMany).toHaveBeenCalledExactlyOnceWith({
      where: { deletedAt: null },
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
      take: 20,
      skip: 20,
    });
    expect(count).toHaveBeenCalledExactlyOnceWith({ where: { deletedAt: null } });
  });
});

describe('scenarioRepository.create', () => {
  it('stores every field together with the creating admin', async () => {
    create.mockResolvedValue(storedScenario);

    await expect(repository.create(fullInput, adminId)).resolves.toEqual(storedScenario);
    expect(create).toHaveBeenCalledExactlyOnceWith({
      data: { ...fullInput, createdById: adminId },
    });
  });

  it('stores left-out optional fields as empty', async () => {
    create.mockResolvedValue(storedScenario);

    await repository.create(minimalInput, adminId);
    expect(create).toHaveBeenCalledExactlyOnceWith({
      data: {
        ...minimalInput,
        replyTo: null,
        displayedLinks: [],
        indicators: [],
        createdById: adminId,
      },
    });
  });
});

describe('scenarioRepository.update', () => {
  it('replaces every editable field and clears the optional ones that are left out', async () => {
    update.mockResolvedValue(storedScenario);

    await expect(repository.update(scenarioId, minimalInput)).resolves.toEqual(storedScenario);
    expect(update).toHaveBeenCalledExactlyOnceWith({
      where: { id: scenarioId },
      data: { ...minimalInput, replyTo: null, displayedLinks: [], indicators: [] },
    });
  });

  it('does not touch the creator or the delete marker', async () => {
    update.mockResolvedValue(storedScenario);

    await repository.update(scenarioId, fullInput);
    const { data } = update.mock.calls[0]?.[0] as { data: Record<string, unknown> };
    expect(data).not.toHaveProperty('createdById');
    expect(data).not.toHaveProperty('deletedAt');
  });
});

describe('scenarioRepository.softDelete', () => {
  const now = new Date('2026-12-01T09:30:00.000Z');

  it('marks a scenario as deleted instead of removing the row', async () => {
    updateMany.mockResolvedValue({ count: 1 });

    await expect(repository.softDelete(scenarioId, now)).resolves.toBe(true);
    expect(updateMany).toHaveBeenCalledExactlyOnceWith({
      where: { id: scenarioId, deletedAt: null },
      data: { deletedAt: now },
    });
  });

  it('reports false when the scenario is unknown or already deleted', async () => {
    updateMany.mockResolvedValue({ count: 0 });

    await expect(repository.softDelete(scenarioId, now)).resolves.toBe(false);
  });
});
