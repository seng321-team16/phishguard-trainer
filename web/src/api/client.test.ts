import { afterEach, describe, expect, it, vi } from 'vitest';
import { jsonResponse, problemResponse } from '../test/helpers';
import { createApiClient } from './client';
import { ApiError, isApiError, parseProblem } from './problem';

/** `fetch` answers with a response, or rejects with anything that is not a response. */
function stubFetch(outcome: unknown) {
  const fetchMock = vi.fn(async (_input: RequestInfo | URL, _init?: RequestInit) => {
    if (outcome instanceof Response) return outcome;
    throw outcome;
  });
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

function headersOf(fetchMock: ReturnType<typeof stubFetch>): Record<string, string> {
  return fetchMock.mock.calls[0]?.[1]?.headers as Record<string, string>;
}

/** Runs a request that must fail and returns the `ApiError` it rejects with. */
async function failure(promise: Promise<unknown>): Promise<ApiError> {
  const error: unknown = await promise.then(
    () => undefined,
    (reason: unknown) => reason,
  );
  if (!isApiError(error)) throw new Error('Expected the request to reject with an ApiError');
  return error;
}

describe('API client', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  describe('requests', () => {
    it('adds the bearer token to a protected operation', async () => {
      const fetchMock = stubFetch(jsonResponse({ items: [], total: 0 }));
      const client = createApiClient({ getToken: () => 'token-123' });

      const result = await client.request('listMyResults', { query: { limit: 20, offset: 40 } });

      expect(result).toEqual({ items: [], total: 0 });
      expect(fetchMock).toHaveBeenCalledTimes(1);
      expect(fetchMock.mock.calls[0]?.[0]).toBe('/api/v1/me/results?limit=20&offset=40');
      expect(fetchMock.mock.calls[0]?.[1]?.method).toBe('GET');
      expect(headersOf(fetchMock).Authorization).toBe('Bearer token-123');
    });

    it('sends no Authorization header for a visitor', async () => {
      const fetchMock = stubFetch(jsonResponse({ items: [], total: 0 }));
      const client = createApiClient({ getToken: () => null });

      await client.request('listMyResults');

      expect(headersOf(fetchMock)).not.toHaveProperty('Authorization');
    });

    it('never sends the token to the public operations', async () => {
      const fetchMock = stubFetch(
        jsonResponse({ accessToken: 'new', tokenType: 'Bearer', expiresIn: 3600 }),
      );
      const client = createApiClient({ getToken: () => 'old-token' });

      await client.request('login', { body: { username: 'selin.kaya', password: 'secret' } });

      expect(headersOf(fetchMock)).not.toHaveProperty('Authorization');
    });

    it('fills path parameters and sends the body as JSON', async () => {
      const fetchMock = stubFetch(
        jsonResponse({
          correct: true,
          correctVerdict: 'phishing',
          explanation: 'x',
          pointsAwarded: 1,
        }),
      );
      const client = createApiClient({ getToken: () => 'token-123' });
      const body = { scenarioId: 'scenario-1', verdict: 'phishing' } as const;

      const feedback = await client.request('submitAnswer', {
        path: { sessionId: 'a/b' },
        body,
      });

      expect(feedback.correct).toBe(true);
      expect(fetchMock.mock.calls[0]?.[0]).toBe('/api/v1/sessions/a%2Fb/answers');
      expect(fetchMock.mock.calls[0]?.[1]?.method).toBe('POST');
      expect(fetchMock.mock.calls[0]?.[1]?.body).toBe(JSON.stringify(body));
      expect(headersOf(fetchMock)['Content-Type']).toBe('application/json');
    });

    it('never puts the token into the URL', async () => {
      const fetchMock = stubFetch(jsonResponse({ items: [], total: 0 }));
      const client = createApiClient({ getToken: () => 'token-123' });

      await client.request('adminListScenarios', { query: { limit: 5 } });

      expect(String(fetchMock.mock.calls[0]?.[0])).not.toContain('token-123');
    });

    it('resolves with undefined for 204 No Content', async () => {
      stubFetch(new Response(null, { status: 204 }));
      const client = createApiClient({ getToken: () => 'token-123' });

      await expect(
        client.request('adminDeleteScenario', { path: { scenarioId: 'scenario-1' } }),
      ).resolves.toBeUndefined();
    });
  });

  describe('error parsing', () => {
    it('turns a problem+json answer into a typed ApiError', async () => {
      stubFetch(
        problemResponse(409, 'Conflict', { detail: 'Username or email is already in use' }),
      );
      const client = createApiClient({ getToken: () => null });

      const error = await failure(
        client.request('registerUser', {
          body: { username: 'selin.kaya', email: 'selin.kaya@example.com', password: 'x' },
        }),
      );

      expect(error).toBeInstanceOf(ApiError);
      expect(error.status).toBe(409);
      expect(error.title).toBe('Conflict');
      expect(error.detail).toBe('Username or email is already in use');
      expect(error.fieldErrors).toEqual([]);
      expect(error.isNetworkError).toBe(false);
    });

    it('reads the field errors of a 400 answer and drops malformed entries (D-12)', async () => {
      stubFetch(
        problemResponse(400, 'Bad Request', {
          errors: [
            { field: 'password', message: 'must be at least 12 characters' },
            { field: 'email' },
            'not an object',
          ],
        }),
      );
      const client = createApiClient({ getToken: () => null });

      const error = await failure(
        client.request('registerUser', {
          body: { username: 'selin.kaya', email: 'nope', password: 'short' },
        }),
      );

      expect(error.status).toBe(400);
      expect(error.fieldErrors).toEqual([
        { field: 'password', message: 'must be at least 12 characters' },
      ]);
    });

    it('reads the seconds of Retry-After from a 429 answer', async () => {
      stubFetch(problemResponse(429, 'Too Many Requests', {}, { 'Retry-After': '42' }));
      const client = createApiClient({ getToken: () => null });

      const error = await failure(
        client.request('login', { body: { username: 'selin.kaya', password: 'wrong' } }),
      );

      expect(error.status).toBe(429);
      expect(error.retryAfterSeconds).toBe(42);
    });

    it('ignores a Retry-After header that is not a whole number of seconds', async () => {
      const error = await parseProblem(
        problemResponse(
          429,
          'Too Many Requests',
          {},
          { 'Retry-After': 'Wed, 21 Oct 2026 07:28:00 GMT' },
        ),
      );

      expect(error.retryAfterSeconds).toBeUndefined();
    });

    it('still gives an ApiError when the error body is not JSON', async () => {
      stubFetch(
        new Response('<html>Bad Gateway</html>', {
          status: 502,
          statusText: 'Bad Gateway',
          headers: { 'Content-Type': 'text/html' },
        }),
      );
      const client = createApiClient({ getToken: () => 'token-123' });

      const error = await failure(client.request('adminGetStats'));

      expect(error.status).toBe(502);
      expect(error.title).toBe('Bad Gateway');
      expect(error.detail).toBeUndefined();
    });

    it('reports a request without an answer as a network error', async () => {
      stubFetch(new TypeError('Failed to fetch'));
      const client = createApiClient({ getToken: () => 'token-123' });

      const error = await failure(client.request('adminGetStats'));

      expect(error.status).toBe(0);
      expect(error.isNetworkError).toBe(true);
    });

    it('passes a cancelled request on unchanged', async () => {
      const abort = new DOMException('The operation was aborted.', 'AbortError');
      stubFetch(abort);
      const client = createApiClient({ getToken: () => 'token-123' });

      await expect(client.request('adminGetStats')).rejects.toBe(abort);
    });
  });

  describe('401 and 403', () => {
    it('reports a 401 of a protected operation as an ended session', async () => {
      stubFetch(problemResponse(401, 'Unauthorized'));
      const onUnauthorized = vi.fn();
      const onForbidden = vi.fn();
      const client = createApiClient({ getToken: () => 'expired', onUnauthorized, onForbidden });

      const error = await failure(client.request('getCurrentUser'));

      expect(error.status).toBe(401);
      expect(onUnauthorized).toHaveBeenCalledTimes(1);
      expect(onForbidden).not.toHaveBeenCalled();
    });

    it('treats a 401 of login as wrong credentials, not as an ended session', async () => {
      stubFetch(problemResponse(401, 'Unauthorized', { detail: 'Invalid credentials' }));
      const onUnauthorized = vi.fn();
      const client = createApiClient({ getToken: () => null, onUnauthorized });

      const error = await failure(
        client.request('login', { body: { username: 'selin.kaya', password: 'wrong' } }),
      );

      expect(error.status).toBe(401);
      expect(onUnauthorized).not.toHaveBeenCalled();
    });

    it('reports a 403', async () => {
      stubFetch(problemResponse(403, 'Forbidden'));
      const onUnauthorized = vi.fn();
      const onForbidden = vi.fn();
      const client = createApiClient({ getToken: () => 'token-123', onUnauthorized, onForbidden });

      const error = await failure(client.request('adminGetStats'));

      expect(error.status).toBe(403);
      expect(onForbidden).toHaveBeenCalledTimes(1);
      expect(onUnauthorized).not.toHaveBeenCalled();
    });
  });
});
