import type { User } from '@prisma/client';
import { Router } from 'express';
import request from 'supertest';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../app.js';
import { createRequireAuth } from '../middleware/requireAuth.js';
import type { UserRepository } from '../repositories/userRepository.js';
import { createAuthService, hashPassword } from '../services/authService.js';
import { createTokenService } from '../services/tokenService.js';
import { createAuthRouter } from './auth.js';
import { v1Router } from './index.js';
import { createMeRouter } from './me.js';

const PASSWORD = 'correct-horse-battery-staple';
const CREATED_AT = new Date('2026-11-15T10:00:00.000Z');
const START = CREATED_AT.getTime();

const ada: User = {
  id: '3f2b8c1e-6d4a-4b7e-9c1f-2a5d8e7b6c4d',
  username: 'ada',
  email: 'ada@example.org',
  passwordHash: '',
  role: 'learner',
  createdAt: CREATED_AT,
  updatedAt: CREATED_AT,
};

// The repository is mocked: no database is involved in these tests.
const findById = vi.fn<UserRepository['findById']>();
const findByUsername = vi.fn<UserRepository['findByUsername']>();
const users: UserRepository = {
  findById,
  findByUsername,
  findByEmail: vi.fn<UserRepository['findByEmail']>(),
  create: vi.fn<UserRepository['create']>(),
};

const clock = { now: START };
const tokens = createTokenService({
  secret: 'unit-test-secret-not-used-anywhere-else',
  now: () => clock.now,
});
// The real Argon2 verify runs, wrapped only to observe its calls.
const verifyPassword = vi.fn((hash: string, password: string) =>
  import('argon2').then((argon2) => argon2.verify(hash, password)),
);
const authService = createAuthService({ users, tokens, verifyPassword });

// The real routes behind the real contract validator (requests and responses).
const router = Router();
router.use(createAuthRouter(authService));
router.use(createMeRouter(authService, createRequireAuth(tokens)));
const app = createApp({ router, logger: { error: vi.fn() }, validateResponses: true });

beforeAll(async () => {
  ada.passwordHash = await hashPassword(PASSWORD);
});

beforeEach(() => {
  clock.now = START;
  verifyPassword.mockClear();
  findByUsername
    .mockReset()
    .mockImplementation((username) => Promise.resolve(username === 'ada' ? ada : null));
  findById.mockReset().mockImplementation((id) => Promise.resolve(id === ada.id ? ada : null));
});

function login(username: string, password: string) {
  return request(app).post('/api/v1/auth/login').send({ username, password });
}

describe('POST /api/v1/auth/login', () => {
  it('answers 200 with a Bearer token that is valid for 3600 seconds', async () => {
    const response = await login('ada', PASSWORD);

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      accessToken: expect.any(String) as string,
      tokenType: 'Bearer',
      expiresIn: 3600,
    });
    expect(response.headers['cache-control']).toBe('no-store');
    expect(tokens.verify((response.body as { accessToken: string }).accessToken)).toEqual({
      id: ada.id,
      role: 'learner',
    });
  });

  it('gives an unknown user and a wrong password the same 401 answer', async () => {
    const unknownUser = await login('nobody', PASSWORD);
    const wrongPassword = await login('ada', 'not-the-right-password');

    expect(unknownUser.status).toBe(401);
    expect(wrongPassword.status).toBe(401);
    expect(unknownUser.headers['content-type']).toMatch(/application\/problem\+json/);
    expect(unknownUser.body).toEqual({
      type: 'about:blank',
      title: 'Unauthorized',
      status: 401,
      detail: 'Invalid credentials',
      instance: '/api/v1/auth/login',
    });
    expect(wrongPassword.body).toEqual(unknownUser.body);
  });

  it('runs a password verify for an unknown user too, against an Argon2id hash', async () => {
    await login('nobody', PASSWORD);

    expect(verifyPassword).toHaveBeenCalledOnce();
    expect(verifyPassword.mock.calls[0]?.[0]).toMatch(/^\$argon2id\$v=19\$m=19456,t=2,p=1\$/);
  });

  it('answers 400 for a body without a password and never reaches the service', async () => {
    const response = await request(app).post('/api/v1/auth/login').send({ username: 'ada' });

    expect(response.status).toBe(400);
    expect(findByUsername).not.toHaveBeenCalled();
  });
});

describe('GET /api/v1/me', () => {
  async function tokenFor(username: string): Promise<string> {
    const response = await login(username, PASSWORD);
    return (response.body as { accessToken: string }).accessToken;
  }

  it('answers 200 with the profile of the token user, without the hash', async () => {
    const token = await tokenFor('ada');

    const response = await request(app).get('/api/v1/me').set('Authorization', `Bearer ${token}`);

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      id: ada.id,
      username: 'ada',
      email: 'ada@example.org',
      role: 'learner',
      createdAt: '2026-11-15T10:00:00.000Z',
    });
    expect(findById).toHaveBeenCalledExactlyOnceWith(ada.id);
  });

  it('answers 401 problem+json without a token', async () => {
    const response = await request(app).get('/api/v1/me');

    expect(response.status).toBe(401);
    expect(response.headers['content-type']).toMatch(/application\/problem\+json/);
    expect(response.headers['www-authenticate']).toBe('Bearer');
    expect(response.body).toEqual({
      type: 'about:blank',
      title: 'Unauthorized',
      status: 401,
      detail: 'Authentication is required',
      instance: '/api/v1/me',
    });
    expect(findById).not.toHaveBeenCalled();
  });

  it('answers 401 for a malformed token', async () => {
    const response = await request(app).get('/api/v1/me').set('Authorization', 'Bearer a.b.c');

    expect(response.status).toBe(401);
    expect(findById).not.toHaveBeenCalled();
  });

  it('answers 401 for an expired token', async () => {
    const token = await tokenFor('ada');
    clock.now = START + 3600 * 1000;

    const response = await request(app).get('/api/v1/me').set('Authorization', `Bearer ${token}`);

    expect(response.status).toBe(401);
    expect(findById).not.toHaveBeenCalled();
  });

  it('answers 401 when the account of a valid token no longer exists', async () => {
    const token = await tokenFor('ada');
    findById.mockResolvedValue(null);

    const response = await request(app).get('/api/v1/me').set('Authorization', `Bearer ${token}`);

    expect(response.status).toBe(401);
  });
});

describe('default router', () => {
  it('protects GET /me: 401 without a token, before any database access', async () => {
    const response = await request(createApp({ router: v1Router })).get('/api/v1/me');

    expect(response.status).toBe(401);
    expect(response.headers['content-type']).toMatch(/application\/problem\+json/);
  });
});
