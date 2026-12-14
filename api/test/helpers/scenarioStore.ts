import type { AuditEvent, Scenario } from '@prisma/client';
import type {
  AuditEventInput,
  AuditEventRepository,
} from '../../src/repositories/auditEventRepository.js';
import type {
  ScenarioData,
  ScenarioRepository,
} from '../../src/repositories/scenarioRepository.js';
import type { ScenarioTransaction } from '../../src/services/scenarioService.js';

/** The id of the n-th scenario created in a store. */
export const scenarioId = (n: number) => `10000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

/** The id of the n-th audit event written in a store. */
export const auditEventId = (n: number) => `20000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

function toColumns(data: ScenarioData) {
  return {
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
  };
}

/**
 * In-memory stand-in for the `scenarios` and `audit_events` tables with the rules of the real
 * repositories: deleted scenarios are invisible, the list is oldest first, an update replaces
 * every editable column and sets `updatedAt`, a delete only sets `deletedAt`, audit events
 * are only added.
 *
 * `transaction` behaves like a database transaction: when the work throws, both tables are
 * put back to their state before it, so a test can see that nothing was half written.
 *
 * `rows` and `events` are the "tables", so a test can look at what is really stored.
 *
 * @param updatedAt the time every update writes to `updatedAt`
 */
export function createScenarioStore(updatedAt: Date) {
  let rows: Scenario[] = [];
  let events: AuditEvent[] = [];
  let created = 0;
  let recorded = 0;
  let auditFailure: Error | undefined;
  const calls = { update: 0, softDelete: 0, transaction: 0 };

  const visible = () => rows.filter((row) => row.deletedAt === null);

  const scenarios: Pick<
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
      created += 1;
      const createdAt = new Date(Date.UTC(2026, 10, 15, 9, created));
      const row: Scenario = {
        id: scenarioId(created),
        ...toColumns(data),
        createdById,
        createdAt,
        updatedAt: createdAt,
        deletedAt: null,
      };
      rows = [...rows, row];
      return Promise.resolve(row);
    },
    update(id, data) {
      calls.update += 1;
      const current = rows.find((row) => row.id === id);
      if (current === undefined) return Promise.reject(new Error('no such row'));
      const next: Scenario = { ...current, ...toColumns(data), updatedAt };
      rows = rows.map((row) => (row.id === id ? next : row));
      return Promise.resolve(next);
    },
    softDelete(id, now) {
      calls.softDelete += 1;
      const current = rows.find((row) => row.id === id && row.deletedAt === null);
      if (current === undefined) return Promise.resolve(false);
      rows = rows.map((row) => (row.id === id ? { ...current, deletedAt: now } : row));
      return Promise.resolve(true);
    },
  };

  const auditEvents: Pick<AuditEventRepository, 'create' | 'findLastActorIds'> = {
    create({ actorId, scenarioId: subject, action, changedFields }: AuditEventInput) {
      if (auditFailure !== undefined) return Promise.reject(auditFailure);
      recorded += 1;
      const event: AuditEvent = {
        id: auditEventId(recorded),
        actorId,
        scenarioId: subject,
        action,
        changedFields: [...changedFields],
        createdAt: new Date(Date.UTC(2026, 10, 15, 10, 0, recorded)),
      };
      events = [...events, event];
      return Promise.resolve(event);
    },
    findLastActorIds(scenarioIds) {
      // Events are stored oldest first, so a later event of the same scenario wins.
      const wanted = events.filter((event) => scenarioIds.includes(event.scenarioId));
      return Promise.resolve(new Map(wanted.map((event) => [event.scenarioId, event.actorId])));
    },
  };

  const transaction: ScenarioTransaction = async (work) => {
    calls.transaction += 1;
    const before = { rows, events };
    try {
      return await work({ scenarios, auditEvents });
    } catch (error) {
      // Rollback. The arrays are never mutated in place, so the old references are the old state.
      ({ rows, events } = before);
      throw error;
    }
  };

  return {
    scenarios,
    auditEvents,
    transaction,
    calls,
    get rows() {
      return rows;
    },
    get events() {
      return events;
    },
    /** Puts scenarios into the table without an audit event, like the seed script does. */
    seed(...seeded: Scenario[]) {
      rows = [...rows, ...seeded];
    },
    /** From now on every audit write fails (pass `undefined` to end it). */
    failAuditWith(error: Error | undefined) {
      auditFailure = error;
    },
  };
}

export type ScenarioStore = ReturnType<typeof createScenarioStore>;
