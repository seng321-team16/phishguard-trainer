import { PrismaClient } from '@prisma/client';
import type { Logger } from '../logger.js';
import { createUserRepository, type UserRepository } from '../repositories/userRepository.js';
import { hashPassword } from '../services/authService.js';

/**
 * First-administrator bootstrap (US-17, FR-62 … FR-64).
 *
 * Registration only ever creates learners, so the first admin comes from the
 * deployment configuration: `ADMIN_BOOTSTRAP_USERNAME` and
 * `ADMIN_BOOTSTRAP_PASSWORD` in `.env`. There is no default password anywhere
 * in the code; without the two values no admin is created.
 *
 * The bootstrap runs once per start, before the server listens:
 *
 * - values missing            -> nothing is created, the log says so (AC-17.3)
 * - an admin already exists   -> nothing is created or changed (AC-17.2)
 * - no admin yet              -> one admin with an Argon2id hash is created (AC-17.1)
 * - unusable values           -> `AdminBootstrapError`: the API refuses to start
 *
 * The password is never logged and never part of an error message.
 */

export const ADMIN_USERNAME_VARIABLE = 'ADMIN_BOOTSTRAP_USERNAME';
export const ADMIN_PASSWORD_VARIABLE = 'ADMIN_BOOTSTRAP_PASSWORD';

/**
 * Every placeholder in `.env.example` starts with this text. A password that
 * still starts with it was copied, not chosen, and is refused. This is a
 * marker for "not set yet", not a default password: nothing can log in with it.
 */
export const PLACEHOLDER_PASSWORD_PREFIX = 'change-me';

/** Same limits as `RegisterRequest` in api/openapi.yaml, so the admin can log in like anyone else. */
const USERNAME_PATTERN = /^[A-Za-z0-9_.-]{3,32}$/;
const PASSWORD_MIN_LENGTH = 12;
const PASSWORD_MAX_LENGTH = 128;

/**
 * The `users` table needs a unique email, but the deployment configuration has
 * no email for the admin and the application never sends mail. The account
 * gets a fixed address in the reserved `.test` domain, built from the username.
 */
export const ADMIN_EMAIL_DOMAIN = 'phishguard.test';

export function adminEmailFor(username: string): string {
  return `${username.toLowerCase()}@${ADMIN_EMAIL_DOMAIN}`;
}

/** The configuration cannot be used. The message is safe to log: it never contains the password. */
export class AdminBootstrapError extends Error {
  constructor(message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = 'AdminBootstrapError';
  }
}

export type AdminBootstrapResult =
  | { status: 'not-configured'; missing: string[] }
  | { status: 'exists' }
  | { status: 'created'; username: string };

/** What the bootstrap needs from the database. */
export interface AdminBootstrapStore {
  users: Pick<UserRepository, 'findByUsername' | 'findByEmail' | 'create'>;
  /** True when at least one account has the role `admin`. */
  hasAdmin(): Promise<boolean>;
  /** Releases the database connection of the bootstrap. */
  close(): Promise<void>;
}

export interface AdminBootstrapOptions {
  /** Default: `process.env`. */
  env?: NodeJS.ProcessEnv;
  logger: Pick<Logger, 'info' | 'warn'>;
  /** Opens the store. Only called when both values are set. Default: the real database. */
  connect?: () => AdminBootstrapStore;
  /** Only tests replace the hash function. */
  hash?: (password: string) => Promise<string>;
}

/**
 * The store on the real database, with its own short-lived connection that is
 * closed before the server starts to listen.
 */
export function connectAdminBootstrapStore(): AdminBootstrapStore {
  const prisma = new PrismaClient();
  return {
    users: createUserRepository(prisma),
    async hasAdmin() {
      return (
        (await prisma.user.findFirst({ where: { role: 'admin' }, select: { id: true } })) !== null
      );
    },
    close: () => prisma.$disconnect(),
  };
}

/** Prisma reports a broken unique constraint with the error code P2002. */
function isUniqueViolation(error: unknown): boolean {
  return (
    typeof error === 'object' && error !== null && (error as { code?: unknown }).code === 'P2002'
  );
}

/** Throws when the values cannot become an account. Names the variable, never the value. */
function assertUsableCredentials(username: string, password: string): void {
  if (!USERNAME_PATTERN.test(username)) {
    throw new AdminBootstrapError(
      `${ADMIN_USERNAME_VARIABLE} must be 3 to 32 characters: letters, digits, "_", "." or "-"`,
    );
  }
  if (password.startsWith(PLACEHOLDER_PASSWORD_PREFIX)) {
    throw new AdminBootstrapError(
      `${ADMIN_PASSWORD_VARIABLE} still has the example value from .env.example - ` +
        'set a real password in .env before the first start',
    );
  }
  if (password.length < PASSWORD_MIN_LENGTH || password.length > PASSWORD_MAX_LENGTH) {
    throw new AdminBootstrapError(
      `${ADMIN_PASSWORD_VARIABLE} must be ${PASSWORD_MIN_LENGTH} to ${PASSWORD_MAX_LENGTH} characters long`,
    );
  }
}

/**
 * Creates the first admin when none exists and both values are set.
 * Safe to run on every start: the second run finds the admin and does nothing.
 */
export async function bootstrapAdmin({
  env = process.env,
  logger,
  connect = connectAdminBootstrapStore,
  hash = hashPassword,
}: AdminBootstrapOptions): Promise<AdminBootstrapResult> {
  // An empty value ("ADMIN_BOOTSTRAP_PASSWORD=") counts as not set.
  const username = env[ADMIN_USERNAME_VARIABLE]?.trim() ?? '';
  const password = env[ADMIN_PASSWORD_VARIABLE] ?? '';

  const missing = [
    ...(username === '' ? [ADMIN_USERNAME_VARIABLE] : []),
    ...(password === '' ? [ADMIN_PASSWORD_VARIABLE] : []),
  ];
  if (missing.length > 0) {
    logger.warn(
      { missing },
      'First-admin bootstrap skipped: values not set, no admin account is created',
    );
    return { status: 'not-configured', missing };
  }

  const store = connect();
  try {
    if (await store.hasAdmin()) {
      logger.info('First-admin bootstrap skipped: an admin account already exists');
      return { status: 'exists' };
    }

    // Checked only now: once an admin exists the two values are no longer used.
    assertUsableCredentials(username, password);

    const email = adminEmailFor(username);
    const [sameUsername, sameEmail] = await Promise.all([
      store.users.findByUsername(username),
      store.users.findByEmail(email),
    ]);
    if (sameUsername || sameEmail) {
      // The account belongs to somebody else (a learner). It is never promoted or overwritten.
      throw new AdminBootstrapError(
        `${ADMIN_USERNAME_VARIABLE} names an account that already exists and is not an admin - ` +
          'choose another username',
      );
    }

    const passwordHash = await hash(password);
    try {
      await store.users.create({ username, email, passwordHash, role: 'admin' });
    } catch (error) {
      if (isUniqueViolation(error)) {
        // Somebody registered the name between the lookup and the insert.
        throw new AdminBootstrapError(
          `${ADMIN_USERNAME_VARIABLE} names an account that already exists and is not an admin - ` +
            'choose another username',
          { cause: error },
        );
      }
      throw error;
    }

    logger.info({ username }, 'First admin account created');
    return { status: 'created', username };
  } finally {
    await store.close();
  }
}
