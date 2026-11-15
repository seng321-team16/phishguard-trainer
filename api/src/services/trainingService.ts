import type { Schemas } from '@phishguard/contract';
import { ConflictError, NotFoundError } from '../errors/index.js';
import { toSessionDto, type SessionDto } from '../mappers/sessionMapper.js';
import { DuplicateAnswerError, type SessionRepository } from '../repositories/sessionRepository.js';
import { evaluateAnswer } from './answerEvaluator.js';
import { requireOwned } from './ownership.js';
import type { ScenarioSelector } from './scenarioSelector.js';

/** The optional request body of `POST /sessions`. */
export interface StartSessionInput {
  /** 1 to 20; the selector uses 10 when it is left out (FR-28, FR-29). */
  scenarioCount?: number;
  /** When given, every scenario of the session has this difficulty (D-19). */
  difficulty?: Schemas['Difficulty'];
}

/** The request body of `POST /sessions/{sessionId}/answers`. */
export type SubmitAnswerInput = Schemas['AnswerRequest'];

/** The feedback for one answer: the answer key of that one scenario (FR-34). */
export type AnswerFeedbackDto = Schemas['AnswerFeedback'];

export const SESSION_NOT_FOUND_DETAIL = 'Session not found';
export const SESSION_COMPLETED_DETAIL = 'This session has already been completed';
export const SCENARIO_NOT_IN_SESSION_DETAIL = 'This scenario is not part of the session';
export const ALREADY_ANSWERED_DETAIL = 'This scenario has already been answered';

export interface TrainingService {
  /**
   * Starts a session for the user: picks the scenarios, stores the session with its items and
   * returns it without the answer key. Throws 422 when the pool is too small; nothing is
   * stored then (D-14).
   */
  startSession(userId: string, input?: StartSessionInput): Promise<SessionDto>;
  /**
   * Stores the verdict of the user for one scenario of their own session and returns the
   * feedback. Checks, in this order (UML models 5.4): 404 no such session, 403 not the owner,
   * 409 session completed, 404 scenario not in the session, 409 already answered. Nothing is
   * stored when a check fails.
   */
  submitAnswer(
    userId: string,
    sessionId: string,
    input: SubmitAnswerInput,
  ): Promise<AnswerFeedbackDto>;
}

export interface TrainingServiceDependencies {
  selector: ScenarioSelector;
  sessions: Pick<SessionRepository, 'createSession' | 'findSessionWithItems' | 'saveAnswer'>;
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

    async submitAnswer(userId, sessionId, input) {
      // 404, then 403 (FR-37, FR-36). Nothing else is read before the owner is checked, so a
      // user who is not the owner never learns the state or the scenarios of the session.
      const session = requireOwned(
        await sessions.findSessionWithItems(sessionId),
        userId,
        SESSION_NOT_FOUND_DETAIL,
      );
      // 409: a completed session takes no more answers (FR-38).
      if (session.status === 'completed') {
        throw new ConflictError(SESSION_COMPLETED_DETAIL);
      }
      // 404: the scenario must be one of this session (FR-37). A scenario that exists in the
      // library but not in the session gets the same answer, so its answer key cannot be read
      // through a session it was never part of.
      const item = session.items.find((candidate) => candidate.scenarioId === input.scenarioId);
      if (item === undefined) {
        throw new NotFoundError(SCENARIO_NOT_IN_SESSION_DETAIL);
      }
      // 409: one answer per scenario per session; the first answer stays (FR-35).
      if (item.answer !== null) {
        throw new ConflictError(ALREADY_ANSWERED_DETAIL);
      }

      const flaggedIndicators = input.flaggedIndicators ?? [];
      // Correctness and points are calculated here, never taken from the request.
      const evaluation = evaluateAnswer(item.scenario, {
        verdict: input.verdict,
        flaggedIndicators,
      });

      try {
        await sessions.saveAnswer({
          sessionId: session.id,
          sessionItemId: item.id,
          verdict: input.verdict,
          flaggedIndicators,
          isCorrect: evaluation.isCorrect,
          pointsAwarded: evaluation.pointsAwarded,
        });
      } catch (error) {
        // Two requests for the same scenario at the same moment both pass the check above;
        // the unique constraint lets one in and the other gets the same 409.
        if (error instanceof DuplicateAnswerError) {
          throw new ConflictError(ALREADY_ANSWERED_DETAIL, { cause: error });
        }
        throw error;
      }

      // The answer key leaves the service only now, after the answer is stored.
      return {
        correct: evaluation.isCorrect,
        correctVerdict: evaluation.correctVerdict,
        correctIndicators: evaluation.correctIndicators,
        missedIndicators: evaluation.missedIndicators,
        explanation: item.scenario.explanation,
        pointsAwarded: evaluation.pointsAwarded,
      };
    },
  };
}
