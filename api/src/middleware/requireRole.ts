import type { RequestHandler } from 'express';
import { ForbiddenError, UnauthorizedError } from '../errors/index.js';
import type { AuthUser } from '../services/tokenService.js';
import { AUTH_REQUIRED_DETAIL } from './requireAuth.js';

export type Role = AuthUser['role'];

/** One text for every refused role: it does not say which role would be accepted. */
export const FORBIDDEN_DETAIL = 'You are not allowed to do this';

/**
 * Builds the authorisation middleware: the request goes on only when the role
 * of `req.user` is one of `allowed`; any other role ends with a 403 problem
 * before a controller runs (FR-11, AC-03.1).
 *
 * The role is read only from `req.user`, which `requireAuth` fills from the
 * verified token. Nothing else in the request (header, query, body) is looked
 * at, so a client cannot claim a role (FR-12, AC-03.2).
 *
 * Mount it after `requireAuth`. Without a user it answers 401, never "allowed":
 * a route that forgets `requireAuth` fails closed.
 */
export function requireRole(...allowed: [Role, ...Role[]]): RequestHandler {
  const roles: ReadonlySet<Role> = new Set(allowed);

  return (req, _res, next) => {
    const user = req.user;
    if (user === undefined) {
      next(
        new UnauthorizedError(AUTH_REQUIRED_DETAIL, { headers: { 'WWW-Authenticate': 'Bearer' } }),
      );
      return;
    }
    if (!roles.has(user.role)) {
      next(new ForbiddenError(FORBIDDEN_DETAIL));
      return;
    }
    next();
  };
}
