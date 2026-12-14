import type { Schemas } from '@phishguard/contract';
import type { Request, Response } from 'express';
import { UnauthorizedError } from '../errors/index.js';
import type { AuthService } from '../services/authService.js';

export interface AuthController {
  register(req: Request, res: Response<Schemas['User']>): Promise<void>;
  login(req: Request, res: Response<Schemas['TokenResponse']>): Promise<void>;
  getCurrentUser(req: Request, res: Response<Schemas['User']>): Promise<void>;
}

export function createAuthController(authService: AuthService): AuthController {
  return {
    /** POST /auth/register – create a learner account (operationId `registerUser`). */
    async register(req, res) {
      // The contract validator has already checked the body (types, lengths,
      // no unknown properties), so it has exactly the RegisterRequest shape.
      const { username, email, password } = req.body as Schemas['RegisterRequest'];
      const user = await authService.register({ username, email, password });
      res.status(201).json(user);
    },

    /** POST /auth/login – exchange credentials for an access token (operationId `login`). */
    async login(req, res) {
      const { username, password } = req.body as Schemas['LoginRequest'];
      const token = await authService.login({ username, password });
      // A token must not end up in a browser or proxy cache.
      res.set('Cache-Control', 'no-store').status(200).json(token);
    },

    /** GET /me – profile of the token's user (operationId `getCurrentUser`). */
    async getCurrentUser(req, res) {
      // `requireAuth` runs before this controller; without it there is no user.
      if (!req.user) throw new UnauthorizedError();
      // The id comes from the verified token only, never from the request.
      res.status(200).json(await authService.getProfile(req.user.id));
    },
  };
}
