import type { RequestHandler } from 'express';
import { UnauthorizedError } from '../errors/index.js';
import {
  tokenService as defaultTokenService,
  InvalidTokenError,
  type AuthUser,
  type TokenService,
} from '../services/tokenService.js';

declare module 'express-serve-static-core' {
  interface Request {
    /** Set by `requireAuth` from the verified token; absent on public routes. */
    user?: AuthUser;
  }
}

/** One text for a missing, malformed, forged and expired token: it does not say which. */
export const AUTH_REQUIRED_DETAIL = 'Authentication is required';

/** `Authorization: Bearer <token>` – exactly one token, scheme in any letter case. */
const BEARER = /^Bearer ([^\s]+)$/i;

function unauthorized(cause?: unknown): UnauthorizedError {
  return new UnauthorizedError(AUTH_REQUIRED_DETAIL, {
    headers: { 'WWW-Authenticate': 'Bearer' },
    cause,
  });
}

/**
 * Builds the authentication middleware: it verifies the bearer token and puts
 * its user (id and role) on `req.user`. Without a valid token the request ends
 * with a 401 problem and never reaches the controller. The token is read only
 * from the `Authorization` header, never from the URL or the body.
 */
export function createRequireAuth(tokens: TokenService = defaultTokenService): RequestHandler {
  return (req, _res, next) => {
    const match = BEARER.exec(req.headers.authorization ?? '');
    const token = match?.[1];
    if (token === undefined) {
      next(unauthorized());
      return;
    }

    try {
      req.user = tokens.verify(token);
    } catch (error) {
      // Only a bad token is a 401; anything else (for example a missing
      // JWT_SECRET) is a server fault and goes to the error handler as it is.
      next(error instanceof InvalidTokenError ? unauthorized(error) : error);
      return;
    }
    next();
  };
}

/** The middleware on the real token service. Put it in front of every protected route. */
export const requireAuth: RequestHandler = createRequireAuth();
