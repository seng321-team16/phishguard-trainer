import type { Schemas } from '@phishguard/contract';
import { toSessionDto, type SessionDto } from '../mappers/sessionMapper.js';
import type { SessionRepository } from '../repositories/sessionRepository.js';
import type { ScenarioSelector } from './scenarioSelector.js';

/** The optional request body of `POST /sessions`. */
export interface StartSessionInput {
  /** 1 to 20; the selector uses 10 when it is left out (FR-28, FR-29). */
  scenarioCount?: number;
  /** When given, every scenario of the session has this difficulty (D-19). */
  difficulty?: Schemas['Difficulty'];
}

export interface TrainingService {
  /**
   * Starts a session for the user: picks the scenarios, stores the session with its items and
   * returns it without the answer key. Throws 422 when the pool is too small; nothing is
   * stored then (D-14).
   */
  startSession(userId: string, input?: StartSessionInput): Promise<SessionDto>;
}

export interface TrainingServiceDependencies {
  selector: ScenarioSelector;
  sessions: Pick<SessionRepository, 'createSession'>;
}

export function createTrainingService({
  selector,
  sessions,
}: TrainingServiceDependencies): TrainingService {
  return {
    async startSession(userId, input = {}) {
      // The selection throws before anything is written: no session without enough scenarios.
      const scenarioIds = await selector.select({
        count: input.scenarioCount,
        difficulty: input.difficulty,
      });
      // Session and items are one transaction in the repository.
      const session = await sessions.createSession(userId, scenarioIds);
      // The stored session holds full scenarios with the answer key; only the mapped DTO
      // leaves the service (FR-31).
      return toSessionDto(session);
    },
  };
}
