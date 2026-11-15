import type { Schemas } from '@phishguard/contract';
import type { Scenario } from '@prisma/client';
import { NotFoundError } from '../errors/index.js';
import { toScenarioPublic } from '../mappers/scenarioMapper.js';
import type { Page, ScenarioData, ScenarioRepository } from '../repositories/scenarioRepository.js';

/** The editable fields of a scenario – the request body of create and update. */
export type ScenarioInputDto = Schemas['ScenarioInput'];

/** A scenario as an admin sees it: with the answer key, its id, creation time and creator. */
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
 * creation data. Built from an explicit list of fields, so internal columns (`updatedAt`,
 * `deletedAt`) and any column added later never reach a response by accident.
 *
 * Only for admin responses: the result contains the answer key (FR-31).
 */
export function toAdminScenario(scenario: Scenario): AdminScenarioDto {
  return {
    ...toScenarioPublic(scenario),
    isPhishing: scenario.isPhishing,
    indicators: [...scenario.indicators],
    difficulty: scenario.difficulty,
    explanation: scenario.explanation,
    createdAt: scenario.createdAt.toISOString(),
    createdBy: scenario.createdById,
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
  /** Stores a new scenario; the creator is the admin of the verified token (FR-52). */
  createScenario(adminId: string, input: ScenarioInputDto): Promise<AdminScenarioDto>;
  /** One scenario with its answer key. 404 when it does not exist or is deleted. */
  getScenario(scenarioId: string): Promise<AdminScenarioDto>;
  /**
   * Replaces every editable field (PUT): an optional field that is left out becomes empty.
   * `id`, `createdAt` and `createdBy` never change. 404 when the scenario does not exist or
   * is deleted (FR-54).
   */
  updateScenario(scenarioId: string, input: ScenarioInputDto): Promise<AdminScenarioDto>;
  /**
   * Soft delete: the row stays and gets `deletedAt`. From then on the scenario is not in the
   * selection pool of new sessions and not visible to the admin operations, but sessions that
   * already contain it, their answers and results stay valid (FR-55, DR-7). 404 when the
   * scenario does not exist or is already deleted.
   */
  deleteScenario(scenarioId: string): Promise<void>;
}

export interface ScenarioServiceDependencies {
  scenarios: Pick<ScenarioRepository, 'list' | 'findById' | 'create' | 'update' | 'softDelete'>;
  /** The clock for `deletedAt`; tests pass a fixed time. */
  now?: () => Date;
}

export function createScenarioService({
  scenarios,
  now = () => new Date(),
}: ScenarioServiceDependencies): ScenarioService {
  return {
    async listScenarios({ limit = DEFAULT_LIMIT, offset = 0 } = {}) {
      const { items, total } = await scenarios.list({ limit, offset });
      return { items: items.map(toAdminScenario), total };
    },

    async createScenario(adminId, input) {
      return toAdminScenario(await scenarios.create(toScenarioData(input), adminId));
    },

    async getScenario(scenarioId) {
      const scenario = await scenarios.findById(scenarioId);
      if (scenario === null) throw new NotFoundError(SCENARIO_NOT_FOUND_DETAIL);
      return toAdminScenario(scenario);
    },

    async updateScenario(scenarioId, input) {
      // The repository only finds scenarios that are not deleted: a deleted scenario cannot
      // be changed (and so cannot be brought back) through an update.
      const existing = await scenarios.findById(scenarioId);
      if (existing === null) throw new NotFoundError(SCENARIO_NOT_FOUND_DETAIL);
      return toAdminScenario(await scenarios.update(existing.id, toScenarioData(input)));
    },

    async deleteScenario(scenarioId) {
      // Always a soft delete, whether a session uses the scenario or not: one rule, and the
      // foreign keys of session items and audit events never break. The guarded update in the
      // repository answers false for an unknown or already deleted scenario.
      const deleted = await scenarios.softDelete(scenarioId, now());
      if (!deleted) throw new NotFoundError(SCENARIO_NOT_FOUND_DETAIL);
    },
  };
}
