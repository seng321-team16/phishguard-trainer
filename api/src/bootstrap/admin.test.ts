import type { User } from '@prisma/client';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DuplicateUserError } from '../repositories/userRepository.js';
import { verifyPassword } from '../services/authService.js';
import {
  ADMIN_PASSWORD_VARIABLE,
  ADMIN_USERNAME_VARIABLE,
  AdminBootstrapError,
  adminEmailFor,
  bootstrapAdmin,
  type AdminBootstrapStore,
} from './admin.js';

const PASSWORD = 'correct-horse-battery-staple';
// The placeholder of ADMIN_BOOTSTRAP_PASSWORD in .env.example.
const EXAMPLE_PASSWORD = 'change-me-to-a-strong-password';

const learner: User = {
  id: '3f2b8c1e-6d4a-4b7e-9c1f-2a5d8e7b6c4d',
  username: 'root',
  email: 'someone@example.org',
  passwordHash: '$argon2id$v=19$m=19456,t=2,p=1$c2FsdA$aGFzaA',
  role: 'learner',
  createdAt: new Date('2026-11-15T10:00:00.000Z'),
  updatedAt: new Date('2026-11-15T10:00:00.000Z'),
};

const hasAdmin = vi.fn<AdminBootstrapStore['hasAdmin']>();
const findByUsername = vi.fn<AdminBootstrapStore['users']['findByUsername']>();
const findByEmail = vi.fn<AdminBootstrapStore['users']['findByEmail']>();
const create = vi.fn<AdminBootstrapStore['users']['create']>();
const close = vi.fn<AdminBootstrapStore['close']>();
const connect = vi.fn((): AdminBootstrapStore => ({
  users: { findByUsername, findByEmail, create },
  hasAdmin,
  close,
}));
const hash = vi.fn((password: string) => Promise.resolve(`hashed(${password.length})`));
const logger = { info: vi.fn(), warn: vi.fn() };

function run(env: NodeJS.ProcessEnv) {
  return bootstrapAdmin({ env, logger, connect, hash });
}

const validEnv = { [ADMIN_USERNAME_VARIABLE]: 'root', [ADMIN_PASSWORD_VARIABLE]: PASSWORD };

/** Everything that was logged, as one string. */
function logged(): string {
  return JSON.stringify([...logger.info.mock.calls, ...logger.warn.mock.calls]);
}

beforeEach(() => {
  vi.clearAllMocks();
  hasAdmin.mockResolvedValue(false);
  findByUsername.mockResolvedValue(null);
  findByEmail.mockResolvedValue(null);
  create.mockResolvedValue({ ...learner, role: 'admin' });
  close.mockResolvedValue(undefined);
});

describe('bootstrapAdmin – values missing (AC-17.3)', () => {
  it('creates nothing and does not open the database when both values are missing', async () => {
    await expect(run({})).resolves.toEqual({
      status: 'not-configured',
      missing: [ADMIN_USERNAME_VARIABLE, ADMIN_PASSWORD_VARIABLE],
    });

    expect(connect).not.toHaveBeenCalled();
    expect(create).not.toHaveBeenCalled();
    expect(logger.warn).toHaveBeenCalledOnce();
  });

  it('names the one missing variable and prints no secret', async () => {
    const result = await run({ [ADMIN_PASSWORD_VARIABLE]: PASSWORD });

    expect(result).toEqual({ status: 'not-configured', missing: [ADMIN_USERNAME_VARIABLE] });
    expect(logged()).toContain(ADMIN_USERNAME_VARIABLE);
    expect(logged()).not.toContain(PASSWORD);
  });

  it('treats empty values as missing', async () => {
    const result = await run({ [ADMIN_USERNAME_VARIABLE]: '  ', [ADMIN_PASSWORD_VARIABLE]: '' });

    expect(result.status).toBe('not-configured');
    expect(connect).not.toHaveBeenCalled();
  });
});

describe('bootstrapAdmin – no admin yet (AC-17.1)', () => {
  it('creates one admin with the hashed password', async () => {
    await expect(run(validEnv)).resolves.toEqual({ status: 'created', username: 'root' });

    expect(hash).toHaveBeenCalledExactlyOnceWith(PASSWORD);
    expect(create).toHaveBeenCalledExactlyOnceWith({
      username: 'root',
      email: 'root@phishguard.test',
      passwordHash: `hashed(${PASSWORD.length})`,
      role: 'admin',
    });
    expect(close).toHaveBeenCalledOnce();
  });

  it('never logs the password', async () => {
    await run(validEnv);

    expect(logged()).toContain('root');
    expect(logged()).not.toContain(PASSWORD);
  });

  it('stores an Argon2id hash that the login check accepts (default hash function)', async () => {
    await bootstrapAdmin({ env: validEnv, logger, connect });

    const stored = create.mock.calls[0]?.[0].passwordHash ?? '';
    expect(stored).toMatch(/^\$argon2id\$/);
    expect(stored).not.toContain(PASSWORD);
    await expect(verifyPassword(stored, PASSWORD)).resolves.toBe(true);
  });

  it('builds the placeholder email from the lower-cased username', () => {
    expect(adminEmailFor('Root.Admin')).toBe('root.admin@phishguard.test');
  });
});

describe('bootstrapAdmin – admin already exists (AC-17.2)', () => {
  beforeEach(() => {
    hasAdmin.mockResolvedValue(true);
  });

  it('creates and changes nothing on a restart', async () => {
    await expect(run(validEnv)).resolves.toEqual({ status: 'exists' });

    expect(hash).not.toHaveBeenCalled();
    expect(create).not.toHaveBeenCalled();
    expect(close).toHaveBeenCalledOnce();
  });

  it('does not look at the values any more, even at the example password', async () => {
    const result = await run({ ...validEnv, [ADMIN_PASSWORD_VARIABLE]: EXAMPLE_PASSWORD });

    expect(result).toEqual({ status: 'exists' });
  });
});

describe('bootstrapAdmin – refuses to start', () => {
  it('rejects the example password of .env.example with a clear message', async () => {
    const attempt = run({ ...validEnv, [ADMIN_PASSWORD_VARIABLE]: EXAMPLE_PASSWORD });

    await expect(attempt).rejects.toThrow(AdminBootstrapError);
    await expect(attempt).rejects.toThrow(/ADMIN_BOOTSTRAP_PASSWORD.*example value/);
    expect(create).not.toHaveBeenCalled();
    expect(close).toHaveBeenCalledOnce();
  });

  it.each([
    ['too short', 'short-pass'],
    ['too long', 'x'.repeat(129)],
  ])('rejects a password that is %s without repeating it', async (_case, password) => {
    const attempt = run({ ...validEnv, [ADMIN_PASSWORD_VARIABLE]: password });

    await expect(attempt).rejects.toThrow(/ADMIN_BOOTSTRAP_PASSWORD must be 12 to 128/);
    await expect(attempt).rejects.not.toThrow(password);
    expect(create).not.toHaveBeenCalled();
  });

  it.each(['ab', 'has space', 'a'.repeat(33), 'name@host'])(
    'rejects the username "%s"',
    async (username) => {
      const attempt = run({ ...validEnv, [ADMIN_USERNAME_VARIABLE]: username });

      await expect(attempt).rejects.toThrow(/ADMIN_BOOTSTRAP_USERNAME must be/);
      expect(create).not.toHaveBeenCalled();
    },
  );

  it('does not promote or overwrite a learner that has the username', async () => {
    findByUsername.mockResolvedValue(learner);

    await expect(run(validEnv)).rejects.toThrow(/already exists and is not an admin/);
    expect(create).not.toHaveBeenCalled();
  });

  it('refuses when the placeholder email is taken', async () => {
    findByEmail.mockResolvedValue({ ...learner, username: 'other', email: 'root@phishguard.test' });

    await expect(run(validEnv)).rejects.toThrow(AdminBootstrapError);
    expect(findByEmail).toHaveBeenCalledExactlyOnceWith('root@phishguard.test');
    expect(create).not.toHaveBeenCalled();
  });

  it('turns a unique violation of the insert into the same refusal', async () => {
    create.mockRejectedValue(new DuplicateUserError());

    await expect(run(validEnv)).rejects.toThrow(AdminBootstrapError);
    expect(close).toHaveBeenCalledOnce();
  });

  it('lets other database errors through and still closes the connection', async () => {
    hasAdmin.mockRejectedValue(new Error('database is down'));

    await expect(run(validEnv)).rejects.toThrow('database is down');
    expect(close).toHaveBeenCalledOnce();
  });
});
