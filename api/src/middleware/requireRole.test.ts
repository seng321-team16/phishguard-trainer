import type { NextFunction, Request, Response } from 'express';
import { describe, expect, it, vi } from 'vitest';
import { ForbiddenError, UnauthorizedError } from '../errors/index.js';
import type { AuthUser } from '../services/tokenService.js';
import { FORBIDDEN_DETAIL, requireRole } from './requireRole.js';

const USER_ID = '3f2b8c1e-6d4a-4b7e-9c1f-2a5d8e7b6c4d';

/** Runs the middleware on a request that `requireAuth` has (or has not) put a user on. */
function run(middleware: ReturnType<typeof requireRole>, user?: AuthUser, extra: object = {}) {
  const req = { headers: {}, query: {}, body: {}, ...extra, user } as Request;
  const next = vi.fn<(error?: unknown) => void>();
  middleware(req, {} as Response, next as NextFunction);
  return next;
}

describe('requireRole', () => {
  it('lets a user with the required role through', () => {
    const next = run(requireRole('admin'), { id: USER_ID, role: 'admin' });

    expect(next).toHaveBeenCalledExactlyOnceWith();
  });

  it('answers 403 for a user with another role', () => {
    const next = run(requireRole('admin'), { id: USER_ID, role: 'learner' });

    expect(next).toHaveBeenCalledOnce();
    const error: unknown = next.mock.calls[0]?.[0];
    expect(error).toBeInstanceOf(ForbiddenError);
    expect(error).toMatchObject({ status: 403, title: 'Forbidden', detail: FORBIDDEN_DETAIL });
  });

  it('accepts every role it was given and refuses the others', () => {
    const either = requireRole('learner', 'admin');
    const learnerOnly = requireRole('learner');

    expect(run(either, { id: USER_ID, role: 'learner' })).toHaveBeenCalledExactlyOnceWith();
    expect(run(either, { id: USER_ID, role: 'admin' })).toHaveBeenCalledExactlyOnceWith();
    expect(run(learnerOnly, { id: USER_ID, role: 'admin' }).mock.calls[0]?.[0]).toBeInstanceOf(
      ForbiddenError,
    );
  });

  it('takes the role only from req.user, not from a header, the query or the body', () => {
    const next = run(
      requireRole('admin'),
      { id: USER_ID, role: 'learner' },
      {
        headers: { 'x-role': 'admin', role: 'admin' },
        query: { role: 'admin' },
        body: { role: 'admin' },
      },
    );

    expect(next.mock.calls[0]?.[0]).toBeInstanceOf(ForbiddenError);
  });

  it('refuses a role value that is not in the allowed set, whatever it is', () => {
    const forged = { id: USER_ID, role: 'ADMIN' } as unknown as AuthUser;

    expect(run(requireRole('admin'), forged).mock.calls[0]?.[0]).toBeInstanceOf(ForbiddenError);
  });

  it('fails closed with 401 when no user was authenticated', () => {
    const next = run(requireRole('admin'));

    expect(next).toHaveBeenCalledOnce();
    const error: unknown = next.mock.calls[0]?.[0];
    expect(error).toBeInstanceOf(UnauthorizedError);
    expect(error).toMatchObject({ status: 401, headers: { 'WWW-Authenticate': 'Bearer' } });
  });
});
