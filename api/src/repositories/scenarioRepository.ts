import type { Difficulty, IndicatorCode, Prisma, Scenario } from '@prisma/client';

/** A link shown in a scenario: label and real target, both plain text (never clickable). */
export type DisplayedLink = { label: string; target: string };

/** The editable fields of a scenario – the `ScenarioInput` schema of the contract. */
export interface ScenarioData {
  subject: string;
  senderName: string;
  senderAddress: string;
  replyTo?: string;
  body: string;
  displayedLinks?: DisplayedLink[];
  isPhishing: boolean;
  indicators?: IndicatorCode[];
  difficulty: Difficulty;
  explanation: string;
}

export interface Page {
  limit: number;
  offset: number;
}

export interface ScenarioPage {
  items: Scenario[];
  total: number;
}

export interface ScenarioRepository {
  /** Ids of the selection pool: not deleted and, when given, of that difficulty (D-14). */
  listSelectableIds(difficulty?: Difficulty): Promise<string[]>;
  /** The scenario, or null when it does not exist or is soft-deleted. */
  findById(id: string): Promise<Scenario | null>;
  /** One page of the not-deleted scenarios, oldest first, with the total number. */
  list(page: Page): Promise<ScenarioPage>;
  create(data: ScenarioData, createdById: string): Promise<Scenario>;
  /** Replaces every editable field (PUT semantics). The caller checks first that the scenario exists. */
  update(id: string, data: ScenarioData): Promise<Scenario>;
  /** Sets `deletedAt`. False when the scenario does not exist or is already deleted. */
  softDelete(id: string, now: Date): Promise<boolean>;
}

/** Only scenarios that are not soft-deleted are visible to the application. */
const notDeleted = { deletedAt: null } as const;

/**
 * All editable columns, written explicitly: an optional field that is left out is stored
 * as empty (null or an empty list), so an update never keeps an old value by accident.
 */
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
 * Data access for the `scenarios` table. The returned rows contain the answer key
 * (`isPhishing`, `indicators`, `explanation`); services must map them to `ScenarioPublic`
 * before a learner sees them (FR-31).
 *
 * Accepts the Prisma client or a transaction client, so a service can write a scenario and
 * its audit event in one transaction (D-06).
 */
export function createScenarioRepository(
  db: Pick<Prisma.TransactionClient, 'scenario'>,
): ScenarioRepository {
  return {
    async listSelectableIds(difficulty) {
      const rows = await db.scenario.findMany({
        where: { ...notDeleted, difficulty },
        select: { id: true },
        // A stable order, so a seeded random source picks the same scenarios every time.
        orderBy: { id: 'asc' },
      });
      return rows.map((row) => row.id);
    },

    findById(id) {
      return db.scenario.findFirst({ where: { id, ...notDeleted } });
    },

    async list({ limit, offset }) {
      const [items, total] = await Promise.all([
        db.scenario.findMany({
          where: notDeleted,
          orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
          take: limit,
          skip: offset,
        }),
        db.scenario.count({ where: notDeleted }),
      ]);
      return { items, total };
    },

    create(data, createdById) {
      return db.scenario.create({ data: { ...toColumns(data), createdById } });
    },

    update(id, data) {
      return db.scenario.update({ where: { id }, data: toColumns(data) });
    },

    async softDelete(id, now) {
      // The condition on deletedAt makes a second delete a no-op instead of moving the timestamp.
      const { count } = await db.scenario.updateMany({
        where: { id, ...notDeleted },
        data: { deletedAt: now },
      });
      return count === 1;
    },
  };
}
