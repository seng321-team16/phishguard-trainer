import express, { type Express } from 'express';
import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import { createApp } from '../app.js';
import { asyncHandler } from '../utils/async-handler.js';
import { createErrorHandler, notFoundHandler, type ErrorLogger } from './error-handler.js';
import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  HttpError,
  NotFoundError,
  TooManyRequestsError,
  UnauthorizedError,
  UnprocessableEntityError,
} from './http-error.js';

const PROBLEM_KEYS = ['type', 'title', 'status', 'detail', 'instance', 'errors'];

function spyLogger() {
  return { error: vi.fn<(fields: Record<string, unknown>, message: string) => void>() };
}

/** A small app whose only route throws the given value. */
function appThrowing(thrown: unknown, log: ErrorLogger = spyLogger()): Express {
  const app = express();
  app.use(express.json({ limit: '1kb' }));
  app.all('/api/v1/boom', () => {
    throw thrown;
  });
  app.use('/api/v1', notFoundHandler);
  app.use(createErrorHandler(log));
  return app;
}

/** The `Problem` schema of the contract: `title` and `status` required, known members typed. */
function expectProblem(body: Record<string, unknown>, status: number): void {
  expect(body.title).toEqual(expect.any(String));
  expect(body.status).toBe(status);
  expect(body.type).toBe('about:blank');
  expect(body.instance).toEqual(expect.any(String));
  if ('detail' in body) expect(body.detail).toEqual(expect.any(String));
  expect(Object.keys(body).filter((key) => !PROBLEM_KEYS.includes(key))).toEqual([]);
}

describe('error middleware – HttpError', () => {
  it.each([
    [new BadRequestError('Validation failed'), 400, 'Bad Request'],
    [new UnauthorizedError('Invalid credentials'), 401, 'Unauthorized'],
    [new ForbiddenError(), 403, 'Forbidden'],
    [new NotFoundError(), 404, 'Not Found'],
    [new ConflictError('Username or email is already in use'), 409, 'Conflict'],
    [new UnprocessableEntityError('Not enough scenarios'), 422, 'Unprocessable Content'],
    [new TooManyRequestsError(60), 429, 'Too Many Requests'],
  ])('renders %o as problem+json', async (error, status, title) => {
    const log = spyLogger();
    const response = await request(appThrowing(error, log)).get('/api/v1/boom?secret=1');

    expect(response.status).toBe(status);
    expect(response.headers['content-type']).toMatch(/^application\/problem\+json/);
    expectProblem(response.body, status);
    expect(response.body).toEqual({
      type: 'about:blank',
      title,
      status,
      detail: error.detail,
      instance: '/api/v1/boom',
    });
    expect(log.error).not.toHaveBeenCalled();
  });

  it('adds errors[] with field and message to a validation problem', async () => {
    const error = new BadRequestError('Validation failed', [
      { field: 'password', message: 'must be at least 12 characters' },
      { field: 'email', message: 'must be an email address' },
    ]);
    const response = await request(appThrowing(error)).post('/api/v1/boom').send({});

    expect(response.status).toBe(400);
    expectProblem(response.body, 400);
    expect(response.body.errors).toEqual([
      { field: 'password', message: 'must be at least 12 characters' },
      { field: 'email', message: 'must be an email address' },
    ]);
  });

  it('sends Retry-After in whole seconds with a 429', async () => {
    const response = await request(appThrowing(new TooManyRequestsError(60))).get('/api/v1/boom');

    expect(response.status).toBe(429);
    expect(response.headers['retry-after']).toBe('60');
  });

  it('never sends the cause of an HttpError', async () => {
    const cause = new Error('duplicate key value violates unique constraint "users_email_key"');
    const response = await request(
      appThrowing(new ConflictError('Username or email is already in use', { cause })),
    ).get('/api/v1/boom');

    expect(response.status).toBe(409);
    expect(response.text).not.toContain('users_email_key');
    expect(response.text).not.toContain('constraint');
  });

  it('handles errors from async handlers', async () => {
    const app = express();
    app.get(
      '/api/v1/async',
      asyncHandler(async () => {
        throw new ForbiddenError();
      }),
    );
    app.use(createErrorHandler(spyLogger()));

    const response = await request(app).get('/api/v1/async');

    expect(response.status).toBe(403);
    expectProblem(response.body, 403);
  });
});

describe('error middleware – unknown errors', () => {
  const secretMessage = 'SELECT * FROM users failed: connection refused at db:5432';

  it('answers 500 with a generic problem and no stack, message or SQL', async () => {
    const log = spyLogger();
    const error = new Error(secretMessage);
    const response = await request(appThrowing(error, log)).get('/api/v1/boom');

    expect(response.status).toBe(500);
    expect(response.headers['content-type']).toMatch(/^application\/problem\+json/);
    expectProblem(response.body, 500);
    expect(response.body).toEqual({
      type: 'about:blank',
      title: 'Internal Server Error',
      status: 500,
      detail: 'An unexpected error occurred',
      instance: '/api/v1/boom',
    });
    expect(response.body).not.toHaveProperty('stack');
    expect(response.text).not.toContain('SELECT');
    expect(response.text).not.toContain('connection refused');
    expect(response.text).not.toContain('error-handler.test');
    expect(response.text).not.toMatch(/\bat .+:\d+:\d+/);
  });

  it('logs the original error with its stack', async () => {
    const log = spyLogger();
    const error = new Error(secretMessage);
    await request(appThrowing(error, log)).get('/api/v1/boom?token=abc');

    expect(log.error).toHaveBeenCalledTimes(1);
    const [fields, message] = log.error.mock.calls[0] ?? [{}, ''];
    expect(fields.err).toBe(error);
    expect((fields.err as Error).stack).toContain('Error: SELECT');
    expect(fields).toMatchObject({ method: 'GET', path: '/api/v1/boom' });
    expect(message).toBe('Unhandled error');
  });

  it.each([['a string'], [null], [undefined], [{ status: 418, message: 'not exposed' }]])(
    'treats a thrown %o as an internal error',
    async (thrown) => {
      const log = spyLogger();
      const app = express();
      app.get('/api/v1/boom', (_req, _res, next) => {
        // `next(undefined)` would mean "no error", so wrap falsy values.
        next(thrown ?? new Error('wrapped'));
      });
      app.use(createErrorHandler(log));

      const response = await request(app).get('/api/v1/boom');

      expect(response.status).toBe(500);
      expectProblem(response.body, 500);
      expect(response.text).not.toContain('not exposed');
      expect(log.error).toHaveBeenCalledTimes(1);
    },
  );

  it('hides and logs an HttpError with a 5xx status', async () => {
    const log = spyLogger();
    const error = new HttpError(503, 'Service Unavailable', { detail: 'db pool exhausted' });
    const response = await request(appThrowing(error, log)).get('/api/v1/boom');

    expect(response.status).toBe(500);
    expect(response.text).not.toContain('db pool exhausted');
    expect(log.error).toHaveBeenCalledTimes(1);
  });

  it('passes the error on when the response has already started', () => {
    const log = spyLogger();
    const next = vi.fn();
    const error = new Error('late');
    const res = { headersSent: true };

    createErrorHandler(log)(error, {} as never, res as never, next);

    expect(next).toHaveBeenCalledWith(error);
    expect(log.error).not.toHaveBeenCalled();
  });
});

describe('error middleware – body parser errors', () => {
  it('answers malformed JSON with a 400 problem that does not echo the input', async () => {
    const log = spyLogger();
    const response = await request(appThrowing(new Error('unused'), log))
      .post('/api/v1/boom')
      .set('Content-Type', 'application/json')
      .send('{"username": <script>');

    expect(response.status).toBe(400);
    expect(response.headers['content-type']).toMatch(/^application\/problem\+json/);
    expectProblem(response.body, 400);
    expect(response.body.detail).toBe('The request body is not valid JSON');
    expect(response.text).not.toContain('<script>');
    expect(log.error).not.toHaveBeenCalled();
  });

  it('answers an oversized body with a 413 problem', async () => {
    const response = await request(appThrowing(new Error('unused')))
      .post('/api/v1/boom')
      .send({ text: 'x'.repeat(2048) });

    expect(response.status).toBe(413);
    expectProblem(response.body, 413);
    expect(response.body.title).toBe('Content Too Large');
  });

  it('maps other exposed 4xx middleware errors to a problem without their message', async () => {
    const error = Object.assign(new Error('unsupported charset "X-EVIL"'), {
      status: 415,
      expose: true,
      type: 'charset.unsupported',
    });
    const response = await request(appThrowing(error)).get('/api/v1/boom');

    expect(response.status).toBe(415);
    expectProblem(response.body, 415);
    expect(response.body.title).toBe('Unsupported Media Type');
    expect(response.text).not.toContain('X-EVIL');
  });
});

describe('createApp – error wiring', () => {
  it('answers an unknown route under /api/v1 with a 404 problem', async () => {
    const response = await request(createApp()).get('/api/v1/does-not-exist?x=1');

    expect(response.status).toBe(404);
    expect(response.headers['content-type']).toMatch(/^application\/problem\+json/);
    expect(response.body).toEqual({
      type: 'about:blank',
      title: 'Not Found',
      status: 404,
      detail: 'Resource not found',
      instance: '/api/v1/does-not-exist',
    });
  });

  it('answers an unknown method on a known path with a 404 problem', async () => {
    const response = await request(createApp()).delete('/api/v1/health');

    expect(response.status).toBe(404);
    expectProblem(response.body, 404);
  });

  it('answers malformed JSON with a 400 problem', async () => {
    const log = spyLogger();
    const response = await request(createApp({ logger: log }))
      .post('/api/v1/auth/register')
      .set('Content-Type', 'application/json')
      .send('{not json');

    expect(response.status).toBe(400);
    expectProblem(response.body, 400);
    expect(log.error).not.toHaveBeenCalled();
  });
});
