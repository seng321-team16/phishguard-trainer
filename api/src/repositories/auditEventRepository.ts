import type { AuditAction, AuditEvent, Prisma } from '@prisma/client';

/** One scenario change to record (D-06). Field values are never part of an event. */
export interface AuditEventInput {
  /** The admin who made the change. */
  actorId: string;
  scenarioId: string;
  action: AuditAction;
  /** Names of the changed fields only. */
  changedFields: string[];
}

export interface AuditEventRepository {
  create(input: AuditEventInput): Promise<AuditEvent>;
  /** The history of one scenario, oldest event first. */
  listByScenario(scenarioId: string): Promise<AuditEvent[]>;
  /**
   * For each of the given scenarios the actor of its newest event (scenario id → actor id).
   * A scenario without any event (for example a seeded one) is not in the map.
   */
  findLastActorIds(scenarioIds: string[]): Promise<Map<string, string>>;
}

/**
 * Data access for the `audit_events` table. There is no update and no delete on purpose:
 * audit events cannot be changed through the application.
 *
 * Accepts the Prisma client or a transaction client, so the event is written in the same
 * transaction as the scenario change it describes.
 */
export function createAuditEventRepository(
  db: Pick<Prisma.TransactionClient, 'auditEvent'>,
): AuditEventRepository {
  return {
    create({ actorId, scenarioId, action, changedFields }) {
      return db.auditEvent.create({ data: { actorId, scenarioId, action, changedFields } });
    },

    listByScenario(scenarioId) {
      return db.auditEvent.findMany({
        where: { scenarioId },
        orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
      });
    },

    async findLastActorIds(scenarioIds) {
      // Newest first and one row per scenario: the first row of each scenario is its last event.
      const events = await db.auditEvent.findMany({
        where: { scenarioId: { in: scenarioIds } },
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        distinct: ['scenarioId'],
        select: { scenarioId: true, actorId: true },
      });
      return new Map(events.map((event) => [event.scenarioId, event.actorId]));
    },
  };
}
