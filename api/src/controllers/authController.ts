import type { Schemas } from '@phishguard/contract';
import type { Request, Response } from 'express';
import type { AuthService } from '../services/authService.js';

export interface AuthController {
  register(req: Request, res: Response<Schemas['User']>): Promise<void>;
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
  };
}
