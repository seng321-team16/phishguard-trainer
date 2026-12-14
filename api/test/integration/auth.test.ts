import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { PrismaClient } from '@prisma/client';
import { Router, type Express } from 'express';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../../src/app.js';
import { createRequireAuth } from '../../src/middleware/requireAuth.js';
import { createUserRepository } from '../../src/repositories/userRepository.js';
import { createAuthRouter } from '../../src/routes/auth.js';
import { createMeRouter } from '../../src/routes/me.js';
import { createAuthService } from '../../src/services/authService.js';
import { createTokenService } from '../../src/services/tokenService.js';

/**
 * Authentication (US-02) through the real pipeline: contract validator → route → middleware →
 * controller → service → repository → PostgreSQL. Covers TC-06 … TC-09 of
 * `docs/qa/Test-Plan.md` (AC-02.1 … AC-02.4). TC-10 (AC-02.5, log out) is a user-interface
 * test and belongs to T-06 / T-47: the API has no logout operation (D-01).
 *
 * Needs the disposable test database of the Compose `test` profile:
 *
 *   docker compose --profile test up -d db-test
 *   TEST_DATABASE_URL=postgres://phishguard_test:phishguard_test@localhost:5433/phishguard_test npm test
 *
 * Without TEST_DATABASE_URL the tests are skipped, so `npm test` still works on a machine
 * without Docker.
 *
 * Isolation: Vitest runs test files in parallel and the other database tests empty their
 * tables too. This file therefore works in its own PostgreSQL schema (`auth_test`) of the
 * test database, migrated like the real one, and empties its tables before every test.
 *
 * Token expiry is tested with a controlled clock (D-01): the token service of the test app
 * reads the time from `clockMs`, which the tests move forward.
 */

const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL;
const API_DIR = fileURLToPath(new URL('../..', import.meta.url));
const SCHEMA = 'auth_test';

const REGISTER = '/api/v1/auth/register';
const LOGIN = '/api/v1/auth/login';
const ME = '/api/v1/me';
const MY_RESULTS = '/api/v1/me/results';

const SECRET = 'integration-test-secret-not-used-anywhere-else';
/** Token lifetime of D-01 in seconds. */
const TTL_SECONDS = 3600;
/** Where the controlled clock starts in every test. */
const START_MS = Date.parse('2026-12-01T09:00:00.000Z');

const PASSWORD = 'Correct-Horse-Battery-42';
const ADA = { username: 'ada', email: 'ada@example.com', password: PASSWORD };
const GRACE = { username: 'grace', email: 'grace@example.org', password: 'Another-Long-Passw0rd' };

interface TokenBody {
  accessToken: string;
  tokenType: string;
  expiresIn: number;
}

interface RegisteredUser {
  id: string;
  username: string;
  email: string;
  role: string;
  createdAt: string;
}

/** The test database URL with this file's own schema. */
function schemaUrl(databaseUrl: string): string {
  const url = new URL(databaseUrl);
  url.searchParams.set('schema', SCHEMA);
  return url.toString();
}

function base64url(value: object): string {
  return Buffer.from(JSON.stringify(value)).toString('base64url');
}

/** The claims of a token, read without checking the signature. */
function claimsOf(token: string): Record<string, unknown> {
  const payload = token.split('.')[1] ?? '';
  return JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as Record<string, unknown>;
}

describe.skipIf(!TEST_DATABASE_URL)('Authentication on the test database (US-02)', () => {
  let prisma: PrismaClient;
  let app: Express;
  /** The time the token service sees, in milliseconds. */
  let clockMs: number;

  async function register(user: typeof ADA): Promise<RegisteredUser> {
    const response = await request(app).post(REGISTER).send(user).expect(201);
    return response.body as RegisteredUser;
  }

  async function loginToken(user: typeof ADA): Promise<string> {
    const response = await request(app)
      .post(LOGIN)
      .send({ username: user.username, password: user.password })
      .expect(200);
    return (response.body as TokenBody).accessToken;
  }

  function getWithToken(path: string, token: string) {
    return request(app).get(path).set('Authorization', `Bearer ${token}`);
  }

  function expectUnauthorized(response: request.Response): void {
    expect(response.status).toBe(401);
    expect(response.type).toBe('application/problem+json');
    expect(response.body).toMatchObject({ title: 'Unauthorized', status: 401 });
    // No profile data in a refused answer.
    expect(response.text).not.toContain(ADA.username);
    expect(response.text).not.toContain(ADA.email);
  }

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

    clockMs = START_MS;
    const tokens = createTokenService({ secret: SECRET, now: () => clockMs });
    const authService = createAuthService({ users: createUserRepository(prisma), tokens });

    // The real auth and profile routes. A new app per test also means new rate-limit counters.
    const router = Router();
    router.use(createAuthRouter(authService));
    router.use(createMeRouter(authService, createRequireAuth(tokens)));
    app = createApp({ router, logger: { error: vi.fn() }, validateResponses: true });
  });

  afterAll(async () => {
    await prisma.$executeRawUnsafe(`DROP SCHEMA IF EXISTS "${SCHEMA}" CASCADE`);
    await prisma.$disconnect();
  });

  describe('TC-06 valid login returns a token (AC-02.1, D-01)', () => {
    beforeEach(async () => {
      await register(ADA);
    });

    it('answers 200 with accessToken, tokenType Bearer and expiresIn 3600', async () => {
      const response = await request(app)
        .post(LOGIN)
        .send({ username: ADA.username, password: ADA.password });

      expect(response.status).toBe(200);
      expect(response.type).toBe('application/json');
      const body = response.body as TokenBody;
      expect(Object.keys(body).sort()).toEqual(['accessToken', 'expiresIn', 'tokenType']);
      expect(body.tokenType).toBe('Bearer');
      expect(body.expiresIn).toBe(TTL_SECONDS);
      expect(body.accessToken).toMatch(/^[\w-]+\.[\w-]+\.[\w-]+$/);
    });

    it('issues a token whose exp claim is 60 minutes after the login', async () => {
      const token = await loginToken(ADA);

      const claims = claimsOf(token);
      expect(claims.iat).toBe(START_MS / 1000);
      expect(claims.exp).toBe(START_MS / 1000 + TTL_SECONDS);
    });

    it('puts only the user id and the role into the token', async () => {
      const stored = await prisma.user.findUniqueOrThrow({ where: { username: ADA.username } });

      const token = await loginToken(ADA);

      const claims = claimsOf(token);
      expect(Object.keys(claims).sort()).toEqual(['exp', 'iat', 'role', 'sub']);
      expect(claims).toMatchObject({ sub: stored.id, role: 'learner' });
    });

    it('returns no password and no hash, and forbids caching the answer', async () => {
      const stored = await prisma.user.findUniqueOrThrow({ where: { username: ADA.username } });

      const response = await request(app)
        .post(LOGIN)
        .send({ username: ADA.username, password: ADA.password });

      expect(response.status).toBe(200);
      expect(response.headers['cache-control']).toBe('no-store');
      expect(response.text).not.toContain(ADA.password);
      expect(response.text).not.toContain(stored.passwordHash);
    });

    it('changes nothing in the account', async () => {
      const before = await prisma.user.findUniqueOrThrow({ where: { username: ADA.username } });

      await loginToken(ADA);

      expect(await prisma.user.findMany()).toEqual([before]);
    });
  });

  describe('TC-07 unknown user and wrong password get identical 401 answers (AC-02.2)', () => {
    beforeEach(async () => {
      await register(ADA);
    });

    it('answers 401 problem+json without a token for a wrong password', async () => {
      const response = await request(app)
        .post(LOGIN)
        .send({ username: ADA.username, password: 'Wrong-Password-12345' });

      expect(response.status).toBe(401);
      expect(response.type).toBe('application/problem+json');
      expect(response.body).toMatchObject({ title: 'Unauthorized', status: 401 });
      expect(response.body).not.toHaveProperty('accessToken');
    });

    it('answers 401 problem+json without a token for an unknown username', async () => {
      const response = await request(app)
        .post(LOGIN)
        .send({ username: 'nobody', password: ADA.password });

      expect(response.status).toBe(401);
      expect(response.type).toBe('application/problem+json');
      expect(response.body).toMatchObject({ title: 'Unauthorized', status: 401 });
      expect(response.body).not.toHaveProperty('accessToken');
    });

    it('gives both failures the same status, content type and body', async () => {
      const wrongPassword = await request(app)
        .post(LOGIN)
        .send({ username: ADA.username, password: 'Wrong-Password-12345' });
      const unknownUser = await request(app)
        .post(LOGIN)
        .send({ username: 'nobody', password: 'Wrong-Password-12345' });

      expect(wrongPassword.status).toBe(401);
      expect(unknownUser.status).toBe(wrongPassword.status);
      expect(unknownUser.headers['content-type']).toBe(wrongPassword.headers['content-type']);
      expect(unknownUser.body).toEqual(wrongPassword.body);
      expect(unknownUser.text).toBe(wrongPassword.text);
    });

    it('names neither the username nor the reason in the answer', async () => {
      const response = await request(app)
        .post(LOGIN)
        .send({ username: ADA.username, password: 'Wrong-Password-12345' });

      expect(response.text).not.toContain(ADA.username);
      expect(response.text).not.toContain('Wrong-Password-12345');
    });

    it('treats the username as case-sensitive: another letter case is an unknown user', async () => {
      const response = await request(app)
        .post(LOGIN)
        .send({ username: 'ADA', password: ADA.password });

      expect(response.status).toBe(401);
    });

    it('still accepts the right password after a failed attempt', async () => {
      await request(app)
        .post(LOGIN)
        .send({ username: ADA.username, password: 'Wrong-Password-12345' })
        .expect(401);

      await request(app)
        .post(LOGIN)
        .send({ username: ADA.username, password: ADA.password })
        .expect(200);
    });
  });

  describe('TC-08 protected route without, with an expired or a tampered token (AC-02.3)', () => {
    let token: string;

    beforeEach(async () => {
      await register(ADA);
      token = await loginToken(ADA);
    });

    it('answers 401 with a Bearer challenge when no token is sent', async () => {
      const response = await request(app).get(ME);

      expectUnauthorized(response);
      expect(response.headers['www-authenticate']).toBe('Bearer');
    });

    it('answers 401 on the other protected operation of the user too', async () => {
      expectUnauthorized(await request(app).get(MY_RESULTS));
    });

    const malformed: { name: string; header: string }[] = [
      { name: 'an empty bearer value', header: 'Bearer ' },
      { name: 'a value that is not a JWT', header: 'Bearer not-a-token' },
      { name: 'a JWT without its signature part', header: 'Bearer aaaa.bbbb' },
      { name: 'another scheme', header: 'Basic YWRhOnBhc3N3b3Jk' },
    ];

    it.each(malformed)('answers 401 for $name', async ({ header }) => {
      expectUnauthorized(await request(app).get(ME).set('Authorization', header));
    });

    it('answers 401 when the valid token is sent without the Bearer scheme', async () => {
      expectUnauthorized(await request(app).get(ME).set('Authorization', token));
    });

    it('does not read a token from the query string', async () => {
      const response = await request(app).get(ME).query({ access_token: token });

      // The contract validator refuses the unknown query parameter before the token check.
      expect(response.status).toBe(400);
      expect(response.type).toBe('application/problem+json');
      expect(response.text).not.toContain(ADA.email);
    });

    it('accepts the token one second before it expires and refuses it at expiry', async () => {
      clockMs = START_MS + (TTL_SECONDS - 1) * 1000;
      await getWithToken(ME, token).expect(200);

      clockMs = START_MS + TTL_SECONDS * 1000;
      expectUnauthorized(await getWithToken(ME, token));
    });

    it('answers 401 for a token that expired long ago', async () => {
      clockMs = START_MS + 24 * 60 * 60 * 1000;

      expectUnauthorized(await getWithToken(ME, token));
    });

    it('answers 401 when the payload was changed (role raised to admin)', async () => {
      const [header, , signature] = token.split('.');
      const forgedPayload = base64url({ ...claimsOf(token), role: 'admin' });

      expectUnauthorized(await getWithToken(ME, `${header}.${forgedPayload}.${signature}`));
    });

    it('answers 401 when the signature was changed', async () => {
      const [header, payload, signature = ''] = token.split('.');
      const flipped = (signature.startsWith('A') ? 'B' : 'A') + signature.slice(1);

      expectUnauthorized(await getWithToken(ME, `${header}.${payload}.${flipped}`));
    });

    it('answers 401 for a token signed with another secret', async () => {
      const foreign = createTokenService({ secret: 'some-other-secret', now: () => clockMs });
      const stored = await prisma.user.findUniqueOrThrow({ where: { username: ADA.username } });

      const forged = foreign.issue({ id: stored.id, role: 'learner' }).accessToken;

      expectUnauthorized(await getWithToken(ME, forged));
    });

    it('answers 401 for an unsigned token (alg none) with the same claims', async () => {
      const unsigned = `${base64url({ alg: 'none', typ: 'JWT' })}.${token.split('.')[1]}.`;

      expectUnauthorized(await getWithToken(ME, unsigned));
    });

    it('answers 401 for a token signed with the right secret but another algorithm', async () => {
      const claims = claimsOf(token);
      const hs512 = jwt.sign(claims, SECRET, { algorithm: 'HS512' });

      expectUnauthorized(await getWithToken(ME, hs512));
    });

    it('gives a missing, an expired and a tampered token the same answer', async () => {
      const missing = await request(app).get(ME);
      const tampered = await getWithToken(ME, `${token}x`);
      clockMs = START_MS + TTL_SECONDS * 1000;
      const expired = await getWithToken(ME, token);

      expect(expired.body).toEqual(missing.body);
      expect(tampered.body).toEqual(missing.body);
    });

    it('answers 401 when the account of a still valid token no longer exists', async () => {
      await prisma.user.delete({ where: { username: ADA.username } });

      const response = await getWithToken(ME, token);

      expect(response.status).toBe(401);
      expect(response.type).toBe('application/problem+json');
    });
  });

  describe('TC-09 valid token returns the own profile (AC-02.4)', () => {
    it('answers 200 with id, username, email, role and creation time of the user', async () => {
      const registered = await register(ADA);
      const token = await loginToken(ADA);

      const response = await getWithToken(ME, token);

      expect(response.status).toBe(200);
      expect(response.type).toBe('application/json');
      const body = response.body as Record<string, unknown>;
      expect(Object.keys(body).sort()).toEqual(['createdAt', 'email', 'id', 'role', 'username']);
      expect(body).toEqual({
        id: registered.id,
        username: 'ada',
        email: 'ada@example.com',
        role: 'learner',
        createdAt: registered.createdAt,
      });
    });

    it('matches the stored account and returns no password or hash', async () => {
      await register(ADA);
      const token = await loginToken(ADA);
      const stored = await prisma.user.findUniqueOrThrow({ where: { username: ADA.username } });

      const response = await getWithToken(ME, token);

      expect(response.body).toMatchObject({
        id: stored.id,
        createdAt: stored.createdAt.toISOString(),
      });
      expect(response.body).not.toHaveProperty('passwordHash');
      expect(response.text).not.toContain(ADA.password);
      expect(response.text).not.toContain(stored.passwordHash);
    });

    it('gives each user the own profile, never the one of another user', async () => {
      const ada = await register(ADA);
      const grace = await register(GRACE);
      const adaToken = await loginToken(ADA);
      const graceToken = await loginToken(GRACE);

      const adaProfile = await getWithToken(ME, adaToken).expect(200);
      const graceProfile = await getWithToken(ME, graceToken).expect(200);

      expect(adaProfile.body).toEqual(ada);
      expect(graceProfile.body).toEqual(grace);
    });

    it('accepts the Bearer scheme in any letter case', async () => {
      await register(ADA);
      const token = await loginToken(ADA);

      await request(app).get(ME).set('Authorization', `bearer ${token}`).expect(200);
    });

    it('accepts the token for the whole 60 minutes', async () => {
      await register(ADA);
      const token = await loginToken(ADA);

      clockMs = START_MS + 59 * 60 * 1000;

      await getWithToken(ME, token).expect(200);
    });
  });
});
