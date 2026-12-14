import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { PrismaClient } from '@prisma/client';
import type { Express } from 'express';
import { pino } from 'pino';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import {
  createUserRepository,
  type UserRepository,
} from '../../src/repositories/userRepository.js';
import { createAuthRouter } from '../../src/routes/auth.js';
import { createAuthService } from '../../src/services/authService.js';
import { createTokenService } from '../../src/services/tokenService.js';

/**
 * Registration (US-01) through the real pipeline: contract validator → route → controller →
 * service → repository → PostgreSQL. Covers TC-01 … TC-05 of `docs/qa/Test-Plan.md`
 * (AC-01.1 … AC-01.5). Following D-12 the tests assert field names, never message texts.
 *
 * Needs the disposable test database of the Compose `test` profile:
 *
 *   docker compose --profile test up -d db-test
 *   TEST_DATABASE_URL=postgres://phishguard_test:phishguard_test@localhost:5433/phishguard_test npm test
 *
 * Without TEST_DATABASE_URL the tests are skipped, so `npm test` still works on a machine
 * without Docker.
 *
 * Isolation: Vitest runs test files in parallel and the other database tests empty the
 * tables of the default schema. This file therefore works in its own PostgreSQL schema
 * (`register_test`) of the test database, migrated like the real one, and empties its
 * tables before every test. No other test file can see or remove these rows.
 */

const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL;
const API_DIR = fileURLToPath(new URL('../..', import.meta.url));
const SCHEMA = 'register_test';

const REGISTER = '/api/v1/auth/register';
const LOGIN = '/api/v1/auth/login';

/** The known test password of TC-05. It is searched in every response body and in the log. */
const KNOWN_PASSWORD = 'Known-Test-Passw0rd-7731';

const ADA = { username: 'ada', email: 'ada@example.com', password: KNOWN_PASSWORD };

/** A username whose insert fails in the repository, to force a logged 500 (TC-05). */
const FAILING_USERNAME = 'storage-fails';

interface ProblemResponse {
  title: string;
  status: number;
  errors?: { field: string; message: string }[];
}

function fieldsOf(body: unknown): string[] {
  return ((body as ProblemResponse).errors ?? []).map((entry) => entry.field).sort();
}

/** The test database URL with this file's own schema. */
function schemaUrl(databaseUrl: string): string {
  const url = new URL(databaseUrl);
  url.searchParams.set('schema', SCHEMA);
  return url.toString();
}

describe.skipIf(!TEST_DATABASE_URL)('POST /auth/register on the test database (US-01)', () => {
  let prisma: PrismaClient;
  let app: Express;
  /** Every line the application logged during the current test. */
  let logLines: string[];

  beforeAll(async () => {
    const url = schemaUrl(TEST_DATABASE_URL as string);
    // Bring the schema to the current migrations, exactly like the container start-up does.
    // The Prisma CLI is started with node directly, so no shell is involved on any platform.
    const prismaCli = createRequire(import.meta.url).resolve('prisma/build/index.js');
    execFileSync(process.execPath, [prismaCli, 'migrate', 'deploy'], {
      cwd: API_DIR,
      env: { ...process.env, DATABASE_URL: url },
      stdio: 'pipe',
    });
    prisma = new PrismaClient({ datasources: { db: { url } } });
  }, 120_000);

  beforeEach(async () => {
    await prisma.$executeRawUnsafe(
      `TRUNCATE TABLE "${SCHEMA}"."answers", "${SCHEMA}"."session_items", "${SCHEMA}"."training_sessions", "${SCHEMA}"."audit_events", "${SCHEMA}"."scenarios", "${SCHEMA}"."users" CASCADE`,
    );

    // The real repository; only an insert for FAILING_USERNAME breaks, like a lost connection.
    const realUsers = createUserRepository(prisma);
    const users: UserRepository = {
      ...realUsers,
      create(input) {
        if (input.username === FAILING_USERNAME) {
          return Promise.reject(new Error('connection to the data store was lost'));
        }
        return realUsers.create(input);
      },
    };
    const authService = createAuthService({
      users,
      tokens: createTokenService({ secret: 'integration-test-secret-not-used-anywhere-else' }),
    });

    // A real pino logger that writes into memory instead of stdout: the "captured log".
    logLines = [];
    const logger = pino({ level: 'trace' }, { write: (line: string) => logLines.push(line) });

    app = createApp({ router: createAuthRouter(authService), logger, validateResponses: true });
  });

  afterAll(async () => {
    await prisma.$executeRawUnsafe(`DROP SCHEMA IF EXISTS "${SCHEMA}" CASCADE`);
    await prisma.$disconnect();
  });

  describe('TC-01 valid registration (AC-01.1)', () => {
    it('answers 201 with the profile of a new learner', async () => {
      const before = Date.now();

      const response = await request(app).post(REGISTER).send(ADA);

      expect(response.status).toBe(201);
      expect(response.type).toBe('application/json');
      const body = response.body as Record<string, unknown>;
      expect(Object.keys(body).sort()).toEqual(['createdAt', 'email', 'id', 'role', 'username']);
      expect(body).toMatchObject({ username: 'ada', email: 'ada@example.com', role: 'learner' });
      expect(body.id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/);
      const createdAt = Date.parse(body.createdAt as string);
      expect(createdAt).toBeGreaterThanOrEqual(before - 5_000);
      expect(createdAt).toBeLessThanOrEqual(Date.now() + 5_000);
    });

    it('returns no password and no hash', async () => {
      const response = await request(app).post(REGISTER).send(ADA);

      expect(response.status).toBe(201);
      expect(response.body).not.toHaveProperty('password');
      expect(response.body).not.toHaveProperty('passwordHash');
      const stored = await prisma.user.findUniqueOrThrow({ where: { username: 'ada' } });
      expect(response.text).not.toContain(KNOWN_PASSWORD);
      expect(response.text).not.toContain(stored.passwordHash);
      expect(response.text).not.toContain('$argon2');
    });

    it('stores exactly one account, with the returned id and the role learner', async () => {
      const response = await request(app).post(REGISTER).send(ADA);

      const rows = await prisma.user.findMany();
      expect(rows).toHaveLength(1);
      expect(rows[0]).toMatchObject({
        id: (response.body as { id: string }).id,
        username: 'ada',
        email: 'ada@example.com',
        role: 'learner',
      });
    });

    it('accepts the shortest and the longest allowed username and password', async () => {
      const shortest = await request(app)
        .post(REGISTER)
        .send({ username: 'abc', email: 'short@example.com', password: 'a'.repeat(12) });
      const longest = await request(app)
        .post(REGISTER)
        .send({ username: 'u'.repeat(32), email: 'long@example.com', password: 'b'.repeat(128) });

      expect(shortest.status).toBe(201);
      expect(longest.status).toBe(201);
      expect(await prisma.user.count()).toBe(2);
    });
  });

  describe('TC-02 username or email already in use (AC-01.2)', () => {
    beforeEach(async () => {
      await request(app).post(REGISTER).send(ADA).expect(201);
    });

    it('answers 409 for a username that is in use and creates no account', async () => {
      const response = await request(app)
        .post(REGISTER)
        .send({ ...ADA, email: 'other@example.com' });

      expect(response.status).toBe(409);
      expect(response.type).toBe('application/problem+json');
      expect(response.body).toMatchObject({ title: 'Conflict', status: 409 });
      expect(await prisma.user.count()).toBe(1);
      expect(await prisma.user.findUnique({ where: { email: 'other@example.com' } })).toBeNull();
    });

    it('answers 409 for an email address that is in use and creates no account', async () => {
      const response = await request(app)
        .post(REGISTER)
        .send({ ...ADA, username: 'grace' });

      expect(response.status).toBe(409);
      expect(response.type).toBe('application/problem+json');
      expect(await prisma.user.count()).toBe(1);
      expect(await prisma.user.findUnique({ where: { username: 'grace' } })).toBeNull();
    });

    it('treats the same email address in another letter case as in use', async () => {
      const response = await request(app)
        .post(REGISTER)
        .send({ ...ADA, username: 'grace', email: 'ADA@Example.com' });

      expect(response.status).toBe(409);
      expect(await prisma.user.count()).toBe(1);
    });

    it('gives the same answer for a taken username and a taken email address', async () => {
      const sameUsername = await request(app)
        .post(REGISTER)
        .send({ ...ADA, email: 'other@example.com' });
      const sameEmail = await request(app)
        .post(REGISTER)
        .send({ ...ADA, username: 'grace' });

      expect(sameUsername.body).toEqual(sameEmail.body);
    });

    it('leaves the first account unchanged', async () => {
      const before = await prisma.user.findUniqueOrThrow({ where: { username: 'ada' } });

      await request(app)
        .post(REGISTER)
        .send({ ...ADA, password: 'another-long-password-42' })
        .expect(409);

      expect(await prisma.user.findUniqueOrThrow({ where: { username: 'ada' } })).toEqual(before);
    });

    it('creates one account when the same registration arrives twice at once', async () => {
      const grace = { username: 'grace', email: 'grace@example.com', password: KNOWN_PASSWORD };

      const responses = await Promise.all([
        request(app).post(REGISTER).send(grace),
        request(app).post(REGISTER).send(grace),
      ]);

      expect(responses.map((response) => response.status).sort()).toEqual([201, 409]);
      expect(await prisma.user.count({ where: { username: 'grace' } })).toBe(1);
    });
  });

  describe('TC-03 invalid input (AC-01.3)', () => {
    const cases: { name: string; body: Record<string, unknown>; fields: string[] }[] = [
      {
        name: 'an invalid email address',
        body: { ...ADA, email: 'not-an-email' },
        fields: ['email'],
      },
      {
        name: 'an 11-character password',
        body: { ...ADA, password: 'a'.repeat(11) },
        fields: ['password'],
      },
      {
        name: 'a 129-character password',
        body: { ...ADA, password: 'a'.repeat(129) },
        fields: ['password'],
      },
      { name: 'a 2-character username', body: { ...ADA, username: 'ab' }, fields: ['username'] },
      {
        name: 'a 33-character username',
        body: { ...ADA, username: 'u'.repeat(33) },
        fields: ['username'],
      },
      {
        name: 'a username with a character outside the allowed set',
        body: { ...ADA, username: 'ada lovelace' },
        fields: ['username'],
      },
      {
        name: 'a missing password',
        body: { username: ADA.username, email: ADA.email },
        fields: ['password'],
      },
      { name: 'an unknown field', body: { ...ADA, role: 'admin' }, fields: ['role'] },
      {
        name: 'three invalid fields at once',
        body: { username: 'ab', email: 'not-an-email', password: 'short' },
        fields: ['email', 'password', 'username'],
      },
    ];

    it.each(cases)('answers 400 for $name, names the field and creates no account', async (c) => {
      const response = await request(app).post(REGISTER).send(c.body);

      expect(response.status).toBe(400);
      expect(response.type).toBe('application/problem+json');
      expect(response.body).toMatchObject({ title: 'Bad Request', status: 400 });
      expect(fieldsOf(response.body)).toEqual(c.fields);
      for (const entry of (response.body as ProblemResponse).errors ?? []) {
        expect(typeof entry.message).toBe('string');
        expect(entry.message.length).toBeGreaterThan(0);
      }
      expect(await prisma.user.count()).toBe(0);
    });

    it('does not repeat a rejected password in the answer', async () => {
      const rejected = 'Sh0rt-pw-9';

      const response = await request(app)
        .post(REGISTER)
        .send({ ...ADA, password: rejected });

      expect(response.status).toBe(400);
      expect(response.text).not.toContain(rejected);
    });
  });

  describe('TC-04 stored passwords are Argon2id hashes (AC-01.4, NFR-18)', () => {
    it('stores two different Argon2id hashes for two accounts with the same password', async () => {
      await request(app).post(REGISTER).send(ADA).expect(201);
      await request(app)
        .post(REGISTER)
        .send({ username: 'grace', email: 'grace@example.com', password: KNOWN_PASSWORD })
        .expect(201);

      const rows = await prisma.user.findMany({ orderBy: { username: 'asc' } });
      expect(rows).toHaveLength(2);
      const [first, second] = rows.map((row) => row.passwordHash);
      expect(first).toMatch(/^\$argon2id\$/);
      expect(second).toMatch(/^\$argon2id\$/);
      expect(first).not.toBe(second);
    });

    it('stores the password nowhere in the account row', async () => {
      await request(app).post(REGISTER).send(ADA).expect(201);

      const row = await prisma.user.findUniqueOrThrow({ where: { username: 'ada' } });
      expect(JSON.stringify(row)).not.toContain(KNOWN_PASSWORD);
    });
  });

  describe('TC-05 the password never leaks (AC-01.5, D-12)', () => {
    it('finds the known password in no response body and in no log line', async () => {
      const responses = [
        // Register, register again (409), invalid registration that carries the password (400).
        await request(app).post(REGISTER).send(ADA),
        await request(app).post(REGISTER).send(ADA),
        await request(app)
          .post(REGISTER)
          .send({ ...ADA, username: 'grace', email: 'not-an-email' }),
        // A registration that fails inside the data store: a logged 500.
        await request(app)
          .post(REGISTER)
          .send({ ...ADA, username: FAILING_USERNAME, email: 'fails@example.com' }),
        // Log in with the password, with the password for an unknown user (401), and with
        // the password in the wrong field (400).
        await request(app).post(LOGIN).send({ username: ADA.username, password: KNOWN_PASSWORD }),
        await request(app).post(LOGIN).send({ username: 'nobody', password: KNOWN_PASSWORD }),
        await request(app)
          .post(LOGIN)
          .send({ username: ADA.username, password: KNOWN_PASSWORD, secret: KNOWN_PASSWORD }),
      ];

      // The requests really took the paths they stand for.
      expect(responses.map((response) => response.status)).toEqual([
        201, 409, 400, 500, 200, 401, 400,
      ]);
      // The log was captured: the forced 500 wrote a line.
      expect(logLines.length).toBeGreaterThan(0);
      expect(logLines.join('')).toContain('Unhandled error');

      const hits = [...responses.map((response) => response.text), ...logLines].filter((text) =>
        text.includes(KNOWN_PASSWORD),
      );
      expect(hits).toEqual([]);
    });

    it('finds no stored hash in a response body or a log line either', async () => {
      const responses = [
        await request(app).post(REGISTER).send(ADA),
        await request(app).post(REGISTER).send(ADA),
        await request(app).post(LOGIN).send({ username: ADA.username, password: KNOWN_PASSWORD }),
      ];
      const { passwordHash } = await prisma.user.findUniqueOrThrow({ where: { username: 'ada' } });

      for (const text of [...responses.map((response) => response.text), ...logLines]) {
        expect(text).not.toContain(passwordHash);
        expect(text).not.toContain('$argon2');
      }
    });
  });
});
