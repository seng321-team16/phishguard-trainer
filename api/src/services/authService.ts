import { randomBytes } from 'node:crypto';
import type { Schemas } from '@phishguard/contract';
import type { User } from '@prisma/client';
import argon2 from 'argon2';
import { ConflictError, UnauthorizedError } from '../errors/index.js';
import { normalizeEmail, type UserRepository } from '../repositories/userRepository.js';
import { tokenService, type TokenService } from './tokenService.js';

/**
 * Argon2id with the OWASP minimum for interactive logins: 19 MiB of memory,
 * 2 passes, 1 lane. The parameters and a random salt are stored inside the
 * hash string, so they can be raised later without touching old accounts.
 */
export const ARGON2_OPTIONS = {
  type: argon2.argon2id,
  memoryCost: 19_456,
  timeCost: 2,
  parallelism: 1,
} as const;

/** One text for both cases, as in the contract: it does not say which of the two is taken. */
export const DUPLICATE_ACCOUNT_DETAIL = 'Username or email is already in use';

/** The same text for an unknown username and a wrong password (FR-07, AC-02.2). */
export const INVALID_CREDENTIALS_DETAIL = 'Invalid credentials';

export type RegisterInput = Schemas['RegisterRequest'];
export type LoginInput = Schemas['LoginRequest'];
export type TokenResponse = Schemas['TokenResponse'];
export type UserProfile = Schemas['User'];

export interface AuthService {
  register(input: RegisterInput): Promise<UserProfile>;
  login(input: LoginInput): Promise<TokenResponse>;
  /** The profile behind the user id of a verified token (`getCurrentUser`). */
  getProfile(userId: string): Promise<UserProfile>;
}

export interface AuthServiceDependencies {
  users: UserRepository;
  /** Default: the service signed with `JWT_SECRET`. */
  tokens?: TokenService;
  /** Only tests replace the hash function. */
  hashPassword?: (password: string) => Promise<string>;
  /** Only tests replace the verify function. */
  verifyPassword?: (passwordHash: string, password: string) => Promise<boolean>;
}

export function hashPassword(password: string): Promise<string> {
  return argon2.hash(password, ARGON2_OPTIONS);
}

export function verifyPassword(passwordHash: string, password: string): Promise<boolean> {
  return argon2.verify(passwordHash, password);
}

/**
 * The public `User` shape of the contract, built from an explicit list of
 * fields so that `passwordHash` can never slip into a response (FR-05).
 */
export function toProfile(user: User): UserProfile {
  return {
    id: user.id,
    username: user.username,
    email: user.email,
    role: user.role,
    createdAt: user.createdAt.toISOString(),
  };
}

/** Prisma reports a broken unique constraint with the error code P2002. */
function isUniqueViolation(error: unknown): boolean {
  return (
    typeof error === 'object' && error !== null && (error as { code?: unknown }).code === 'P2002'
  );
}

export function createAuthService({
  users,
  tokens = tokenService,
  hashPassword: hash = hashPassword,
  verifyPassword: verify = verifyPassword,
}: AuthServiceDependencies): AuthService {
  // A hash of a random value nobody knows, with the same Argon2 parameters as
  // real accounts. Logins for unknown usernames are verified against it, so
  // they cost the same time as a wrong password and the response time does not
  // tell which usernames exist. Built once, on the first such login.
  let decoyHash: Promise<string> | undefined;
  const getDecoyHash = (): Promise<string> => {
    decoyHash ??= hash(randomBytes(32).toString('hex'));
    return decoyHash;
  };

  return {
    /**
     * Creates a learner account (`registerUser`). The body is already checked
     * against the contract. The role is never taken from the caller.
     */
    async register({ username, email, password }) {
      const normalizedEmail = normalizeEmail(email);

      const [sameUsername, sameEmail] = await Promise.all([
        users.findByUsername(username),
        users.findByEmail(normalizedEmail),
      ]);
      if (sameUsername || sameEmail) {
        throw new ConflictError(DUPLICATE_ACCOUNT_DETAIL);
      }

      const passwordHash = await hash(password);

      try {
        const user = await users.create({
          username,
          email: normalizedEmail,
          passwordHash,
          role: 'learner',
        });
        return toProfile(user);
      } catch (error) {
        // Two registrations at the same moment both pass the lookup above; the
        // unique constraints of `users` stop the second one. The insert is a
        // single statement, so no partial account is left behind.
        if (isUniqueViolation(error)) {
          throw new ConflictError(DUPLICATE_ACCOUNT_DETAIL, { cause: error });
        }
        throw error;
      }
    },

    /**
     * Checks the credentials (`login`) and issues an access token. A verify
     * always runs, also for an unknown username, and both failures throw the
     * same error.
     */
    async login({ username, password }) {
      const user = await users.findByUsername(username);
      const passwordMatches = await verify(user?.passwordHash ?? (await getDecoyHash()), password);
      if (!user || !passwordMatches) {
        throw new UnauthorizedError(INVALID_CREDENTIALS_DETAIL);
      }

      const { accessToken, expiresIn } = tokens.issue({ id: user.id, role: user.role });
      return { accessToken, tokenType: 'Bearer', expiresIn };
    },

    async getProfile(userId) {
      const user = await users.findById(userId);
      if (!user) {
        // The account behind a still valid token is gone: same 401 as a bad token.
        throw new UnauthorizedError();
      }
      return toProfile(user);
    },
  };
}
