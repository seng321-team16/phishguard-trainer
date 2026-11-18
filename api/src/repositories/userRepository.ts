import type { PrismaClient, Role, User } from '@prisma/client';
import { isUniqueViolation } from './uniqueViolation.js';

/** The fields needed to store a new user. The password is already hashed by the service. */
export interface CreateUserInput {
  username: string;
  email: string;
  passwordHash: string;
  /** Defaults to `learner` (database default) when omitted. */
  role?: Role;
}

/**
 * Thrown by `create` when the username or the email is already taken. The database rejected
 * the insert (unique `users.username` / `users.email`), so no account was stored. It does not
 * say which of the two is taken. Services turn this into 409.
 */
export class DuplicateUserError extends Error {
  constructor(options?: ErrorOptions) {
    super('Username or email is already in use', options);
    this.name = 'DuplicateUserError';
  }
}

export interface UserRepository {
  findById(id: string): Promise<User | null>;
  findByUsername(username: string): Promise<User | null>;
  findByEmail(email: string): Promise<User | null>;
  /** Throws `DuplicateUserError` when the username or the email is already taken. */
  create(input: CreateUserInput): Promise<User>;
}

/**
 * Emails are compared and stored in one canonical form (trimmed, lower-cased), so
 * "Ada@Example.org" and "ada@example.org" are the same account.
 */
export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

/**
 * Data access for the `users` table. This is the only layer that talks to Prisma;
 * the returned rows include `passwordHash`, so services must map them to the public
 * `User` shape of the contract before anything is sent to a client.
 */
export function createUserRepository(prisma: Pick<PrismaClient, 'user'>): UserRepository {
  return {
    findById(id) {
      return prisma.user.findUnique({ where: { id } });
    },

    findByUsername(username) {
      return prisma.user.findUnique({ where: { username } });
    },

    findByEmail(email) {
      return prisma.user.findUnique({ where: { email: normalizeEmail(email) } });
    },

    async create({ username, email, passwordHash, role }) {
      try {
        return await prisma.user.create({
          data: { username, email: normalizeEmail(email), passwordHash, role },
        });
      } catch (error) {
        if (isUniqueViolation(error)) {
          throw new DuplicateUserError({ cause: error });
        }
        throw error;
      }
    },
  };
}
