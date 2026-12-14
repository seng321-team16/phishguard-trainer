import type { Schemas } from '@phishguard/contract';
import type { Request, Response } from 'express';
import { UnauthorizedError } from '../errors/index.js';
import type {
  StartSessionInput,
  SubmitAnswerInput,
  TrainingService,
} from '../services/trainingService.js';

export interface SessionController {
  startSession(req: Request, res: Response<Schemas['Session']>): Promise<void>;
  submitAnswer(req: Request, res: Response<Schemas['AnswerFeedback']>): Promise<void>;
  completeSession(req: Request, res: Response<Schemas['SessionResult']>): Promise<void>;
}

export function createSessionController(trainingService: TrainingService): SessionController {
  return {
    /** POST /sessions – start a training session (operationId `startSession`). */
    async startSession(req, res) {
      // `requireAuth` runs before this controller; without it there is no user.
      if (!req.user) throw new UnauthorizedError();
      // The body is optional. When present, the contract validator has already checked it
      // (whole number 1 to 20, known difficulty, no unknown properties).
      const { scenarioCount, difficulty } = (req.body ?? {}) as StartSessionInput;
      // The owner comes from the verified token only, never from the request.
      const session = await trainingService.startSession(req.user.id, {
        scenarioCount,
        difficulty,
      });
      res.status(201).json(session);
    },

    /** POST /sessions/{sessionId}/answers – submit one verdict (operationId `submitAnswer`). */
    async submitAnswer(req, res) {
      if (!req.user) throw new UnauthorizedError();
      // The contract validator has already checked the path (UUID) and the body (UUID, known
      // verdict, known and unique indicator codes, no unknown properties).
      const { scenarioId, verdict, flaggedIndicators } = req.body as SubmitAnswerInput;
      // The caller comes from the verified token; the service checks that the session is theirs.
      const feedback = await trainingService.submitAnswer(
        req.user.id,
        String(req.params.sessionId),
        {
          scenarioId,
          verdict,
          flaggedIndicators,
        },
      );
      res.status(200).json(feedback);
    },

    /** POST /sessions/{sessionId}/complete – finish and score (operationId `completeSession`). */
    async completeSession(req, res) {
      if (!req.user) throw new UnauthorizedError();
      // No request body: the result is calculated from the stored answers only. The contract
      // validator has already checked that the path parameter is a UUID.
      const result = await trainingService.completeSession(
        req.user.id,
        String(req.params.sessionId),
      );
      res.status(200).json(result);
    },
  };
}
