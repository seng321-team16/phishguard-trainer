import type { User } from '@prisma/client';
import argon2 from 'argon2';
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../app.js';
import { ConflictError } from '../errors/index.js';
import type { CreateUserInput, UserRepository } from '../repositories/userRepository.js';
import { createAuthRouter } from '../routes/auth.js';
import { createAuthService, DUPLICATE_ACCOUNT_DETAIL, toProfile } from './authService.js';

const PASSWORD = 'correct-horse-battery-staple';
const CREATED_AT = new Date('2026-11-15T10:00:00.000Z');

function storedUser(overrides: Partial<User> = {}): User {
  return {
    id: '3f2b8c1e-6d4a-4b7e-9c1f-2a5d8e7b6c4d',
    username: 'ada',
    email: 'ada@example.org',
    passwordHash: '$argon2id$v=19$m=19456,t=2,p=1$c2FsdA$aGFzaA',
    role: 'learner',
    createdAt: CREATED_AT,
    updatedAt: CREATED_AT,
    ...overrides,
  };
}

// The repository is mocked: no database is involved in these tests.
const findByUsername = vi.fn<UserRepository['findByUsername']>();
const findByEmail = vi.fn<UserRepository['findByEmail']>();
const create = vi.fn<UserRepository['create']>();
const findById = vi.fn<UserRepository['findById']>();
const users: UserRepository = { findById, findByUsername, findByEmail, create };

/** Like the database: stores what it is given and returns the new row. */
function createEchoesInput(): void {
  create.mockImplementation((input: CreateUserInput) =>
    Promise.resolve(storedUser({ ...input, role: input.role ?? 'learner' })),
  );
}

beforeEach(() => {
  findByUsername.mockReset().mockResolvedValue(null);
  findByEmail.mockReset().mockResolvedValue(null);
  create.mockReset();
  createEchoesInput();
});

describe('AuthService.register', () => {
  const service = createAuthService({ users });

  it('creates a learner and returns the public profile', async () => {
    const profile = await service.register({
      username: 'ada',
      email: 'ada@example.org',
      password: PASSWORD,
    });

    expect(profile).toEqual({
      id: '3f2b8c1e-6d4a-4b7e-9c1f-2a5d8e7b6c4d',
      username: 'ada',
      email: 'ada@example.org',
      role: 'learner',
      createdAt: '2026-11-15T10:00:00.000Z',
    });
    expect(create).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ username: 'ada', role: 'learner' }),
    );
  });

  it('never returns the password or the hash', async () => {
    const profile = await service.register({
      username: 'ada',
      email: 'ada@example.org',
      password: PASSWORD,
    });

    expect(Object.keys(profile).sort()).toEqual(['createdAt', 'email', 'id', 'role', 'username']);
    expect(JSON.stringify(profile)).not.toContain(PASSWORD);
    expect(JSON.stringify(profile)).not.toContain('$argon2');
  });

  it('lower-cases the email for the lookup and for the stored account', async () => {
    const profile = await service.register({
      username: 'ada',
      email: 'Ada@Example.ORG',
      password: PASSWORD,
    });

    expect(findByEmail).toHaveBeenCalledExactlyOnceWith('ada@example.org');
    expect(create.mock.calls[0]?.[0].email).toBe('ada@example.org');
    expect(profile.email).toBe('ada@example.org');
  });

  it('stores an Argon2id hash of the password, never the password itself', async () => {
    await service.register({ username: 'ada', email: 'ada@example.org', password: PASSWORD });

    const stored = create.mock.calls[0]?.[0].passwordHash ?? '';
    expect(stored).toMatch(/^\$argon2id\$v=19\$m=19456,t=2,p=1\$/);
    expect(stored).not.toContain(PASSWORD);
    await expect(argon2.verify(stored, PASSWORD)).resolves.toBe(true);
    await expect(argon2.verify(stored, 'another-long-password')).resolves.toBe(false);
  });

  it('gives two accounts with the same password different hashes (random salt)', async () => {
    await service.register({ username: 'ada', email: 'ada@example.org', password: PASSWORD });
    await service.register({ username: 'bob', email: 'bob@example.org', password: PASSWORD });

    const first = create.mock.calls[0]?.[0].passwordHash;
    const second = create.mock.calls[1]?.[0].passwordHash;
    expect(first).toMatch(/^\$argon2id\$/);
    expect(second).toMatch(/^\$argon2id\$/);
    expect(first).not.toBe(second);
  });

  it('rejects a username that is already in use with 409 and creates nothing', async () => {
    findByUsername.mockResolvedValue(storedUser());

    const attempt = service.register({
      username: 'ada',
      email: 'new@example.org',
      password: PASSWORD,
    });

    await expect(attempt).rejects.toBeInstanceOf(ConflictError);
    await expect(attempt).rejects.toMatchObject({ status: 409, detail: DUPLICATE_ACCOUNT_DETAIL });
    expect(create).not.toHaveBeenCalled();
  });

  it('rejects an email that is already in use, whatever its letter case', async () => {
    findByEmail.mockResolvedValue(storedUser());

    const attempt = service.register({
      username: 'someone-else',
      email: 'ADA@example.org',
      password: PASSWORD,
    });

    await expect(attempt).rejects.toMatchObject({ status: 409, detail: DUPLICATE_ACCOUNT_DETAIL });
    expect(create).not.toHaveBeenCalled();
  });

  it('does not hash the password when the account already exists', async () => {
    const hashPassword = vi.fn().mockResolvedValue('hash');
    const withSpy = createAuthService({ users, hashPassword });
    findByUsername.mockResolvedValue(storedUser());

    await expect(
      withSpy.register({ username: 'ada', email: 'ada@example.org', password: PASSWORD }),
    ).rejects.toBeInstanceOf(ConflictError);
    expect(hashPassword).not.toHaveBeenCalled();
  });

  it('turns a unique violation of the database (two registrations at once) into 409', async () => {
    const uniqueViolation = Object.assign(new Error('Unique constraint failed'), { code: 'P2002' });
    create.mockRejectedValue(uniqueViolation);

    const attempt = service.register({
      username: 'ada',
      email: 'ada@example.org',
      password: PASSWORD,
    });

    await expect(attempt).rejects.toMatchObject({
      status: 409,
      detail: DUPLICATE_ACCOUNT_DETAIL,
      cause: uniqueViolation,
    });
  });

  it('lets any other database error through unchanged', async () => {
    const failure = new Error('connection lost');
    create.mockRejectedValue(failure);

    await expect(
      service.register({ username: 'ada', email: 'ada@example.org', password: PASSWORD }),
    ).rejects.toBe(failure);
  });
});

describe('toProfile', () => {
  it('copies only the public fields', () => {
    expect(toProfile(storedUser({ role: 'admin' }))).toEqual({
      id: '3f2b8c1e-6d4a-4b7e-9c1f-2a5d8e7b6c4d',
      username: 'ada',
      email: 'ada@example.org',
      role: 'admin',
      createdAt: '2026-11-15T10:00:00.000Z',
    });
  });
});

describe('POST /api/v1/auth/register (service behind the real route and contract validator)', () => {
  const logger = { error: vi.fn() };
  const app = createApp({
    logger,
    validateResponses: true,
    router: createAuthRouter(createAuthService({ users })),
  });
  const body = { username: 'ada', email: 'Ada@Example.org', password: PASSWORD };

  it('answers 201 with the profile and no password or hash', async () => {
    const response = await request(app).post('/api/v1/auth/register').send(body);

    expect(response.status).toBe(201);
    expect(response.body).toEqual({
      id: '3f2b8c1e-6d4a-4b7e-9c1f-2a5d8e7b6c4d',
      username: 'ada',
      email: 'ada@example.org',
      role: 'learner',
      createdAt: '2026-11-15T10:00:00.000Z',
    });
    expect(response.text).not.toContain(PASSWORD);
    expect(response.text).not.toContain('$argon2');
  });

  it('answers 409 problem+json when the account exists', async () => {
    findByUsername.mockResolvedValue(storedUser());

    const response = await request(app).post('/api/v1/auth/register').send(body);

    expect(response.status).toBe(409);
    expect(response.headers['content-type']).toContain('application/problem+json');
    expect(response.body).toMatchObject({
      title: 'Conflict',
      status: 409,
      detail: DUPLICATE_ACCOUNT_DETAIL,
    });
    expect(create).not.toHaveBeenCalled();
  });

  it('answers 400 and never reaches the service for a short password or a role field', async () => {
    const response = await request(app)
      .post('/api/v1/auth/register')
      .send({ ...body, password: 'short', role: 'admin' });

    expect(response.status).toBe(400);
    const fields = (response.body as { errors: { field: string }[] }).errors.map((e) => e.field);
    expect(fields).toEqual(expect.arrayContaining(['password', 'role']));
    expect(findByUsername).not.toHaveBeenCalled();
    expect(create).not.toHaveBeenCalled();
  });
});
