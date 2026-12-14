import type { Schemas } from '@phishguard/contract';
import type { SessionWithItems } from '../repositories/sessionRepository.js';
import { toScenarioPublic } from './scenarioMapper.js';

export type SessionDto = Schemas['Session'];

/**
 * The `Session` schema of the contract for a stored session: id, start time and the scenarios
 * in the order of their positions, each as `ScenarioPublic`.
 *
 * Built from an explicit list of fields: the owner, the internal state, the result columns,
 * the items and their answers are not part of the response.
 */
export function toSessionDto(session: SessionWithItems): SessionDto {
  // Sorted here too, so the order does not depend on how the caller loaded the items.
  const items = [...session.items].sort((a, b) => a.position - b.position);
  return {
    id: session.id,
    startedAt: session.startedAt.toISOString(),
    scenarios: items.map((item) => toScenarioPublic(item.scenario)),
  };
}
