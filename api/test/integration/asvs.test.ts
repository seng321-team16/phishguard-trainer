import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { PrismaClient } from '@prisma/client';
import { Router, type Express } from 'express';
import { pino } from 'pino';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { createRequireAuth } from '../../src/middleware/requireAuth.js';
import {
  createUserRepository,
  type UserRepository,
} from '../../src/repositories/userRepository.js';
import { createAuthRouter } from '../../src/routes/auth.js';
import { createMeRouter } from '../../src/routes/me.js';
import { createAuthService } from '../../src/services/authService.js';
import { createTokenService } from '../../src/services/tokenService.js';

/**
 * Checks of the security review (T-76) for the items of the OWASP ASVS 4.0.3 Level 1
 * checklist (NFR appendix A) that had no test of their own yet: the password rules V2.1.1,
 * V2.1.2, V2.1.3 and V2.1.9, the injection attempt of V5.3.4 and the token part of V7.1.1.
 * The other items are covered by the story tests of this folder; the list is in
 * `docs/final/Security-Review.md`.
 *
 * Real pipeline: contract validator → route → controller → service → repository →
 * PostgreSQL, with real Argon2id hashing. Needs the disposable test database:
 *
 *   docker compose --profile test up -d db-test
 *
 * Without TEST_DATABASE_URL the tests are skipped, like the other database tests. The file
 * works in its own PostgreSQL schema (`asvs_test`), because Vitest runs the files in parallel.
 */

const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL;
const API_DIR = fileURLToPath(new URL('../..', import.meta.url));
const SCHEMA = 'asvs_test';

const REGISTER = '/api/v1/auth/register';
const LOGIN = '/api/v1/auth/login';
const ME = '/api/v1/me';

const SECRET = 'integration-test-secret-not-used-anywhere-else';
const PASSWORD = 'Correct-Horse-Battery-42';

interface TokenBody {
  accessToken: string;
}

/** The test database URL with this file's own schema. */
function schemaUrl(databaseUrl: string): string {
  const url = new URL(databaseUrl);
  url.searchParams.set('schema', SCHEMA);
  return url.toString();
}

describe.skipIf(!TEST_DATABASE_URL)('OWASP ASVS Level 1 checks on the test database (T-76)', () => {
  let prisma: PrismaClient;
  let app: Express;
  /** Every line the application logged during the current test. */
  let logLines: string[];
  /** While true, reading a profile fails like a lost database connection (a logged 500). */
  let profileLookupFails: boolean;
  let counter = 0;

  /** A new account with the given password; the status of the registration is returned. */
  async function registerWith(password: string): Promise<{ status: number; username: string }> {
    counter += 1;
    const username = `user${counter}`;
    const response = await request(app)
      .post(REGISTER)
      .send({ username, email: `${username}@example.com`, password });
    return { status: response.status, username };
  }

  function login(username: string, password: string) {
    return request(app).post(LOGIN).send({ username, password });
  }

  beforeAll(async () => {
    const url = schemaUrl(TEST_DATABASE_URL as string);
    // Bring the schema to the current migrations, exactly like the container start-up does.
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

    profileLookupFails = false;
    const realUsers = createUserRepository(prisma);
    const users: UserRepository = {
      ...realUsers,
      findById(id) {
        if (profileLookupFails) {
          return Promise.reject(new Error('connection to the data store was lost'));
        }
        return realUsers.findById(id);
      },
    };
    const tokens = createTokenService({ secret: SECRET });
    const authService = createAuthService({ users, tokens });

    // A real pino logger that writes into memory instead of stdout: the "captured log".
    logLines = [];
    const logger = pino({ level: 'trace' }, { write: (line: string) => logLines.push(line) });

    // A new app per test also means new rate-limit counters.
    const router = Router();
    router.use(createAuthRouter(authService));
    router.use(createMeRouter(authService, createRequireAuth(tokens)));
    app = createApp({ router, logger, validateResponses: true });
  });

  afterAll(async () => {
    await prisma.$executeRawUnsafe(`DROP SCHEMA IF EXISTS "${SCHEMA}" CASCADE`);
    await prisma.$disconnect();
  });

  describe('V2.1.1 passwords have at least 12 characters', () => {
    it('refuses 11 characters with 400 and accepts 12', async () => {
      expect((await registerWith('a'.repeat(11))).status).toBe(400);
      expect((await registerWith('a'.repeat(12))).status).toBe(201);
      expect(await prisma.user.count()).toBe(1);
    });
  });

  describe('V2.1.2 long passwords are allowed, up to 128 characters', () => {
    it('accepts 64 and 128 characters, lets both log in, and refuses 129 with 400', async () => {
      for (const length of [64, 128]) {
        const password = 'p'.repeat(length);
        const { status, username } = await registerWith(password);

        expect(status).toBe(201);
        expect((await login(username, password)).status).toBe(200);
      }
      expect((await registerWith('p'.repeat(129))).status).toBe(400);
    });
  });

  describe('V2.1.3 passwords are not truncated', () => {
    // 128 different-looking characters, so a cut at any length gives another password.
    const LONG = Array.from({ length: 128 }, (_, index) =>
      String.fromCharCode(33 + (index % 90)),
    ).join('');

    it('answers 401 for the first 127 characters of a 128-character password', async () => {
      const { status, username } = await registerWith(LONG);
      expect(status).toBe(201);

      expect((await login(username, LONG.slice(0, 127))).status).toBe(401);
      expect((await login(username, LONG)).status).toBe(200);
    });

    it('answers 401 for the first 72 characters too (the limit of older hash functions)', async () => {
      const { username } = await registerWith(LONG);

      expect((await login(username, LONG.slice(0, 72))).status).toBe(401);
    });

    it('does not trim: a password with a space at the end is another password', async () => {
      const { status, username } = await registerWith(`${PASSWORD} `);
      expect(status).toBe(201);

      expect((await login(username, PASSWORD)).status).toBe(401);
      expect((await login(username, `${PASSWORD} `)).status).toBe(200);
    });
  });

  describe('V2.1.9 no rule limits the type of characters', () => {
    it.each([
      ['12 lower-case letters', 'abcdefghijkl'],
      ['12 digits', '482915730264'],
      ['spaces inside a passphrase', 'four words with spaces'],
      ['Unicode letters and an emoji', 'şifre çok güçlü 密码 🔐'],
    ])('accepts %s and logs in with it', async (_name, password) => {
      const { status, username } = await registerWith(password);

      expect(status).toBe(201);
      expect((await login(username, password)).status).toBe(200);
    });
  });

  describe('V5.3.4 input never becomes part of a database query', () => {
    const INJECTIONS = ["' OR '1'='1", "ada' --", "'; DROP TABLE users; --"];

    it.each(INJECTIONS)(
      'answers 401 for the password %s and leaves the accounts alone',
      async (text) => {
        const { username } = await registerWith(PASSWORD);

        const response = await login(username, text);

        expect(response.status).toBe(401);
        expect(response.text).not.toContain('accessToken');
        expect(await prisma.user.count()).toBe(1);
      },
    );

    it.each(INJECTIONS)('answers 401 for the username %s', async (text) => {
      await registerWith(PASSWORD);

      const response = await login(text, PASSWORD);

      expect(response.status).toBe(401);
      expect(response.type).toBe('application/problem+json');
      expect(await prisma.user.count()).toBe(1);
    });
  });

  describe('V7.1.1 a token is never logged', () => {
    it('finds the access token in no log line of a login and of a failing request that carries it', async () => {
      const { username } = await registerWith(PASSWORD);
      const loggedIn = await login(username, PASSWORD);
      const token = (loggedIn.body as TokenBody).accessToken;
      expect(loggedIn.status).toBe(200);
      expect(token.split('.')).toHaveLength(3);

      // The token works, then the same request fails inside the data store: a logged 500.
      expect((await request(app).get(ME).set('Authorization', `Bearer ${token}`)).status).toBe(200);
      profileLookupFails = true;
      const failed = await request(app).get(ME).set('Authorization', `Bearer ${token}`);
      expect(failed.status).toBe(500);

      // The log was captured: the forced 500 wrote a line.
      expect(logLines.join('')).toContain('Unhandled error');
      const [header, payload, signature] = token.split('.');
      for (const part of [token, payload, signature, PASSWORD]) {
        expect(logLines.filter((line) => line.includes(part ?? token))).toEqual([]);
      }
      // The header part alone is the same for every HS256 token; it is checked with the rest.
      expect(header).toBeTruthy();
      expect(failed.text).not.toContain(token);
    });
  });
});
