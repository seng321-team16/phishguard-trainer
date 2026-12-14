import { Router, type RequestHandler } from 'express';
import { createAuthController } from '../controllers/authController.js';
import { requireAuth as defaultRequireAuth } from '../middleware/requireAuth.js';
import type { AuthService } from '../services/authService.js';
import { asyncHandler } from '../utils/async-handler.js';
import { defaultAuthService } from './auth.js';

/**
 * `GET /me` behind the authentication middleware. Tests pass a service with a
 * fake repository and a middleware built on a test token service.
 */
export function createMeRouter(
  authService: AuthService,
  requireAuth: RequestHandler = defaultRequireAuth,
): Router {
  const controller = createAuthController(authService);
  const router = Router();

  router.get(
    '/me',
    requireAuth,
    asyncHandler((req, res) => controller.getCurrentUser(req, res)),
  );

  return router;
}

export const meRouter = createMeRouter(defaultAuthService);
