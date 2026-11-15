import type { Schemas } from '@phishguard/contract';
import type { User } from '@prisma/client';
import argon2 from 'argon2';
import { ConflictError } from '../errors/index.js';
import { normalizeEmail, type UserRepository } from '../repositories/userRepository.js';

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

export type RegisterInput = Schemas['RegisterRequest'];
export type UserProfile = Schemas['User'];

export interface AuthService {
  register(input: RegisterInput): Promise<UserProfile>;
}

export interface AuthServiceDependencies {
  users: UserRepository;
  /** Only tests replace the hash function. */
  hashPassword?: (password: string) => Promise<string>;
}

export function hashPassword(password: string): Promise<string> {
  return argon2.hash(password, ARGON2_OPTIONS);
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
  hashPassword: hash = hashPassword,
}: AuthServiceDependencies): AuthService {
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
  };
}
