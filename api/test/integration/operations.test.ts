import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { PrismaClient } from '@prisma/client';
import type { Express } from 'express';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  findOperation,
  isErrorStatus,
  parseOperationTag,
  readContractOperations,
  type HttpMethod,
} from './contractOperations.js';

/**
 * One request per operation and declared status of `api/openapi.yaml`, against the API as it
 * is shipped (T-74, US-20, NFR-02).
 *
 * The other files of this folder build their app from the router factories with test
 * services. This file starts `createApp()` with its default router (`routes/index.ts`), the
 * default services, the default token service (`JWT_SECRET`) and the default login limiter:
 * the same composition `server.ts` listens with. Only the environment points to the test
 * database. Response validation is on, so a response that breaks the contract becomes a 500
 * and fails its test.
 *
 * Every case carries an operation tag in its title, `[op:<operationId>:<status>]`. For each
 * case the test checks that
 *
 * 1. the request that was sent belongs to the tagged operation (method and path are matched
 *    against the contract),
 * 2. the answer has the tagged status,
 * 3. a success is `application/json` (or empty for 204) and an error is an RFC 9457 problem
 *    (`application/problem+json`, `status` equal to the HTTP status), and
 * 4. nothing was logged as an unexpected error.
 *
 * `operationCoverage.test.ts` reads the tags and fails when an operation of the contract has
 * no success test or no error test. The detailed behaviour of each operation (stored data,
 * ownership, scoring, audit events) is tested in the story files of this folder.
 *
 * Needs the disposable test database of the Compose `test` profile:
 *
 *   docker compose --profile test up -d db-test
 *   TEST_DATABASE_URL=postgres://phishguard_test:phishguard_test@localhost:5433/phishguard_test npm test
 *
 * Without TEST_DATABASE_URL the cases are skipped. The file works in its own PostgreSQL
 * schema (`operations_test`), because Vitest runs the test files in parallel.
 *
 * The fixtures (three accounts, four easy scenarios) are stored once. Every case creates
 * what it changes itself (its own session, its own scenario), so the cases do not depend on
 * each other or on their order.
 */

const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL;
const API_DIR = fileURLToPath(new URL('../..', import.meta.url));
const SCHEMA = 'operations_test';

const API = '/api/v1';
const SECRET = 'integration-test-secret-not-used-anywhere-else';

const OPERATIONS = readContractOperations();

const ANNA = { username: 'anna', email: 'anna@example.com', password: 'Correct-Horse-Battery-42' };
const BORIS = {
  username: 'boris',
  email: 'boris@example.org',
  password: 'Another-Long-Passw0rd-7',
};
const ADMIN = {
  username: 'root-admin',
  email: 'admin@example.com',
  password: 'Admin-Only-Passw0rd-9',
};

/** A well-formed id that no row has. */
const UNKNOWN_ID = '00000000-0000-4000-8000-000000000000';

/** The fields of the answer key; a started session must not contain them. */
const ANSWER_KEY_FIELDS = ['isPhishing', 'indicators', 'explanation'];

type Verdict = 'phishing' | 'legitimate';

interface Sent {
  method: HttpMethod;
  /** Path below the API prefix, without a query string. */
  path: string;
  response: request.Response;
}

interface StartedSession {
  id: string;
  scenarios: ({ id: string } & Record<string, unknown>)[];
}

interface OperationCase {
  /** `[op:<operationId>:<status>]`, read by operationCoverage.test.ts. */
  tag: string;
  title: string;
  /** Prepares what the case needs and returns the one request the tag is about. */
  run: () => Promise<Sent>;
  /** Further checks on the answer of that request. */
  check?: (response: request.Response) => void;
}

/** The test database URL with this file's own schema. */
function schemaUrl(databaseUrl: string): string {
  const url = new URL(databaseUrl);
  url.searchParams.set('schema', SCHEMA);
  return url.toString();
}

/** A valid `ScenarioInput`; difficulty `medium`, so the easy pool of the sessions stays as it is. */
function scenarioInput(subject: string) {
  return {
    subject,
    senderName: 'Example Bank',
    senderAddress: 'service@bank.example.com',
    body: 'Please confirm your account within 24 hours.',
    displayedLinks: [{ label: 'Confirm now', target: 'http://login.bank.example.test/confirm' }],
    isPhishing: true,
    indicators: ['urgent_language', 'suspicious_link'],
    difficulty: 'medium',
    explanation: 'The link does not lead to the domain of the bank.',
  };
}

function bodyOf<T>(response: request.Response): T {
  return response.body as T;
}

/** The 400 names the request field that broke the contract in `errors[]`. */
function expectErrorField(response: request.Response, field: string): void {
  expect(bodyOf<{ errors: { field: string }[] }>(response).errors).toEqual(
    expect.arrayContaining([expect.objectContaining({ field })]),
  );
}

describe.skipIf(!TEST_DATABASE_URL)(
  'Every operation of the contract on the shipped app and the test database (US-20)',
  () => {
    let prisma: PrismaClient;
    let app: Express;
    const logger = { error: vi.fn() };
    const savedEnv = { DATABASE_URL: process.env.DATABASE_URL, JWT_SECRET: process.env.JWT_SECRET };

    let annaToken: string;
    let borisToken: string;
    let adminToken: string;
    /** Ids of the four stored easy scenarios. */
    let scenarioIds: string[];

    /** Sends one request to the app and remembers what was sent. */
    async function send(
      method: HttpMethod,
      path: string,
      options: { token?: string; body?: object; query?: Record<string, string> } = {},
    ): Promise<Sent> {
      const call = request(app)[method](`${API}${path}`);
      if (options.token !== undefined) void call.set('Authorization', `Bearer ${options.token}`);
      if (options.query !== undefined) void call.query(options.query);
      const response = await (options.body === undefined ? call : call.send(options.body));
      return { method, path, response };
    }

    async function register(user: typeof ANNA): Promise<string> {
      const { response } = await send('post', '/auth/register', { body: user });
      expect(response.status).toBe(201);
      return bodyOf<{ id: string }>(response).id;
    }

    async function login(user: typeof ANNA): Promise<string> {
      const { response } = await send('post', '/auth/login', {
        body: { username: user.username, password: user.password },
      });
      expect(response.status).toBe(200);
      return bodyOf<{ accessToken: string }>(response).accessToken;
    }

    /** A new session of two easy scenarios. */
    async function startSession(token: string): Promise<StartedSession> {
      const { response } = await send('post', '/sessions', {
        token,
        body: { scenarioCount: 2, difficulty: 'easy' },
      });
      expect(response.status).toBe(201);
      return bodyOf<StartedSession>(response);
    }

    /** The right verdict for a stored scenario, read from the database. */
    async function rightVerdict(scenarioId: string): Promise<Verdict> {
      const scenario = await prisma.scenario.findUniqueOrThrow({ where: { id: scenarioId } });
      return scenario.isPhishing ? 'phishing' : 'legitimate';
    }

    async function answer(token: string | undefined, sessionId: string, scenarioId: string) {
      return send('post', `/sessions/${sessionId}/answers`, {
        token,
        body: { scenarioId, verdict: await rightVerdict(scenarioId) },
      });
    }

    function complete(token: string | undefined, sessionId: string) {
      return send('post', `/sessions/${sessionId}/complete`, { token });
    }

    /** A session of the user with every scenario answered, not completed yet. */
    async function answeredSession(token: string): Promise<StartedSession> {
      const session = await startSession(token);
      for (const scenario of session.scenarios) {
        const { response } = await answer(token, session.id, scenario.id);
        expect(response.status).toBe(200);
      }
      return session;
    }

    /** A scenario of its own for a case that changes or deletes one. */
    async function createScenario(subject: string): Promise<string> {
      const { response } = await send('post', '/admin/scenarios', {
        token: adminToken,
        body: scenarioInput(subject),
      });
      expect(response.status).toBe(201);
      return bodyOf<{ id: string }>(response).id;
    }

    const firstScenario = () => scenarioIds[0] as string;

    const CASES: OperationCase[] = [
      // ── System ────────────────────────────────────────────────────────────────────────
      {
        tag: '[op:getHealth:200]',
        title: 'the liveness probe answers without a token',
        run: () => send('get', '/health'),
        check: (response) => expect(response.body).toEqual({ status: 'ok' }),
      },
      {
        tag: '[op:getHealth:400]',
        title: 'a query parameter the contract does not know is refused',
        run: () => send('get', '/health', { query: { x: '1' } }),
        check: (response) => expectErrorField(response, 'x'),
      },

      // ── Auth ──────────────────────────────────────────────────────────────────────────
      {
        tag: '[op:registerUser:201]',
        title: 'a new account is created with the learner role',
        run: () =>
          send('post', '/auth/register', {
            body: {
              username: 'carla',
              email: 'carla@example.com',
              password: 'Carla-Long-Passw0rd-1',
            },
          }),
        check: (response) => {
          expect(response.body).toMatchObject({ username: 'carla', role: 'learner' });
          expect(response.text).not.toContain('Carla-Long-Passw0rd-1');
          expect(Object.keys(bodyOf<object>(response))).not.toContain('passwordHash');
        },
      },
      {
        tag: '[op:registerUser:400]',
        title: 'a password of 11 characters is refused and the field is named',
        run: () =>
          send('post', '/auth/register', {
            body: { username: 'dora', email: 'dora@example.com', password: 'Short-Pw-11' },
          }),
        check: (response) =>
          expect(bodyOf<{ errors: { field: string }[] }>(response).errors).toEqual(
            expect.arrayContaining([expect.objectContaining({ field: 'password' })]),
          ),
      },
      {
        tag: '[op:registerUser:409]',
        title: 'a username that is taken is refused',
        run: () =>
          send('post', '/auth/register', { body: { ...ANNA, email: 'anna-again@example.com' } }),
      },
      {
        tag: '[op:login:200]',
        title: 'the right password gives a bearer token',
        run: () =>
          send('post', '/auth/login', {
            body: { username: ANNA.username, password: ANNA.password },
          }),
        check: (response) => {
          expect(response.body).toMatchObject({ tokenType: 'Bearer', expiresIn: 3600 });
          expect(typeof bodyOf<{ accessToken: unknown }>(response).accessToken).toBe('string');
        },
      },
      {
        tag: '[op:login:400]',
        title: 'a login without a password is refused',
        run: () => send('post', '/auth/login', { body: { username: ANNA.username } }),
      },
      {
        tag: '[op:login:401]',
        title: 'a wrong password is refused',
        run: () =>
          send('post', '/auth/login', {
            body: { username: BORIS.username, password: 'Not-The-Right-Passw0rd' },
          }),
      },
      {
        tag: '[op:login:429]',
        title: 'the sixth failed login of one username in a minute is limited',
        run: async () => {
          // Its own username: the counter is per address and username (D-02), so no other
          // case of this file is slowed down.
          const guess = { username: 'guessed-name', password: 'Not-The-Right-Passw0rd' };
          for (let attempt = 1; attempt <= 5; attempt += 1) {
            const { response } = await send('post', '/auth/login', { body: guess });
            expect(response.status, `attempt ${attempt}`).toBe(401);
          }
          return send('post', '/auth/login', { body: guess });
        },
      },
      {
        tag: '[op:getCurrentUser:200]',
        title: 'a valid token gives the own profile',
        run: () => send('get', '/me', { token: annaToken }),
        check: (response) =>
          expect(response.body).toMatchObject({ username: ANNA.username, role: 'learner' }),
      },
      {
        tag: '[op:getCurrentUser:400]',
        title: 'a query parameter the contract does not know is refused',
        run: () => send('get', '/me', { token: annaToken, query: { x: '1' } }),
        check: (response) => expectErrorField(response, 'x'),
      },
      {
        tag: '[op:getCurrentUser:401]',
        title: 'no token, no profile',
        run: () => send('get', '/me'),
      },

      // ── Training ──────────────────────────────────────────────────────────────────────
      {
        tag: '[op:startSession:201]',
        title: 'a session starts with the requested scenarios and without the answer key',
        run: () =>
          send('post', '/sessions', {
            token: annaToken,
            body: { scenarioCount: 2, difficulty: 'easy' },
          }),
        check: (response) => {
          const session = bodyOf<StartedSession>(response);
          expect(session.scenarios).toHaveLength(2);
          for (const scenario of session.scenarios) {
            for (const field of ANSWER_KEY_FIELDS) expect(scenario).not.toHaveProperty(field);
          }
        },
      },
      {
        tag: '[op:startSession:400]',
        title: 'a scenario count of 0 is refused',
        run: () => send('post', '/sessions', { token: annaToken, body: { scenarioCount: 0 } }),
      },
      {
        tag: '[op:startSession:401]',
        title: 'no token, no session',
        run: () => send('post', '/sessions', { body: { scenarioCount: 2 } }),
      },
      {
        tag: '[op:startSession:422]',
        title: 'more scenarios than the pool holds is refused',
        // No hard scenario is stored in this file.
        run: () =>
          send('post', '/sessions', {
            token: annaToken,
            body: { scenarioCount: 1, difficulty: 'hard' },
          }),
      },
      {
        tag: '[op:submitAnswer:200]',
        title: 'a verdict on an open scenario gives the feedback',
        run: async () => {
          const session = await startSession(annaToken);
          return answer(annaToken, session.id, session.scenarios[0]?.id as string);
        },
        check: (response) => {
          expect(response.body).toMatchObject({ correct: true, pointsAwarded: 1 });
          expect(typeof bodyOf<{ explanation: unknown }>(response).explanation).toBe('string');
        },
      },
      {
        tag: '[op:submitAnswer:400]',
        title: 'a verdict outside the two allowed values is refused',
        run: async () => {
          const session = await startSession(annaToken);
          return send('post', `/sessions/${session.id}/answers`, {
            token: annaToken,
            body: { scenarioId: session.scenarios[0]?.id, verdict: 'maybe' },
          });
        },
      },
      {
        tag: '[op:submitAnswer:401]',
        title: 'no token, no answer',
        run: async () => {
          const session = await startSession(annaToken);
          return answer(undefined, session.id, session.scenarios[0]?.id as string);
        },
      },
      {
        tag: '[op:submitAnswer:403]',
        title: "a verdict on another user's session is refused",
        run: async () => {
          const session = await startSession(annaToken);
          return answer(borisToken, session.id, session.scenarios[0]?.id as string);
        },
      },
      {
        tag: '[op:submitAnswer:404]',
        title: 'a verdict on an unknown session is refused',
        run: () => answer(annaToken, UNKNOWN_ID, firstScenario()),
      },
      {
        tag: '[op:submitAnswer:409]',
        title: 'a second verdict for the same scenario is refused',
        run: async () => {
          const session = await startSession(annaToken);
          const scenarioId = session.scenarios[0]?.id as string;
          const first = await answer(annaToken, session.id, scenarioId);
          expect(first.response.status).toBe(200);
          return answer(annaToken, session.id, scenarioId);
        },
      },
      {
        tag: '[op:completeSession:200]',
        title: 'a fully answered session is completed with its score',
        run: async () => {
          const session = await answeredSession(annaToken);
          return complete(annaToken, session.id);
        },
        check: (response) =>
          expect(response.body).toMatchObject({ totalScenarios: 2, correctCount: 2, score: 100 }),
      },
      {
        tag: '[op:completeSession:400]',
        title: 'a session id that is not a UUID is refused',
        run: () => complete(annaToken, 'nope'),
        check: (response) => expectErrorField(response, 'sessionId'),
      },
      {
        tag: '[op:completeSession:401]',
        title: 'no token, no completion',
        run: async () => {
          const session = await answeredSession(annaToken);
          return complete(undefined, session.id);
        },
      },
      {
        tag: '[op:completeSession:403]',
        title: "another user's session cannot be completed",
        run: async () => {
          const session = await answeredSession(annaToken);
          return complete(borisToken, session.id);
        },
      },
      {
        tag: '[op:completeSession:404]',
        title: 'an unknown session cannot be completed',
        run: () => complete(annaToken, UNKNOWN_ID),
      },
      {
        tag: '[op:completeSession:409]',
        title: 'a completed session cannot be completed again',
        run: async () => {
          const session = await answeredSession(annaToken);
          const first = await complete(annaToken, session.id);
          expect(first.response.status).toBe(200);
          return complete(annaToken, session.id);
        },
      },

      // ── Results ───────────────────────────────────────────────────────────────────────
      {
        tag: '[op:listMyResults:200]',
        title: 'the history lists the own completed sessions, newest first',
        run: async () => {
          for (let round = 1; round <= 2; round += 1) {
            const session = await answeredSession(borisToken);
            expect((await complete(borisToken, session.id)).response.status).toBe(200);
          }
          return send('get', '/me/results', { token: borisToken, query: { limit: '1' } });
        },
        check: (response) => {
          const page = bodyOf<{ items: { score: number }[]; total: number }>(response);
          // Only this case completes sessions of Boris: two, of which the page holds one.
          expect(page.total).toBe(2);
          expect(page.items).toHaveLength(1);
          expect(page.items[0]).toMatchObject({ score: 100, totalScenarios: 2 });
        },
      },
      {
        tag: '[op:listMyResults:400]',
        title: 'a page size of 0 is refused',
        run: () => send('get', '/me/results', { token: annaToken, query: { limit: '0' } }),
        check: (response) => expectErrorField(response, 'limit'),
      },
      {
        tag: '[op:listMyResults:401]',
        title: 'no token, no history',
        run: () => send('get', '/me/results'),
      },

      // ── Admin ─────────────────────────────────────────────────────────────────────────
      {
        tag: '[op:adminListScenarios:200]',
        title: 'an admin lists the scenarios with the answer key',
        run: () => send('get', '/admin/scenarios', { token: adminToken, query: { limit: '100' } }),
        check: (response) => {
          const page = bodyOf<{ items: Record<string, unknown>[]; total: number }>(response);
          expect(page.total).toBeGreaterThanOrEqual(4);
          expect(page.items.map((item) => item.id)).toEqual(expect.arrayContaining(scenarioIds));
          for (const item of page.items) {
            for (const field of ANSWER_KEY_FIELDS) expect(item).toHaveProperty(field);
          }
        },
      },
      {
        tag: '[op:adminListScenarios:400]',
        title: 'a page size of 101 is refused',
        run: () => send('get', '/admin/scenarios', { token: adminToken, query: { limit: '101' } }),
        check: (response) => expectErrorField(response, 'limit'),
      },
      {
        tag: '[op:adminListScenarios:401]',
        title: 'no token, no list',
        run: () => send('get', '/admin/scenarios'),
      },
      {
        tag: '[op:adminListScenarios:403]',
        title: 'a learner cannot list the scenarios',
        run: () => send('get', '/admin/scenarios', { token: annaToken }),
      },
      {
        tag: '[op:adminCreateScenario:201]',
        title: 'an admin creates a scenario',
        run: () =>
          send('post', '/admin/scenarios', {
            token: adminToken,
            body: scenarioInput('Created by the create case'),
          }),
        check: (response) => {
          expect(response.body).toMatchObject(scenarioInput('Created by the create case'));
          expect(typeof bodyOf<{ id: unknown }>(response).id).toBe('string');
        },
      },
      {
        tag: '[op:adminCreateScenario:400]',
        title: 'a scenario without a subject is refused',
        run: () => {
          const { subject: _subject, ...withoutSubject } = scenarioInput('unused');
          return send('post', '/admin/scenarios', { token: adminToken, body: withoutSubject });
        },
      },
      {
        tag: '[op:adminCreateScenario:401]',
        title: 'no token, no scenario',
        run: () => send('post', '/admin/scenarios', { body: scenarioInput('Without a token') }),
      },
      {
        tag: '[op:adminCreateScenario:403]',
        title: 'a learner cannot create a scenario',
        run: () =>
          send('post', '/admin/scenarios', {
            token: annaToken,
            body: scenarioInput('By a learner'),
          }),
      },
      {
        tag: '[op:adminGetScenario:200]',
        title: 'an admin reads one scenario with the answer key',
        run: () => send('get', `/admin/scenarios/${firstScenario()}`, { token: adminToken }),
        check: (response) => {
          expect(response.body).toMatchObject({ id: firstScenario(), difficulty: 'easy' });
          for (const field of ANSWER_KEY_FIELDS) expect(response.body).toHaveProperty(field);
        },
      },
      {
        tag: '[op:adminGetScenario:400]',
        title: 'a scenario id that is not a UUID is refused',
        run: () => send('get', '/admin/scenarios/not-a-uuid', { token: adminToken }),
        check: (response) => expectErrorField(response, 'scenarioId'),
      },
      {
        tag: '[op:adminGetScenario:401]',
        title: 'no token, no scenario',
        run: () => send('get', `/admin/scenarios/${firstScenario()}`),
      },
      {
        tag: '[op:adminGetScenario:403]',
        title: 'a learner cannot read a scenario with its answer key',
        run: () => send('get', `/admin/scenarios/${firstScenario()}`, { token: annaToken }),
      },
      {
        tag: '[op:adminGetScenario:404]',
        title: 'an unknown scenario is not found',
        run: () => send('get', `/admin/scenarios/${UNKNOWN_ID}`, { token: adminToken }),
      },
      {
        tag: '[op:adminUpdateScenario:200]',
        title: 'an admin replaces a scenario',
        run: async () => {
          const id = await createScenario('Before the update');
          return send('put', `/admin/scenarios/${id}`, {
            token: adminToken,
            body: scenarioInput('After the update'),
          });
        },
        check: (response) => expect(response.body).toMatchObject({ subject: 'After the update' }),
      },
      {
        tag: '[op:adminUpdateScenario:400]',
        title: 'a replacement with an unknown difficulty is refused',
        run: async () => {
          const id = await createScenario('Stays as it is');
          return send('put', `/admin/scenarios/${id}`, {
            token: adminToken,
            body: { ...scenarioInput('Not stored'), difficulty: 'impossible' },
          });
        },
      },
      {
        tag: '[op:adminUpdateScenario:401]',
        title: 'no token, no replacement',
        run: () =>
          send('put', `/admin/scenarios/${firstScenario()}`, { body: scenarioInput('No token') }),
      },
      {
        tag: '[op:adminUpdateScenario:403]',
        title: 'a learner cannot replace a scenario',
        run: () =>
          send('put', `/admin/scenarios/${firstScenario()}`, {
            token: annaToken,
            body: scenarioInput('By a learner'),
          }),
      },
      {
        tag: '[op:adminUpdateScenario:404]',
        title: 'an unknown scenario cannot be replaced',
        run: () =>
          send('put', `/admin/scenarios/${UNKNOWN_ID}`, {
            token: adminToken,
            body: scenarioInput('Nowhere'),
          }),
      },
      {
        tag: '[op:adminDeleteScenario:204]',
        title: 'an admin deletes a scenario',
        run: async () => {
          const id = await createScenario('To be deleted');
          return send('delete', `/admin/scenarios/${id}`, { token: adminToken });
        },
      },
      {
        tag: '[op:adminDeleteScenario:400]',
        title: 'a scenario id that is not a UUID cannot be deleted',
        run: () => send('delete', '/admin/scenarios/not-a-uuid', { token: adminToken }),
        check: (response) => expectErrorField(response, 'scenarioId'),
      },
      {
        tag: '[op:adminDeleteScenario:401]',
        title: 'no token, no deletion',
        run: () => send('delete', `/admin/scenarios/${firstScenario()}`),
      },
      {
        tag: '[op:adminDeleteScenario:403]',
        title: 'a learner cannot delete a scenario',
        run: () => send('delete', `/admin/scenarios/${firstScenario()}`, { token: annaToken }),
      },
      {
        tag: '[op:adminDeleteScenario:404]',
        title: 'an unknown scenario cannot be deleted',
        run: () => send('delete', `/admin/scenarios/${UNKNOWN_ID}`, { token: adminToken }),
      },
      {
        tag: '[op:adminGetStats:200]',
        title: 'an admin reads the statistics',
        run: () => send('get', '/admin/stats', { token: adminToken }),
        check: (response) => {
          const stats = bodyOf<{ totalUsers: number; hardestScenarios: unknown[] }>(response);
          // Anna, Boris and the admin exist in every order of the cases.
          expect(stats.totalUsers).toBeGreaterThanOrEqual(3);
          expect(Array.isArray(stats.hardestScenarios)).toBe(true);
        },
      },
      {
        tag: '[op:adminGetStats:400]',
        title: 'a query parameter the contract does not know is refused',
        run: () => send('get', '/admin/stats', { token: adminToken, query: { x: '1' } }),
        check: (response) => expectErrorField(response, 'x'),
      },
      {
        tag: '[op:adminGetStats:401]',
        title: 'no token, no statistics',
        run: () => send('get', '/admin/stats'),
      },
      {
        tag: '[op:adminGetStats:403]',
        title: 'a learner cannot read the statistics',
        run: () => send('get', '/admin/stats', { token: annaToken }),
      },
    ];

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
      await prisma.$executeRawUnsafe(
        `TRUNCATE TABLE "${SCHEMA}"."answers", "${SCHEMA}"."session_items", "${SCHEMA}"."training_sessions", "${SCHEMA}"."audit_events", "${SCHEMA}"."scenarios", "${SCHEMA}"."users" CASCADE`,
      );

      // The default services read these two variables on their first request, like the
      // running API reads them from `.env`. Nothing else of the app is replaced.
      process.env.DATABASE_URL = url;
      process.env.JWT_SECRET = SECRET;
      // Imported here, after the environment is set: `routes/index.ts` builds the default
      // routers (and the login limiter) while it is loaded.
      const { createApp } = await import('../../src/app.js');
      app = createApp({ logger, validateResponses: true });

      await register(ANNA);
      await register(BORIS);
      // The admin: registered like everyone, role set in the database, then logged in.
      const adminId = await register(ADMIN);
      await prisma.user.update({ where: { id: adminId }, data: { role: 'admin' } });
      annaToken = await login(ANNA);
      borisToken = await login(BORIS);
      adminToken = await login(ADMIN);

      scenarioIds = [];
      for (const [index, subject] of ['One', 'Two', 'Three', 'Four'].entries()) {
        const isPhishing = index % 2 === 0;
        const scenario = await prisma.scenario.create({
          data: {
            subject: `Easy scenario ${subject}`,
            senderName: 'Example Shop',
            senderAddress: 'orders@shop.example.org',
            body: 'Your order is on its way.',
            displayedLinks: [],
            isPhishing,
            indicators: isPhishing ? ['sender_domain_mismatch'] : [],
            difficulty: 'easy',
            explanation: 'Compare the sender address with the name of the shop.',
            createdById: adminId,
          },
        });
        scenarioIds.push(scenario.id);
      }
    }, 120_000);

    beforeEach(() => {
      logger.error.mockClear();
    });

    afterAll(async () => {
      await prisma.$executeRawUnsafe(`DROP SCHEMA IF EXISTS "${SCHEMA}" CASCADE`);
      await prisma.$disconnect();
      if (savedEnv.DATABASE_URL === undefined) delete process.env.DATABASE_URL;
      else process.env.DATABASE_URL = savedEnv.DATABASE_URL;
      if (savedEnv.JWT_SECRET === undefined) delete process.env.JWT_SECRET;
      else process.env.JWT_SECRET = savedEnv.JWT_SECRET;
    });

    // `%s` prints the whole title; `$tag $title` would quote and shorten it in the reports.
    const named = CASES.map((testCase) => [`${testCase.tag} ${testCase.title}`, testCase] as const);

    it.each(named)('%s', async (_name, { tag, run, check }) => {
      const { operationId, status } = parseOperationTag(tag);

      const sent = await run();
      const { response } = sent;

      // 1. The request is one of the tagged operation, by the method and path of the contract.
      expect(findOperation(OPERATIONS, sent.method, sent.path)?.operationId).toBe(operationId);
      // 2. The tagged status.
      expect(response.status).toBe(status);
      // 3. The media type of the contract.
      if (isErrorStatus(String(status))) {
        expect(response.type).toBe('application/problem+json');
        expect(response.body).toMatchObject({ status, title: expect.any(String) as string });
        if (status === 400) {
          expect(bodyOf<{ errors?: unknown[] }>(response).errors?.length).toBeGreaterThan(0);
        }
        if (status === 429) {
          const retryAfter = Number(response.headers['retry-after']);
          expect(Number.isInteger(retryAfter)).toBe(true);
          expect(retryAfter).toBeGreaterThanOrEqual(1);
          expect(retryAfter).toBeLessThanOrEqual(60);
        }
      } else if (status === 204) {
        expect(response.text).toBe('');
      } else {
        expect(response.type).toBe('application/json');
      }
      check?.(response);
      // 4. No unexpected error: a response that breaks the contract would be logged here.
      expect(logger.error).not.toHaveBeenCalled();
    });

    it('tags every case with a different operation and status', () => {
      const tags = CASES.map((testCase) => testCase.tag);

      expect(new Set(tags).size).toBe(tags.length);
    });
  },
);
