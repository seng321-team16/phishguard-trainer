import type { Schemas } from '@phishguard/contract';
import type { Request, Response } from 'express';
import { UnauthorizedError } from '../errors/index.js';
import type { StartSessionInput, TrainingService } from '../services/trainingService.js';

export interface SessionController {
  startSession(req: Request, res: Response<Schemas['Session']>): Promise<void>;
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
  };
}
