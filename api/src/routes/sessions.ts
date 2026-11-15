import { PrismaClient } from '@prisma/client';
import { Router, type RequestHandler } from 'express';
import { createSessionController } from '../controllers/sessionController.js';
import { requireAuth as defaultRequireAuth } from '../middleware/requireAuth.js';
import { createScenarioRepository } from '../repositories/scenarioRepository.js';
import { createSessionRepository } from '../repositories/sessionRepository.js';
import { createScenarioSelector } from '../services/scenarioSelector.js';
import { createTrainingService, type TrainingService } from '../services/trainingService.js';
import { asyncHandler } from '../utils/async-handler.js';

/**
 * The training-session routes behind the authentication middleware. Any logged-in user may
 * start a session (learner or admin). Tests pass a service with fake repositories and a
 * middleware built on a test token service.
 */
export function createSessionsRouter(
  trainingService: TrainingService,
  requireAuth: RequestHandler = defaultRequireAuth,
): Router {
  const controller = createSessionController(trainingService);
  const router = Router();

  router.post(
    '/sessions',
    requireAuth,
    asyncHandler((req, res) => controller.startSession(req, res)),
  );

  // Any logged-in user reaches the service; the service lets only the owner answer (FR-36).
  router.post(
    '/sessions/:sessionId/answers',
    requireAuth,
    asyncHandler((req, res) => controller.submitAnswer(req, res)),
  );

  // As above: the service lets only the owner complete the session (AC-11.5).
  router.post(
    '/sessions/:sessionId/complete',
    requireAuth,
    asyncHandler((req, res) => controller.completeSession(req, res)),
  );

  return router;
}

let defaultService: TrainingService | undefined;

/**
 * The service on the real database, with the random source of the running system. It is
 * built on the first request, so importing the routes opens no database connection.
 */
function getDefaultService(): TrainingService {
  if (defaultService === undefined) {
    const prisma = new PrismaClient();
    defaultService = createTrainingService({
      selector: createScenarioSelector(createScenarioRepository(prisma)),
      sessions: createSessionRepository(prisma),
    });
  }
  return defaultService;
}

/** The service of the running API. */
export const defaultTrainingService: TrainingService = {
  startSession: (userId, input) => getDefaultService().startSession(userId, input),
  submitAnswer: (userId, sessionId, input) =>
    getDefaultService().submitAnswer(userId, sessionId, input),
  completeSession: (userId, sessionId) => getDefaultService().completeSession(userId, sessionId),
};

export const sessionsRouter = createSessionsRouter(defaultTrainingService);
