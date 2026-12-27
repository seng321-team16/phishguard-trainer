import { Router, type RequestHandler } from 'express';
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp, type AppOptions } from '../../src/app.js';

/**
 * Contract validation, tested through the real middleware pipeline of
 * `createApp`. The controllers are stubs (the real ones arrive with later
 * tasks); each is a spy, so a test can prove that an invalid request never
 * reached it. Following D-12 the tests assert field names, never message texts.
 */

const USER = {
  id: '3f6c7a52-1b8e-4d0b-9a3e-2f9d7c1a5b10',
  username: 'ali',
  email: 'ali@example.com',
  role: 'learner',
  createdAt: '2026-12-01T10:00:00.000Z',
};

const VALID_REGISTRATION = {
  username: 'ali',
  email: 'ali@example.com',
  password: 'correct-horse-battery-staple',
};

const SESSION_ID = '9b2d6c1e-5f3a-4c7b-8e1d-0a4b6c8d2e3f';

const register = vi.fn<RequestHandler>((_req, res) => {
  res.status(201).json(USER);
});
const startSession = vi.fn<RequestHandler>((_req, res) => {
  res.status(201).json({ id: SESSION_ID, startedAt: USER.createdAt, scenarios: [] });
});
const completeSession = vi.fn<RequestHandler>((req, res) => {
  res.json({
    sessionId: req.params.sessionId,
    completedAt: USER.createdAt,
    totalScenarios: 10,
    correctCount: 7,
    score: 70,
  });
});
const listResults = vi.fn<RequestHandler>((_req, res) => {
  res.json({ items: [], total: 0 });
});
const health = vi.fn<RequestHandler>((_req, res) => {
  res.json({ status: 'ok' });
});

function stubRouter(): Router {
  const router = Router();
  router.get('/health', health);
  router.post('/auth/register', register);
  router.post('/sessions', startSession);
  router.post('/sessions/:sessionId/complete', completeSession);
  router.get('/me/results', listResults);
  return router;
}

function app(options: AppOptions = {}) {
  return createApp({ router: stubRouter(), ...options });
}

interface ProblemResponse {
  title: string;
  status: number;
  errors?: { field: string; message: string }[];
}

function fieldsOf(body: unknown): string[] {
  return ((body as ProblemResponse).errors ?? []).map((entry) => entry.field);
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe('request validation against api/openapi.yaml', () => {
  it('lets a valid request through to the controller', async () => {
    const response = await request(app()).post('/api/v1/auth/register').send(VALID_REGISTRATION);

    expect(response.status).toBe(201);
    expect(response.body).toEqual(USER);
    expect(register).toHaveBeenCalledTimes(1);
  });

  it('rejects a wrong type with 400 and names the field', async () => {
    const response = await request(app())
      .post('/api/v1/auth/register')
      .send({ ...VALID_REGISTRATION, username: 12345 });

    expect(response.status).toBe(400);
    expect(response.headers['content-type']).toMatch(/application\/problem\+json/);
    expect(response.body).toMatchObject({ title: 'Bad Request', status: 400 });
    expect(fieldsOf(response.body)).toEqual(['username']);
    expect(register).not.toHaveBeenCalled();
  });

  it('rejects a wrong type inside an optional body', async () => {
    const response = await request(app()).post('/api/v1/sessions').send({ scenarioCount: 'ten' });

    expect(response.status).toBe(400);
    expect(fieldsOf(response.body)).toEqual(['scenarioCount']);
    expect(startSession).not.toHaveBeenCalled();
  });

  it('rejects an unknown property with 400 and names it', async () => {
    const response = await request(app())
      .post('/api/v1/auth/register')
      .send({ ...VALID_REGISTRATION, role: 'admin' });

    expect(response.status).toBe(400);
    expect(fieldsOf(response.body)).toEqual(['role']);
    expect(register).not.toHaveBeenCalled();
  });

  it('rejects an over-length string with 400 and names the field', async () => {
    const response = await request(app())
      .post('/api/v1/auth/register')
      .send({ ...VALID_REGISTRATION, username: 'a'.repeat(33) });

    expect(response.status).toBe(400);
    expect(fieldsOf(response.body)).toEqual(['username']);
    expect(register).not.toHaveBeenCalled();
  });

  it('rejects a missing required field and names it', async () => {
    const response = await request(app())
      .post('/api/v1/auth/register')
      .send({ username: VALID_REGISTRATION.username, email: VALID_REGISTRATION.email });

    expect(response.status).toBe(400);
    expect(fieldsOf(response.body)).toEqual(['password']);
    expect(register).not.toHaveBeenCalled();
  });

  it('lists every invalid field once the request has several', async () => {
    const response = await request(app())
      .post('/api/v1/auth/register')
      .send({ username: 'al', email: 'not-an-email', password: 'short' });

    expect(response.status).toBe(400);
    expect(fieldsOf(response.body).sort()).toEqual(['email', 'password', 'username']);
    for (const entry of (response.body as ProblemResponse).errors ?? []) {
      expect(typeof entry.message).toBe('string');
      expect(entry.message.length).toBeGreaterThan(0);
    }
    expect(register).not.toHaveBeenCalled();
  });

  it('gives a field with two contract violations one entry (FR-04, AC-01.3)', async () => {
    // `a!` is too short and breaks the username pattern: two violations, one field.
    const response = await request(app())
      .post('/api/v1/auth/register')
      .send({ username: 'a!', email: 'no', password: 'short' });

    expect(response.status).toBe(400);
    expect(fieldsOf(response.body).sort()).toEqual(['email', 'password', 'username']);
    expect(register).not.toHaveBeenCalled();
  });

  it('never echoes a rejected password', async () => {
    const response = await request(app())
      .post('/api/v1/auth/register')
      .send({ ...VALID_REGISTRATION, password: 'tooshort-pw' });

    expect(response.status).toBe(400);
    expect(response.text).not.toContain('tooshort-pw');
  });

  it('rejects a query parameter outside its range', async () => {
    const response = await request(app()).get('/api/v1/me/results?limit=1000');

    expect(response.status).toBe(400);
    expect(fieldsOf(response.body)).toEqual(['limit']);
    expect(listResults).not.toHaveBeenCalled();
  });

  it('rejects an unknown query parameter', async () => {
    const response = await request(app()).get('/api/v1/me/results?sort=asc');

    expect(response.status).toBe(400);
    expect(listResults).not.toHaveBeenCalled();
  });

  it('rejects a path parameter that is not a UUID', async () => {
    const response = await request(app()).post('/api/v1/sessions/not-a-uuid/complete');

    expect(response.status).toBe(400);
    expect(fieldsOf(response.body)).toEqual(['sessionId']);
    expect(completeSession).not.toHaveBeenCalled();
  });

  it('accepts valid query and path parameters', async () => {
    const results = await request(app()).get('/api/v1/me/results?limit=5&offset=10');
    const completed = await request(app()).post(`/api/v1/sessions/${SESSION_ID}/complete`);

    expect(results.status).toBe(200);
    expect(completed.status).toBe(200);
    expect(listResults).toHaveBeenCalledTimes(1);
    expect(completeSession).toHaveBeenCalledTimes(1);
  });

  it('rejects a body that is not JSON', async () => {
    const response = await request(app())
      .post('/api/v1/auth/register')
      .set('Content-Type', 'text/plain')
      .send('username=ali');

    expect(response.status).toBe(415);
    expect(response.headers['content-type']).toMatch(/application\/problem\+json/);
    expect(register).not.toHaveBeenCalled();
  });

  it('rejects malformed JSON with 400', async () => {
    const response = await request(app())
      .post('/api/v1/auth/register')
      .set('Content-Type', 'application/json')
      .send('{"username": ');

    expect(response.status).toBe(400);
    expect(response.headers['content-type']).toMatch(/application\/problem\+json/);
    expect(register).not.toHaveBeenCalled();
  });

  it('rejects a body over 100 kB with 413', async () => {
    const response = await request(app())
      .post('/api/v1/auth/register')
      .send({ ...VALID_REGISTRATION, password: 'x'.repeat(101 * 1024) });

    expect(response.status).toBe(413);
    expect(response.headers['content-type']).toMatch(/application\/problem\+json/);
    expect(register).not.toHaveBeenCalled();
  });

  it('answers 404 problem+json for a path the contract does not know', async () => {
    const response = await request(app()).get('/api/v1/does-not-exist');

    expect(response.status).toBe(404);
    expect(response.headers['content-type']).toMatch(/application\/problem\+json/);
    expect(response.body).toMatchObject({ title: 'Not Found', status: 404 });
  });

  it('answers 404 problem+json for a path outside the API prefix', async () => {
    for (const path of ['/api/other', '/api/', '/']) {
      const response = await request(app()).get(path);

      expect(response.status, path).toBe(404);
      expect(response.headers['content-type'], path).toMatch(/application\/problem\+json/);
      expect(response.body, path).toMatchObject({ title: 'Not Found', status: 404 });
      expect(response.text, path).not.toContain('Cannot GET');
    }
  });

  it('answers 404 problem+json for a method the contract does not have', async () => {
    const response = await request(app()).delete('/api/v1/auth/register');

    expect(response.status).toBe(404);
    expect(response.headers['content-type']).toMatch(/application\/problem\+json/);
    expect(response.body).toMatchObject({ title: 'Not Found', status: 404 });
    expect(register).not.toHaveBeenCalled();
  });
});

describe('response validation', () => {
  const brokenRouter = (): Router => {
    const router = Router();
    router.get('/health', (_req, res) => {
      res.json({ status: 'broken', secret: 'internal-detail' });
    });
    return router;
  };

  it('turns a response that breaks the contract into a logged 500 outside production', async () => {
    const logger = { error: vi.fn() };
    const response = await request(
      createApp({ router: brokenRouter(), logger, validateResponses: true }),
    ).get('/api/v1/health');

    expect(response.status).toBe(500);
    expect(response.headers['content-type']).toMatch(/application\/problem\+json/);
    expect(response.body).toMatchObject({ title: 'Internal Server Error', status: 500 });
    expect(response.text).not.toContain('internal-detail');
    expect(response.text).not.toContain('stack');
    expect(logger.error).toHaveBeenCalledTimes(1);
  });

  it('does not check responses when it is switched off (production)', async () => {
    const response = await request(
      createApp({ router: brokenRouter(), validateResponses: false }),
    ).get('/api/v1/health');

    expect(response.status).toBe(200);
  });
});

describe('security middleware', () => {
  it('sets the helmet security headers', async () => {
    const response = await request(app()).get('/api/v1/health');

    expect(response.status).toBe(200);
    expect(response.headers['x-content-type-options']).toBe('nosniff');
    expect(response.headers['content-security-policy']).toBeDefined();
    expect(response.headers['x-powered-by']).toBeUndefined();
  });

  it('allows only the configured origin through CORS', async () => {
    const response = await request(app({ corsOrigin: 'https://web.example.test' }))
      .get('/api/v1/health')
      .set('Origin', 'https://evil.example.org');

    expect(response.headers['access-control-allow-origin']).toBeUndefined();

    const own = await request(app({ corsOrigin: 'https://web.example.test' }))
      .get('/api/v1/health')
      .set('Origin', 'https://web.example.test');

    expect(own.headers['access-control-allow-origin']).toBe('https://web.example.test');
  });

  it('answers a CORS preflight without reaching a controller', async () => {
    const response = await request(app({ corsOrigin: 'https://web.example.test' }))
      .options('/api/v1/auth/register')
      .set('Origin', 'https://web.example.test')
      .set('Access-Control-Request-Method', 'POST');

    expect(response.status).toBe(204);
    expect(response.headers['access-control-allow-methods']).toContain('POST');
    expect(register).not.toHaveBeenCalled();
  });
});
