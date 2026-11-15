import type { Schemas } from '@phishguard/contract';
import type { Scenario } from '@prisma/client';
import { NotFoundError } from '../errors/index.js';
import { toScenarioPublic } from '../mappers/scenarioMapper.js';
import type { AuditEventRepository } from '../repositories/auditEventRepository.js';
import type { Page, ScenarioData, ScenarioRepository } from '../repositories/scenarioRepository.js';
import { changedFields, createAuditService, fieldsSet } from './auditService.js';

/** The editable fields of a scenario – the request body of create and update. */
export type ScenarioInputDto = Schemas['ScenarioInput'];

/**
 * A scenario as an admin sees it: with the answer key, its id and the audit fields (who
 * created it and when, who changed it last and when).
 */
export type AdminScenarioDto = Schemas['AdminScenario'];

export interface AdminScenarioPageDto {
  items: AdminScenarioDto[];
  /** Number of scenarios in the library (not deleted), over all pages. */
  total: number;
}

/** The paging defaults of the contract (`Limit` and `Offset` parameters). */
export const DEFAULT_LIMIT = 20;

export const SCENARIO_NOT_FOUND_DETAIL = 'Scenario not found';

/**
 * The `AdminScenario` schema of the contract: the learner view plus the answer key and the
 * audit fields. Built from an explicit list of fields, so internal columns (`deletedAt`) and
 * any column added later never reach a response by accident.
 *
 * `lastActorId` is the actor of the newest audit event of the scenario. A scenario without
 * an event (a seeded one, never changed since) was last touched by its creator.
 *
 * Only for admin responses: the result contains the answer key (FR-31).
 */
export function toAdminScenario(scenario: Scenario, lastActorId?: string): AdminScenarioDto {
  return {
    ...toScenarioPublic(scenario),
    isPhishing: scenario.isPhishing,
    indicators: [...scenario.indicators],
    difficulty: scenario.difficulty,
    explanation: scenario.explanation,
    createdAt: scenario.createdAt.toISOString(),
    createdBy: scenario.createdById,
    updatedAt: scenario.updatedAt.toISOString(),
    updatedBy: lastActorId ?? scenario.createdById,
  };
}

/**
 * The input rebuilt from exactly the fields of `ScenarioInput`. The contract validator has
 * already rejected unknown properties; this keeps the rule in the service too, so nothing but
 * these fields can reach the database (no `id`, `createdBy` or `deletedAt` from a caller).
 */
function toScenarioData(input: ScenarioInputDto): ScenarioData {
  return {
    subject: input.subject,
    senderName: input.senderName,
    senderAddress: input.senderAddress,
    replyTo: input.replyTo,
    body: input.body,
    displayedLinks: input.displayedLinks?.map(({ label, target }) => ({ label, target })),
    isPhishing: input.isPhishing,
    indicators: input.indicators,
    difficulty: input.difficulty,
    explanation: input.explanation,
  };
}

export interface ScenarioService {
  /** One page of the library, oldest first, with the answer keys (FR-53). */
  listScenarios(page?: Partial<Page>): Promise<AdminScenarioPageDto>;
  /**
   * Stores a new scenario; the creator is the admin of the verified token (FR-52). Writes one
   * `create` audit event with the names of all fields that were set (FR-57).
   */
  createScenario(adminId: string, input: ScenarioInputDto): Promise<AdminScenarioDto>;
  /** One scenario with its answer key. 404 when it does not exist or is deleted. */
  getScenario(scenarioId: string): Promise<AdminScenarioDto>;
  /**
   * Replaces every editable field (PUT): an optional field that is left out becomes empty.
   * `id`, `createdAt` and `createdBy` never change. Writes one `update` audit event with the
   * names of the fields that differ – an empty list when nothing differs (D-06). 404, and no
   * event, when the scenario does not exist or is deleted (FR-54, FR-57).
   */
  updateScenario(
    adminId: string,
    scenarioId: string,
    input: ScenarioInputDto,
  ): Promise<AdminScenarioDto>;
  /**
   * Soft delete: the row stays and gets `deletedAt`. From then on the scenario is not in the
   * selection pool of new sessions and not visible to the admin operations, but sessions that
   * already contain it, their answers and results stay valid (FR-55, DR-7). Writes one
   * `delete` audit event with an empty list of fields. 404, and no event, when the scenario
   * does not exist or is already deleted.
   */
  deleteScenario(adminId: string, scenarioId: string): Promise<void>;
}

/** The repositories of one scenario change; all of them work in the same transaction. */
export interface ScenarioWriteRepositories {
  scenarios: Pick<ScenarioRepository, 'findById' | 'create' | 'update' | 'softDelete'>;
  auditEvents: Pick<AuditEventRepository, 'create'>;
}

/**
 * Runs `work` in one database transaction: everything written through the repositories it
 * receives is committed together when `work` resolves and rolled back when it throws.
 */
export type ScenarioTransaction = <T>(
  work: (repositories: ScenarioWriteRepositories) => Promise<T>,
) => Promise<T>;

export interface ScenarioServiceDependencies {
  /** For the read operations (no transaction needed). */
  scenarios: Pick<ScenarioRepository, 'list' | 'findById'>;
  /** For `updatedBy` of the read operations. */
  auditEvents: Pick<AuditEventRepository, 'findLastActorIds'>;
  /** For the three write operations: scenario change and audit event in one transaction. */
  transaction: ScenarioTransaction;
  /** The clock for `deletedAt`; tests pass a fixed time. */
  now?: () => Date;
}

export function createScenarioService({
  scenarios,
  auditEvents,
  transaction,
  now = () => new Date(),
}: ScenarioServiceDependencies): ScenarioService {
  return {
    async listScenarios({ limit = DEFAULT_LIMIT, offset = 0 } = {}) {
      const { items, total } = await scenarios.list({ limit, offset });
      const lastActors =
        items.length === 0
          ? new Map<string, string>()
          : await auditEvents.findLastActorIds(items.map((item) => item.id));
      return { items: items.map((item) => toAdminScenario(item, lastActors.get(item.id))), total };
    },

    // The three writes below follow one pattern (D-06): the scenario change and its audit
    // event go through the repositories of the same transaction. If either write fails, both
    // are rolled back – there is never a change without an event or an event without a change.
    // A request that is rejected (404 here; 400, 401 and 403 earlier) writes no event.

    createScenario(adminId, input) {
      const data = toScenarioData(input);
      return transaction(async (tx) => {
        const scenario = await tx.scenarios.create(data, adminId);
        await createAuditService(tx).record(adminId, 'create', scenario.id, fieldsSet(data));
        return toAdminScenario(scenario, adminId);
      });
    },

    async getScenario(scenarioId) {
      const scenario = await scenarios.findById(scenarioId);
      if (scenario === null) throw new NotFoundError(SCENARIO_NOT_FOUND_DETAIL);
      const lastActors = await auditEvents.findLastActorIds([scenario.id]);
      return toAdminScenario(scenario, lastActors.get(scenario.id));
    },

    updateScenario(adminId, scenarioId, input) {
      const data = toScenarioData(input);
      return transaction(async (tx) => {
        // The repository only finds scenarios that are not deleted: a deleted scenario cannot
        // be changed (and so cannot be brought back) through an update.
        const existing = await tx.scenarios.findById(scenarioId);
        if (existing === null) throw new NotFoundError(SCENARIO_NOT_FOUND_DETAIL);
        const scenario = await tx.scenarios.update(existing.id, data);
        await createAuditService(tx).record(
          adminId,
          'update',
          scenario.id,
          changedFields(existing, data),
        );
        return toAdminScenario(scenario, adminId);
      });
    },

    deleteScenario(adminId, scenarioId) {
      return transaction(async (tx) => {
        // Always a soft delete, whether a session uses the scenario or not: one rule, and the
        // foreign keys of session items and audit events never break. The guarded update in
        // the repository answers false for an unknown or already deleted scenario.
        const deleted = await tx.scenarios.softDelete(scenarioId, now());
        if (!deleted) throw new NotFoundError(SCENARIO_NOT_FOUND_DETAIL);
        await createAuditService(tx).record(adminId, 'delete', scenarioId, []);
      });
    },
  };
}
