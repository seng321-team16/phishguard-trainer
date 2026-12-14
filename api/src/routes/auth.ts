import { PrismaClient } from '@prisma/client';
import { Router, type RequestHandler } from 'express';
import { createAuthController } from '../controllers/authController.js';
import { createLoginRateLimit } from '../middleware/loginRateLimit.js';
import { createUserRepository } from '../repositories/userRepository.js';
import { createAuthService, type AuthService } from '../services/authService.js';
import { asyncHandler } from '../utils/async-handler.js';

export interface AuthRouterOptions {
  /**
   * Limiter in front of the login controller. Default: the limit of
   * `LOGIN_RATE_LIMIT_PER_MINUTE` in a 60-second window (D-02). Every router
   * has its own counters.
   */
  loginRateLimit?: RequestHandler;
}

/** The auth routes on top of the given service. Tests pass a service with a fake repository. */
export function createAuthRouter(
  authService: AuthService,
  options: AuthRouterOptions = {},
): Router {
  const controller = createAuthController(authService);
  const loginRateLimit = options.loginRateLimit ?? createLoginRateLimit();
  const router = Router();

  router.post(
    '/auth/register',
    asyncHandler((req, res) => controller.register(req, res)),
  );
  router.post(
    '/auth/login',
    // Before the controller: a limited key never reaches the password check.
    loginRateLimit,
    asyncHandler((req, res) => controller.login(req, res)),
  );

  return router;
}

let defaultService: AuthService | undefined;

/**
 * The service on the real database. It is built on the first request, so
 * importing the routes (for example in tests of other endpoints) opens no
 * database connection.
 */
function getDefaultService(): AuthService {
  defaultService ??= createAuthService({ users: createUserRepository(new PrismaClient()) });
  return defaultService;
}

/** The service of the running API, shared by the routers that need it (`me.ts`). */
export const defaultAuthService: AuthService = {
  register: (input) => getDefaultService().register(input),
  login: (input) => getDefaultService().login(input),
  getProfile: (userId) => getDefaultService().getProfile(userId),
};

export const authRouter = createAuthRouter(defaultAuthService);
