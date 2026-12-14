import { Router, type RequestHandler } from 'express';
import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import { createApp } from '../app.js';
import { AUTH_REQUIRED_DETAIL } from '../errors/index.js';
import type { AuthService } from '../services/authService.js';
import { createMeRouter } from './me.js';

const authService: AuthService = {
  register: vi.fn<AuthService['register']>(),
  login: vi.fn<AuthService['login']>(),
  getProfile: vi.fn<AuthService['getProfile']>(),
};

// The mistake this file guards against: the router is mounted without `requireAuth`,
// so no middleware fills `req.user` and only the guard inside the handler is left.
const noAuthentication: RequestHandler = (_req, _res, next) => {
  next();
};
const router = Router();
router.use(createMeRouter(authService, noAuthentication));
const app = createApp({ router, logger: { error: vi.fn() }, validateResponses: true });

describe('a protected route that was mounted without requireAuth', () => {
  it.each(['/api/v1/me'])(
    'answers GET %s with the same 401 as requireAuth, challenge included',
    async (path) => {
      const response = await request(app).get(path);

      expect(response.status).toBe(401);
      expect(response.headers['content-type']).toMatch(/^application\/problem\+json/);
      expect(response.headers['www-authenticate']).toBe('Bearer');
      expect(response.body).toMatchObject({
        status: 401,
        title: 'Unauthorized',
        detail: AUTH_REQUIRED_DETAIL,
      });
      expect(authService.getProfile).not.toHaveBeenCalled();
    },
  );
});
