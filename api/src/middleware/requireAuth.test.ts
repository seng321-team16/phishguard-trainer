import type { NextFunction, Request, Response } from 'express';
import { describe, expect, it, vi, type Mock } from 'vitest';
import { UnauthorizedError } from '../errors/index.js';
import { createTokenService, type TokenService } from '../services/tokenService.js';
import { AUTH_REQUIRED_DETAIL, createRequireAuth } from './requireAuth.js';

const USER_ID = '3f2b8c1e-6d4a-4b7e-9c1f-2a5d8e7b6c4d';
const START = Date.parse('2026-11-15T10:00:00.000Z');

const clock = { now: START };
const tokens = createTokenService({
  secret: 'unit-test-secret-not-used-anywhere-else',
  now: () => clock.now,
});
const requireAuth = createRequireAuth(tokens);

/** Runs the middleware on a request with the given `Authorization` header. */
function run(authorization?: string, middleware = requireAuth) {
  const req = { headers: authorization === undefined ? {} : { authorization } } as Request;
  const next = vi.fn<(error?: unknown) => void>();
  middleware(req, {} as Response, next as NextFunction);
  return { req, next };
}

function expectUnauthorized(next: Mock<(error?: unknown) => void>): void {
  expect(next).toHaveBeenCalledOnce();
  const error: unknown = next.mock.calls[0]?.[0];
  expect(error).toBeInstanceOf(UnauthorizedError);
  expect(error).toMatchObject({
    status: 401,
    detail: AUTH_REQUIRED_DETAIL,
    headers: { 'WWW-Authenticate': 'Bearer' },
  });
}

describe('requireAuth', () => {
  it('attaches the user of a valid token and lets the request through', () => {
    clock.now = START;
    const { accessToken } = tokens.issue({ id: USER_ID, role: 'admin' });

    const { req, next } = run(`Bearer ${accessToken}`);

    expect(req.user).toEqual({ id: USER_ID, role: 'admin' });
    expect(next).toHaveBeenCalledExactlyOnceWith();
  });

  it('accepts the scheme name in any letter case', () => {
    clock.now = START;
    const { accessToken } = tokens.issue({ id: USER_ID, role: 'learner' });

    const { req, next } = run(`bearer ${accessToken}`);

    expect(req.user).toEqual({ id: USER_ID, role: 'learner' });
    expect(next).toHaveBeenCalledExactlyOnceWith();
  });

  it('answers 401 when there is no Authorization header', () => {
    const { req, next } = run();

    expectUnauthorized(next);
    expect(req.user).toBeUndefined();
  });

  it.each([
    ['an empty header', ''],
    ['another scheme', 'Basic YWRhOnBhc3N3b3Jk'],
    ['the scheme without a token', 'Bearer'],
    ['a token without the scheme', 'a.b.c'],
    ['two tokens', 'Bearer a.b.c d.e.f'],
    ['a malformed token', 'Bearer not-a-token'],
  ])('answers 401 for %s', (_name, header) => {
    const { req, next } = run(header);

    expectUnauthorized(next);
    expect(req.user).toBeUndefined();
  });

  it('answers 401 for an expired token', () => {
    clock.now = START;
    const { accessToken } = tokens.issue({ id: USER_ID, role: 'learner' });
    clock.now = START + 3600 * 1000;

    const { req, next } = run(`Bearer ${accessToken}`);

    expectUnauthorized(next);
    expect(req.user).toBeUndefined();
  });

  it('answers 401 for a token signed with another secret', () => {
    const foreign = createTokenService({ secret: 'some-other-secret-value', now: () => START });
    const { accessToken } = foreign.issue({ id: USER_ID, role: 'admin' });
    clock.now = START;

    const { next } = run(`Bearer ${accessToken}`);

    expectUnauthorized(next);
  });

  it('passes a server fault on unchanged instead of hiding it behind a 401', () => {
    const fault = new Error('JWT_SECRET is not set');
    const broken: TokenService = {
      issue: () => {
        throw fault;
      },
      verify: () => {
        throw fault;
      },
    };

    const { next } = run('Bearer a.b.c', createRequireAuth(broken));

    expect(next).toHaveBeenCalledExactlyOnceWith(fault);
  });
});
