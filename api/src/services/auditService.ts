import type { AuditAction } from '@prisma/client';
import type { AuditEventRepository } from '../repositories/auditEventRepository.js';
import type { ScenarioData } from '../repositories/scenarioRepository.js';

/**
 * The editable fields of a scenario (the `ScenarioInput` schema of the contract), in the
 * order of the contract. Only these names can appear in the changed fields of an audit event.
 */
export const AUDITED_FIELDS = [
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
] as const satisfies readonly (keyof ScenarioData)[];

export type AuditedField = (typeof AUDITED_FIELDS)[number];

/** A stored scenario or new scenario data, reduced to what the comparison needs. */
type Comparable = { [Field in AuditedField]?: unknown };

/** `{ label, target }` of one stored or new link; anything else in the value is ignored. */
function linkKey(link: unknown): string {
  const { label, target } = (typeof link === 'object' && link !== null ? link : {}) as {
    label?: unknown;
    target?: unknown;
  };
  return JSON.stringify([label, target]);
}

/**
 * One comparable text per field value. An optional field that is left out and its empty
 * stored form are the same value: no `replyTo` is `null` in the database, no links and no
 * indicators are empty lists.
 */
function normalise(field: AuditedField, value: unknown): string {
  switch (field) {
    case 'replyTo':
      return JSON.stringify(value ?? null);
    case 'displayedLinks':
      // An ordered list: the learner sees the links in this order, so a new order is a change.
      return JSON.stringify(Array.isArray(value) ? value.map(linkKey) : []);
    case 'indicators':
      // A set of codes (`uniqueItems` in the contract): the order carries no meaning.
      return JSON.stringify(
        Array.isArray(value) ? value.map(String).sort((a, b) => a.localeCompare(b)) : [],
      );
    default:
      return JSON.stringify(value);
  }
}

/**
 * Changed fields of a create event: the name of every field that was set, that is every
 * field the new scenario data carries (D-06). Names only – the values are never recorded.
 */
export function fieldsSet(data: ScenarioData): AuditedField[] {
  return AUDITED_FIELDS.filter((field) => data[field] !== undefined);
}

/**
 * Changed fields of an update event: the names of the fields in which the new data differs
 * from the stored scenario (D-06). An update that changes nothing gives an empty list.
 */
export function changedFields(stored: Comparable, data: Comparable): AuditedField[] {
  return AUDITED_FIELDS.filter(
    (field) => normalise(field, stored[field]) !== normalise(field, data[field]),
  );
}

export interface AuditService {
  /**
   * Records one scenario change: who (`actorId`), what kind (`action`), which scenario and
   * the names of the changed fields. The time is set by the database (UTC).
   */
  record(
    actorId: string,
    action: AuditAction,
    scenarioId: string,
    changedFields: readonly string[],
  ): Promise<void>;
}

export interface AuditServiceDependencies {
  auditEvents: Pick<AuditEventRepository, 'create'>;
}

/**
 * Writes the audit events of scenario changes (FR-57, D-06).
 *
 * Build it on the repository of the transaction that also changes the scenario: then the
 * event and the change are stored together or not at all. A change without an event would be
 * an edit nobody can trace; an event without a change would report something that never
 * happened. The service has no operation to read, change or delete events.
 */
export function createAuditService({ auditEvents }: AuditServiceDependencies): AuditService {
  return {
    async record(actorId, action, scenarioId, changedFields) {
      await auditEvents.create({
        actorId,
        scenarioId,
        action,
        changedFields: [...changedFields],
      });
    },
  };
}
