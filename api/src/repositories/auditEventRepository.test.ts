import type { AuditEvent, Prisma } from '@prisma/client';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createAuditEventRepository } from './auditEventRepository.js';

const adminId = '3f2b8c1e-6d4a-4b7e-9c1f-2a5d8e7b6c4d';
const scenarioId = '9a1d7c52-1b8e-4d0b-9a3e-2f9d7c1a5b10';

const storedEvent: AuditEvent = {
  id: '5c0e2f8a-7b1d-4e6f-8a9b-0c1d2e3f4a5b',
  actorId: adminId,
  scenarioId,
  action: 'update',
  changedFields: ['subject', 'difficulty'],
  createdAt: new Date('2026-12-01T09:30:00.000Z'),
};

const create = vi.fn();
const findMany = vi.fn();
// Only the calls the repository makes are mocked; no database is involved.
const db = { auditEvent: { create, findMany } } as unknown as Pick<
  Prisma.TransactionClient,
  'auditEvent'
>;
const repository = createAuditEventRepository(db);

beforeEach(() => {
  vi.resetAllMocks();
});

describe('auditEventRepository.create', () => {
  it('stores actor, scenario, action and the names of the changed fields', async () => {
    create.mockResolvedValue(storedEvent);

    await expect(
      repository.create({
        actorId: adminId,
        scenarioId,
        action: 'update',
        changedFields: ['subject', 'difficulty'],
      }),
    ).resolves.toEqual(storedEvent);
    expect(create).toHaveBeenCalledExactlyOnceWith({
      data: {
        actorId: adminId,
        scenarioId,
        action: 'update',
        changedFields: ['subject', 'difficulty'],
      },
    });
  });

  it('accepts an empty list of changed fields (delete)', async () => {
    create.mockResolvedValue({ ...storedEvent, action: 'delete', changedFields: [] });

    await repository.create({ actorId: adminId, scenarioId, action: 'delete', changedFields: [] });
    expect(create).toHaveBeenCalledExactlyOnceWith({
      data: expect.objectContaining({ action: 'delete', changedFields: [] }),
    });
  });

  it('passes nothing but the four audit fields to the database', async () => {
    create.mockResolvedValue(storedEvent);
    // A caller that hands over more than the event (for example field values) must not get it stored.
    const input = {
      actorId: adminId,
      scenarioId,
      action: 'create' as const,
      changedFields: ['subject'],
      subject: 'a value that must not be stored',
    };

    await repository.create(input);
    const { data } = create.mock.calls[0]?.[0] as { data: Record<string, unknown> };
    expect(Object.keys(data).sort()).toEqual(['action', 'actorId', 'changedFields', 'scenarioId']);
  });
});

describe('auditEventRepository.listByScenario', () => {
  it('returns the events of one scenario, oldest first', async () => {
    findMany.mockResolvedValue([storedEvent]);

    await expect(repository.listByScenario(scenarioId)).resolves.toEqual([storedEvent]);
    expect(findMany).toHaveBeenCalledExactlyOnceWith({
      where: { scenarioId },
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
    });
  });
});

describe('auditEventRepository.findLastActorIds', () => {
  const otherScenarioId = '1b2c3d4e-5f6a-4b7c-8d9e-0f1a2b3c4d5e';

  it('asks for the newest event of each scenario and maps scenario to actor', async () => {
    findMany.mockResolvedValue([{ scenarioId, actorId: adminId }]);

    const actors = await repository.findLastActorIds([scenarioId, otherScenarioId]);

    expect([...actors]).toEqual([[scenarioId, adminId]]);
    // A scenario without an event is simply missing.
    expect(actors.has(otherScenarioId)).toBe(false);
    expect(findMany).toHaveBeenCalledExactlyOnceWith({
      where: { scenarioId: { in: [scenarioId, otherScenarioId] } },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      distinct: ['scenarioId'],
      select: { scenarioId: true, actorId: true },
    });
  });
});

describe('auditEventRepository', () => {
  it('offers no way to change or delete an event', () => {
    expect(Object.keys(repository).sort()).toEqual([
      'create',
      'findLastActorIds',
      'listByScenario',
    ]);
  });
});
