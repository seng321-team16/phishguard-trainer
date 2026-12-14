import { Router } from 'express';
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../app.js';
import { createRequireAuth } from '../middleware/requireAuth.js';
import { createTokenService } from '../services/tokenService.js';
import { createAdminRouter } from './admin.js';
import { v1Router } from './index.js';

const LEARNER_ID = '3f2b8c1e-6d4a-4b7e-9c1f-2a5d8e7b6c4d';
const ADMIN_ID = 'd2b7f4c1-9a3e-4c5d-a1f8-6b0e2c7d4a19';
const SCENARIO_ID = '3f6c7a52-1b8e-4d0b-9a3e-2f9d7c1a5b10';

const tokens = createTokenService({ secret: 'unit-test-secret-not-used-anywhere-else' });
const learnerToken = tokens.issue({ id: LEARNER_ID, role: 'learner' }).accessToken;
const adminToken = tokens.issue({ id: ADMIN_ID, role: 'admin' }).accessToken;

// Stands for the admin controllers of later tasks: it records every request
// that gets past the guard.
const reached = vi.fn<(method: string, path: string) => void>();
const router = Router();
router.use(createAdminRouter(createRequireAuth(tokens)));
router.use('/admin', (req, res) => {
  reached(req.method, req.path);
  res.status(204).end();
});
// The real contract validator runs in front, as in the running API.
const app = createApp({ router, logger: { error: vi.fn() }, validateResponses: false });

const scenarioInput = {
  subject: 'Your parcel is waiting',
  senderName: 'Parcel Service',
  senderAddress: 'delivery@parcel-service.test',
  body: 'Please confirm your address to receive your parcel.',
  isPhishing: true,
  indicators: ['urgent_language'],
  difficulty: 'easy',
  explanation: 'The sender asks for personal data and creates time pressure.',
};

interface Operation {
  name: string;
  method: 'get' | 'post' | 'put' | 'delete';
  path: string;
  body?: object;
}

const SCENARIO_PATH = `/admin/scenarios/${SCENARIO_ID}`;

/** Every operation the contract has under `/admin`. */
const ADMIN_OPERATIONS: Operation[] = [
  { name: 'adminListScenarios', method: 'get', path: '/admin/scenarios' },
  { name: 'adminCreateScenario', method: 'post', path: '/admin/scenarios', body: scenarioInput },
  { name: 'adminGetScenario', method: 'get', path: SCENARIO_PATH },
  { name: 'adminUpdateScenario', method: 'put', path: SCENARIO_PATH, body: scenarioInput },
  { name: 'adminDeleteScenario', method: 'delete', path: SCENARIO_PATH },
  { name: 'adminGetStats', method: 'get', path: '/admin/stats' },
];
const STATS: Operation = { name: 'adminGetStats', method: 'get', path: '/admin/stats' };

function call({ method, path, body }: Operation, token?: string, target = app) {
  const pending = request(target)[method](`/api/v1${path}`);
  if (token !== undefined) void pending.set('Authorization', `Bearer ${token}`);
  return body === undefined ? pending : pending.send(body);
}

beforeEach(() => {
  reached.mockClear();
});

describe('admin routes: role check on the router', () => {
  it.each(ADMIN_OPERATIONS)('$name answers 403 for a learner token', async (operation) => {
    const response = await call(operation, learnerToken);

    expect(response.status).toBe(403);
    expect(response.headers['content-type']).toMatch(/application\/problem\+json/);
    expect(response.body).toEqual({
      type: 'about:blank',
      title: 'Forbidden',
      status: 403,
      detail: 'You are not allowed to do this',
      instance: `/api/v1${operation.path}`,
    });
    expect(reached).not.toHaveBeenCalled();
  });

  it.each(ADMIN_OPERATIONS)('$name answers 401 without a token', async (operation) => {
    const response = await call(operation);

    expect(response.status).toBe(401);
    expect(response.headers['www-authenticate']).toBe('Bearer');
    expect(reached).not.toHaveBeenCalled();
  });

  it.each(ADMIN_OPERATIONS)('$name lets an admin token through', async (operation) => {
    const response = await call(operation, adminToken);

    expect(response.status).toBe(204);
    expect(reached).toHaveBeenCalledExactlyOnceWith(
      operation.method.toUpperCase(),
      operation.path.replace('/admin', ''),
    );
  });

  it('ignores role information outside the token (AC-03.2)', async () => {
    const response = await request(app)
      .get('/api/v1/admin/stats')
      .set('Authorization', `Bearer ${learnerToken}`)
      .set('X-Role', 'admin')
      .set('Role', 'admin');

    expect(response.status).toBe(403);
    expect(reached).not.toHaveBeenCalled();
  });

  it('refuses an admin token signed with another secret', async () => {
    const foreign = createTokenService({ secret: 'some-other-secret-value' });
    const forged = foreign.issue({ id: ADMIN_ID, role: 'admin' }).accessToken;

    const response = await call(STATS, forged);

    expect(response.status).toBe(401);
    expect(reached).not.toHaveBeenCalled();
  });
});

describe('default router', () => {
  it.each(ADMIN_OPERATIONS)('guards $name: 401 without a token', async (operation) => {
    const response = await call(operation, undefined, createApp({ router: v1Router }));

    expect(response.status).toBe(401);
    expect(response.headers['content-type']).toMatch(/application\/problem\+json/);
  });
});
