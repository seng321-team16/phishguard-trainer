import type { Schemas } from '@phishguard/contract';
import jwt from 'jsonwebtoken';
import { loadConfig } from '../config.js';

/** Token lifetime: 60 minutes (decision D-01, ADR-0003). */
export const ACCESS_TOKEN_TTL_SECONDS = 3600;

/** The only accepted signature algorithm. A token that names another one is refused. */
const ALGORITHM = 'HS256';

const ROLES: ReadonlySet<string> = new Set<Schemas['Role']>(['learner', 'admin']);

/** Who a verified token belongs to. This is what `req.user` holds. */
export interface AuthUser {
  id: string;
  role: Schemas['Role'];
}

export interface IssuedToken {
  accessToken: string;
  /** Lifetime in seconds, reported to the client as `expiresIn`. */
  expiresIn: number;
}

export interface TokenService {
  issue(user: AuthUser): IssuedToken;
  /** Returns the user of a valid token; throws `InvalidTokenError` for anything else. */
  verify(token: string): AuthUser;
}

/**
 * The token is malformed, has a wrong signature or algorithm, is expired or
 * lacks a usable claim. The reason stays in `cause` for debugging; a client
 * only ever gets the same 401.
 */
export class InvalidTokenError extends Error {
  constructor(options?: ErrorOptions) {
    super('Invalid access token', options);
    this.name = 'InvalidTokenError';
  }
}

export interface TokenServiceOptions {
  /** HMAC key (`JWT_SECRET`). */
  secret: string;
  ttlSeconds?: number;
  /** Clock in milliseconds; tests pass a controlled one. */
  now?: () => number;
}

/**
 * Stateless JWT access tokens (ADR-0003). The claims are `sub` (user id),
 * `role`, `iat` and `exp` – no email, no other personal data. The role in a
 * token can be trusted only because the signature is checked on every
 * request; nothing a client sends besides the token decides the role.
 */
export function createTokenService({
  secret,
  ttlSeconds = ACCESS_TOKEN_TTL_SECONDS,
  now = Date.now,
}: TokenServiceOptions): TokenService {
  if (secret.length === 0) {
    throw new Error('The token secret must not be empty');
  }
  const nowSeconds = (): number => Math.floor(now() / 1000);

  return {
    issue({ id, role }) {
      const accessToken = jwt.sign({ role, iat: nowSeconds() }, secret, {
        algorithm: ALGORITHM,
        subject: id,
        expiresIn: ttlSeconds,
      });
      return { accessToken, expiresIn: ttlSeconds };
    },

    verify(token) {
      let payload: string | jwt.JwtPayload;
      try {
        payload = jwt.verify(token, secret, {
          algorithms: [ALGORITHM],
          clockTimestamp: nowSeconds(),
        });
      } catch (error) {
        throw new InvalidTokenError({ cause: error });
      }

      if (typeof payload === 'string') throw new InvalidTokenError();
      const { sub, exp } = payload;
      const role: unknown = payload.role;
      if (
        typeof sub !== 'string' ||
        sub === '' ||
        typeof exp !== 'number' ||
        typeof role !== 'string' ||
        !ROLES.has(role)
      ) {
        throw new InvalidTokenError();
      }
      return { id: sub, role: role as Schemas['Role'] };
    },
  };
}

let defaultService: TokenService | undefined;

function getDefaultService(): TokenService {
  if (!defaultService) {
    const { JWT_SECRET } = loadConfig();
    if (!JWT_SECRET) {
      // Not an HttpError on purpose: this is a deployment mistake, so it is
      // logged and answered with a plain 500.
      throw new Error('JWT_SECRET is not set; the API cannot issue or verify tokens');
    }
    defaultService = createTokenService({ secret: JWT_SECRET });
  }
  return defaultService;
}

/**
 * The service signed with `JWT_SECRET` from the environment. The secret is
 * read on first use, so importing this module needs no configuration.
 */
export const tokenService: TokenService = {
  issue: (user) => getDefaultService().issue(user),
  verify: (token) => getDefaultService().verify(token),
};
