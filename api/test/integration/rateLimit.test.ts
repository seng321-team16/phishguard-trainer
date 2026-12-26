import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { PrismaClient } from '@prisma/client';
import { Router, type Express } from 'express';
import request from 'supertest';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../../src/app.js';
import { createUserRepository } from '../../src/repositories/userRepository.js';
import { createAuthRouter } from '../../src/routes/auth.js';
import { createAuthService, type AuthService } from '../../src/services/authService.js';
import { createTokenService } from '../../src/services/tokenService.js';

/**
 * Login rate limit (US-04, D-02, NFR-22) through the real pipeline: contract validator →
 * rate limiter → controller → service → repository → PostgreSQL. Covers TC-15 … TC-18 of
 * `docs/qa/Test-Plan.md` (AC-04.1 … AC-04.4). TC-19 (AC-04.5, registration limit) is the
 * Should part of the story: FR-16 is not built, so it is listed as a todo only.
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
 * tables too. This file therefore works in its own PostgreSQL schema (`rate_limit_test`) of
 * the test database, migrated like the real one, and empties its tables before every test.
 * Every test also builds a new app, and with it new rate-limit counters.
 *
 * Time: the 60-second window is never waited for. Only `Date` is replaced by a controlled
 * clock (test plan, section on time), which the tests move forward; timers stay real, so
 * the database driver and Supertest work as usual.
 *
 * Configuration: the limit is read from `LOGIN_RATE_LIMIT_PER_MINUTE` exactly like at
 * start-up. The variable is removed before every test (default 5) and set by TC-18.
 */

const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL;
const API_DIR = fileURLToPath(new URL('../..', import.meta.url));
const SCHEMA = 'rate_limit_test';

const REGISTER = '/api/v1/auth/register';
const LOGIN = '/api/v1/auth/login';

const SECRET = 'integration-test-secret-not-used-anywhere-else';
/** Where the controlled clock starts in every test. */
const START_MS = Date.parse('2026-12-01T09:00:00.000Z');
/** The fixed window of D-02. */
const WINDOW_MS = 60_000;
/** Default of `LOGIN_RATE_LIMIT_PER_MINUTE`. */
const DEFAULT_LIMIT = 5;

const WRONG_PASSWORD = 'Wrong-Password-12345';
const ADA = { username: 'ada', email: 'ada@example.com', password: 'Correct-Horse-Battery-42' };
const GRACE = { username: 'grace', email: 'grace@example.org', password: 'Another-Long-Passw0rd' };

/** Two client addresses from the documentation ranges, sent by the one trusted proxy. */
const ADDRESS_A = '203.0.113.7';
const ADDRESS_B = '198.51.100.9';

/** The test database URL with this file's own schema. */
function schemaUrl(databaseUrl: string): string {
  const url = new URL(databaseUrl);
  url.searchParams.set('schema', SCHEMA);
  return url.toString();
}

describe.skipIf(!TEST_DATABASE_URL)('Login rate limit on the test database (US-04)', () => {
  let prisma: PrismaClient;
  let authService: AuthService;
  let app: Express;

  /** A new app with new counters; the limit comes from the environment as it is right now. */
  function buildApp(): Express {
    const router = Router();
    router.use(createAuthRouter(authService));
    return createApp({ router, logger: { error: vi.fn() }, validateResponses: true });
  }

  function login(username: string, password: string, address: string = ADDRESS_A) {
    return request(app).post(LOGIN).set('X-Forwarded-For', address).send({ username, password });
  }

  /** Sends `count` failed logins one after the other and expects 401 for each of them. */
  async function failLogins(count: number, username: string, address: string = ADDRESS_A) {
    for (let attempt = 1; attempt <= count; attempt += 1) {
      const response = await login(username, WRONG_PASSWORD, address);
      expect(response.status, `failed attempt ${attempt} of ${count}`).toBe(401);
    }
  }

  /** The 429 answer of D-02; returns the seconds of `Retry-After`. */
  function expectRateLimited(response: request.Response): number {
    expect(response.status).toBe(429);
    expect(response.type).toBe('application/problem+json');
    expect(response.body).toMatchObject({ title: 'Too Many Requests', status: 429 });
    expect(response.body).not.toHaveProperty('accessToken');

    const header: unknown = response.headers['retry-after'];
    // Whole seconds, never an HTTP date (contract) and from 1 to 60 (D-02).
    expect(header).toMatch(/^\d+$/);
    const seconds = Number(header);
    expect(seconds).toBeGreaterThanOrEqual(1);
    expect(seconds).toBeLessThanOrEqual(60);
    return seconds;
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

    vi.useFakeTimers({ toFake: ['Date'], now: START_MS });
    // The default limit, whatever the shell of the developer or the CI job has set.
    vi.stubEnv('LOGIN_RATE_LIMIT_PER_MINUTE', undefined);

    const tokens = createTokenService({ secret: SECRET, now: () => Date.now() });
    authService = createAuthService({ users: createUserRepository(prisma), tokens });
    app = buildApp();

    await request(app).post(REGISTER).send(ADA).expect(201);
    await request(app).post(REGISTER).send(GRACE).expect(201);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.useRealTimers();
  });

  afterAll(async () => {
    await prisma.$executeRawUnsafe(`DROP SCHEMA IF EXISTS "${SCHEMA}" CASCADE`);
    await prisma.$disconnect();
  });

  describe('TC-15 five failed logins get 401, the sixth gets 429 with Retry-After (AC-04.1, D-02)', () => {
    it('answers each of the first 5 failed logins with a 401 problem and no Retry-After', async () => {
      for (let attempt = 1; attempt <= DEFAULT_LIMIT; attempt += 1) {
        const response = await login(ADA.username, WRONG_PASSWORD);

        expect(response.status, `attempt ${attempt}`).toBe(401);
        expect(response.type).toBe('application/problem+json');
        expect(response.body).toMatchObject({ title: 'Unauthorized', status: 401 });
        expect(response.headers).not.toHaveProperty('retry-after');
      }
    });

    it('answers the 6th attempt in the window with a 429 problem and Retry-After', async () => {
      await failLogins(DEFAULT_LIMIT, ADA.username);

      const sixth = await login(ADA.username, WRONG_PASSWORD);

      // The clock has not moved: the whole window is left.
      expect(expectRateLimited(sixth)).toBe(60);
    });

    it('answers every further attempt in the window with 429 and the time that is left', async () => {
      await failLogins(DEFAULT_LIMIT, ADA.username);
      expectRateLimited(await login(ADA.username, WRONG_PASSWORD));

      vi.setSystemTime(START_MS + 15_500);
      expect(expectRateLimited(await login(ADA.username, WRONG_PASSWORD))).toBe(45);

      vi.setSystemTime(START_MS + 30_000);
      expect(expectRateLimited(await login(ADA.username, WRONG_PASSWORD))).toBe(30);

      vi.setSystemTime(START_MS + WINDOW_MS - 1);
      expect(expectRateLimited(await login(ADA.username, WRONG_PASSWORD))).toBe(1);
    });

    it('refuses the right password too while the pair is limited, and issues no token', async () => {
      await failLogins(DEFAULT_LIMIT, ADA.username);

      const response = await login(ADA.username, ADA.password);

      expectRateLimited(response);
      expect(response.text).not.toContain(ADA.password);
    });

    it('counts failed logins for an unknown username like any other', async () => {
      await failLogins(DEFAULT_LIMIT, 'nobody');

      expectRateLimited(await login('nobody', WRONG_PASSWORD));
    });

    it('gives a limited unknown user and a limited account the same answer', async () => {
      await failLogins(DEFAULT_LIMIT, ADA.username);
      await failLogins(DEFAULT_LIMIT, 'nobody');

      const known = await login(ADA.username, WRONG_PASSWORD);
      const unknown = await login('nobody', WRONG_PASSWORD);

      expectRateLimited(known);
      expect(unknown.status).toBe(known.status);
      expect(unknown.body).toEqual(known.body);
      expect(unknown.headers['retry-after']).toBe(known.headers['retry-after']);
    });

    it('does not count a successful login', async () => {
      await failLogins(DEFAULT_LIMIT - 1, ADA.username);

      // More successful logins than the limit: none of them is counted or refused.
      for (let attempt = 1; attempt <= DEFAULT_LIMIT + 1; attempt += 1) {
        const response = await login(ADA.username, ADA.password);
        expect(response.status, `successful login ${attempt}`).toBe(200);
        expect(response.body).toHaveProperty('accessToken');
      }

      // Still only 4 failures counted: the 5th failure is answered normally.
      await failLogins(1, ADA.username);
      expectRateLimited(await login(ADA.username, WRONG_PASSWORD));
    });

    it('does not reset the counter with a successful login', async () => {
      await failLogins(3, ADA.username);
      const success = await login(ADA.username, ADA.password);
      expect(success.status).toBe(200);
      await failLogins(2, ADA.username);

      // 3 + 2 failures: a reset by the successful login would give 401 here.
      expectRateLimited(await login(ADA.username, WRONG_PASSWORD));
    });

    it('never limits a user who only logs in successfully', async () => {
      for (let attempt = 1; attempt <= DEFAULT_LIMIT * 2; attempt += 1) {
        const response = await login(ADA.username, ADA.password);

        // Vitest assertions (not Supertest's `.expect(200)`), so that the check is in the
        // test body where a reader and the static analysis see it (Sonar rule S2699).
        expect(response.status, `successful login ${attempt}`).toBe(200);
        expect(response.body).toHaveProperty('accessToken');
        expect(response.headers).not.toHaveProperty('retry-after');
      }
    });

    it('does not count requests the contract validator refuses with 400', async () => {
      for (let attempt = 1; attempt <= DEFAULT_LIMIT + 1; attempt += 1) {
        await request(app)
          .post(LOGIN)
          .set('X-Forwarded-For', ADDRESS_A)
          .send({ username: ADA.username })
          .expect(400);
      }

      // The counter is still empty: 5 failed logins are answered normally.
      await failLogins(DEFAULT_LIMIT, ADA.username);
      expectRateLimited(await login(ADA.username, WRONG_PASSWORD));
    });

    it('changes nothing in the stored accounts', async () => {
      const before = await prisma.user.findMany({ orderBy: { username: 'asc' } });

      await failLogins(DEFAULT_LIMIT, ADA.username);
      expectRateLimited(await login(ADA.username, ADA.password));

      expect(await prisma.user.findMany({ orderBy: { username: 'asc' } })).toEqual(before);
    });
  });

  describe('TC-16 another username from the same address has its own counter (AC-04.2, D-02)', () => {
    beforeEach(async () => {
      await failLogins(DEFAULT_LIMIT, ADA.username);
      expectRateLimited(await login(ADA.username, WRONG_PASSWORD));
    });

    it('answers a failed login of the other username normally with 401', async () => {
      const response = await login(GRACE.username, WRONG_PASSWORD);

      expect(response.status).toBe(401);
      expect(response.headers).not.toHaveProperty('retry-after');
    });

    it('answers a successful login of the other username normally with 200', async () => {
      const response = await login(GRACE.username, GRACE.password);

      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('accessToken');
    });

    it('gives the other username its own full limit of 5 failures', async () => {
      await failLogins(DEFAULT_LIMIT, GRACE.username);

      expectRateLimited(await login(GRACE.username, WRONG_PASSWORD));
    });

    it('keeps the first pair limited while the other username is used', async () => {
      await login(GRACE.username, GRACE.password).expect(200);

      expectRateLimited(await login(ADA.username, ADA.password));
    });

    it('gives the same username from another address its own counter too', async () => {
      await login(ADA.username, WRONG_PASSWORD, ADDRESS_B).expect(401);
      await login(ADA.username, ADA.password, ADDRESS_B).expect(200);

      // The pair of the first address is still limited.
      expectRateLimited(await login(ADA.username, ADA.password, ADDRESS_A));
    });
  });

  describe('TC-17 after the window the next attempt counts as attempt 1 (AC-04.3, D-02)', () => {
    it('keeps the pair limited until the last millisecond of the window', async () => {
      await failLogins(DEFAULT_LIMIT, ADA.username);

      vi.setSystemTime(START_MS + WINDOW_MS - 1);

      expect(expectRateLimited(await login(ADA.username, WRONG_PASSWORD))).toBe(1);
    });

    it('answers normally again when the window has ended', async () => {
      await failLogins(DEFAULT_LIMIT, ADA.username);
      expectRateLimited(await login(ADA.username, WRONG_PASSWORD));

      vi.setSystemTime(START_MS + WINDOW_MS);

      const response = await login(ADA.username, WRONG_PASSWORD);
      expect(response.status).toBe(401);
      expect(response.headers).not.toHaveProperty('retry-after');
    });

    it('accepts the right password again when the window has ended', async () => {
      await failLogins(DEFAULT_LIMIT, ADA.username);
      expectRateLimited(await login(ADA.username, ADA.password));

      vi.setSystemTime(START_MS + WINDOW_MS);

      const response = await login(ADA.username, ADA.password);
      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('accessToken');
    });

    it('counts the first attempt after the window as attempt 1 of a new window', async () => {
      await failLogins(DEFAULT_LIMIT, ADA.username);
      expectRateLimited(await login(ADA.username, WRONG_PASSWORD));

      // The new window starts with this attempt, 10 s after the old one has ended.
      const newStart = START_MS + WINDOW_MS + 10_000;
      vi.setSystemTime(newStart);
      await failLogins(DEFAULT_LIMIT, ADA.username);

      vi.setSystemTime(newStart + 20_000);
      expect(expectRateLimited(await login(ADA.username, WRONG_PASSWORD))).toBe(40);

      vi.setSystemTime(newStart + WINDOW_MS);
      await login(ADA.username, WRONG_PASSWORD).expect(401);
    });

    it('uses a fixed window that starts with the first failed attempt, not a sliding one', async () => {
      // 5 failures, 10 s apart: at 0, 10, 20, 30 and 40 s.
      for (let attempt = 0; attempt < DEFAULT_LIMIT; attempt += 1) {
        vi.setSystemTime(START_MS + attempt * 10_000);
        await failLogins(1, ADA.username);
      }

      vi.setSystemTime(START_MS + 50_000);
      expect(expectRateLimited(await login(ADA.username, WRONG_PASSWORD))).toBe(10);

      // 60 s after the first failure, only 20 s after the last one: a sliding window
      // would still hold 5 failures here.
      vi.setSystemTime(START_MS + WINDOW_MS);
      await login(ADA.username, WRONG_PASSWORD).expect(401);
    });

    it('does not carry failures of an ended window over to the next one', async () => {
      await failLogins(DEFAULT_LIMIT - 1, ADA.username);

      vi.setSystemTime(START_MS + WINDOW_MS);

      // 4 old failures + 5 new ones: only the new ones count.
      await failLogins(DEFAULT_LIMIT, ADA.username);
      expectRateLimited(await login(ADA.username, WRONG_PASSWORD));
    });
  });

  describe('TC-18 the limit follows LOGIN_RATE_LIMIT_PER_MINUTE (AC-04.4, NFR-22)', () => {
    it('gives the first 429 on the 4th attempt when the variable is 3', async () => {
      vi.stubEnv('LOGIN_RATE_LIMIT_PER_MINUTE', '3');
      app = buildApp();

      await failLogins(3, ADA.username);

      expect(expectRateLimited(await login(ADA.username, WRONG_PASSWORD))).toBe(60);
    });

    it('gives the first 429 on the 2nd attempt when the variable is 1', async () => {
      vi.stubEnv('LOGIN_RATE_LIMIT_PER_MINUTE', '1');
      app = buildApp();

      await failLogins(1, ADA.username);

      expectRateLimited(await login(ADA.username, WRONG_PASSWORD));
    });

    it('answers more than 5 failures normally when the variable is higher (7)', async () => {
      vi.stubEnv('LOGIN_RATE_LIMIT_PER_MINUTE', '7');
      app = buildApp();

      await failLogins(7, ADA.username);

      expectRateLimited(await login(ADA.username, WRONG_PASSWORD));
    });

    it('uses the default of 5 when the variable is not set: first 429 on the 6th attempt', async () => {
      expect(process.env.LOGIN_RATE_LIMIT_PER_MINUTE).toBeUndefined();

      await failLogins(DEFAULT_LIMIT, ADA.username);

      expectRateLimited(await login(ADA.username, WRONG_PASSWORD));
    });

    it('keeps the 60-second window and one counter per pair with a changed limit', async () => {
      vi.stubEnv('LOGIN_RATE_LIMIT_PER_MINUTE', '3');
      app = buildApp();
      await failLogins(3, ADA.username);
      expectRateLimited(await login(ADA.username, WRONG_PASSWORD));

      await login(GRACE.username, WRONG_PASSWORD).expect(401);

      vi.setSystemTime(START_MS + WINDOW_MS);
      await login(ADA.username, WRONG_PASSWORD).expect(401);
    });
  });

  describe('TC-19 registration limit (AC-04.5, Should part, FR-16)', () => {
    // FR-16 is not built: `POST /auth/register` has no limiter. The test plan asks for this
    // case only when it is.
    it.todo('answers registrations above the registration limit with 429 and Retry-After');
  });
});
