import { PrismaClient } from '@prisma/client';
import { Router, type RequestHandler } from 'express';
import { createAuthController } from '../controllers/authController.js';
import { UnauthorizedError } from '../errors/index.js';
import { requireAuth as defaultRequireAuth } from '../middleware/requireAuth.js';
import { createSessionRepository } from '../repositories/sessionRepository.js';
import type { AuthService } from '../services/authService.js';
import {
  createResultsService,
  DEFAULT_LIMIT,
  type ResultsService,
} from '../services/resultsService.js';
import { asyncHandler } from '../utils/async-handler.js';
import { defaultAuthService } from './auth.js';

let defaultService: ResultsService | undefined;

/**
 * The results service on the real database. It is built on the first request, so importing
 * the routes opens no database connection.
 */
function getDefaultResultsService(): ResultsService {
  defaultService ??= createResultsService({
    sessions: createSessionRepository(new PrismaClient()),
  });
  return defaultService;
}

/** The results service of the running API. */
export const defaultResultsService: ResultsService = {
  listMyResults: (userId, page) => getDefaultResultsService().listMyResults(userId, page),
};

/**
 * A paging value of the query string. The contract validator has already checked it (whole
 * number inside the range); it is a number after coercion or still the text of the query.
 */
function pagingValue(value: unknown, fallback: number): number {
  const parsed = typeof value === 'number' ? value : Number.parseInt(String(value), 10);
  return Number.isSafeInteger(parsed) ? parsed : fallback;
}

/**
 * `GET /me` and `GET /me/results` behind the authentication middleware. Tests pass services
 * with fake repositories and a middleware built on a test token service.
 */
export function createMeRouter(
  authService: AuthService,
  requireAuth: RequestHandler = defaultRequireAuth,
  resultsService: ResultsService = defaultResultsService,
): Router {
  const controller = createAuthController(authService);
  const router = Router();

  router.get(
    '/me',
    requireAuth,
    asyncHandler((req, res) => controller.getCurrentUser(req, res)),
  );

  // Score history (operationId `listMyResults`). There is no user id in the request: the
  // owner is the user of the verified token, so only own sessions can be listed (AC-13.2).
  router.get(
    '/me/results',
    requireAuth,
    asyncHandler(async (req, res) => {
      if (!req.user) throw new UnauthorizedError();
      const page = await resultsService.listMyResults(req.user.id, {
        limit: pagingValue(req.query.limit, DEFAULT_LIMIT),
        offset: pagingValue(req.query.offset, 0),
      });
      res.status(200).json(page);
    }),
  );

  return router;
}

export const meRouter = createMeRouter(defaultAuthService);
