import type { operations } from '@phishguard/contract';
import { networkError, parseProblem } from './problem';

/** Same origin: Vite proxies `/api` in development, nginx does in Compose. */
export const API_BASE_URL = '/api/v1';

export type OperationId = keyof operations;

type HttpMethod = 'GET' | 'POST' | 'PUT' | 'DELETE';

interface OperationInfo {
  method: HttpMethod;
  path: string;
  /** No bearer token is sent, and a 401 is an answer of the operation, not an expired session. */
  public?: true;
}

/** Method and path of every `operationId` of `api/openapi.yaml`. */
const OPERATIONS = {
  getHealth: { method: 'GET', path: '/health', public: true },
  registerUser: { method: 'POST', path: '/auth/register', public: true },
  login: { method: 'POST', path: '/auth/login', public: true },
  getCurrentUser: { method: 'GET', path: '/me' },
  startSession: { method: 'POST', path: '/sessions' },
  submitAnswer: { method: 'POST', path: '/sessions/{sessionId}/answers' },
  completeSession: { method: 'POST', path: '/sessions/{sessionId}/complete' },
  listMyResults: { method: 'GET', path: '/me/results' },
  adminListScenarios: { method: 'GET', path: '/admin/scenarios' },
  adminCreateScenario: { method: 'POST', path: '/admin/scenarios' },
  adminGetScenario: { method: 'GET', path: '/admin/scenarios/{scenarioId}' },
  adminUpdateScenario: { method: 'PUT', path: '/admin/scenarios/{scenarioId}' },
  adminDeleteScenario: { method: 'DELETE', path: '/admin/scenarios/{scenarioId}' },
  adminGetStats: { method: 'GET', path: '/admin/stats' },
} as const satisfies Record<OperationId, OperationInfo>;

/* ---------- Types derived from the contract ---------- */

type Params<O extends OperationId> = operations[O]['parameters'];
type RequestBody<O extends OperationId> = operations[O]['requestBody'];
type Responses<O extends OperationId> = operations[O]['responses'];
type JsonOf<T> = T extends { content: { 'application/json': infer B } } ? B : never;

type PathPart<O extends OperationId> = [Params<O>['path']] extends [undefined]
  ? { path?: never }
  : { path: NonNullable<Params<O>['path']> };

type QueryPart<O extends OperationId> = [Params<O>['query']] extends [undefined]
  ? { query?: never }
  : { query?: NonNullable<Params<O>['query']> };

type BodyPart<O extends OperationId> = [RequestBody<O>] extends [undefined]
  ? { body?: never }
  : undefined extends RequestBody<O>
    ? { body?: JsonOf<NonNullable<RequestBody<O>>> }
    : { body: JsonOf<RequestBody<O>> };

/** Path parameters, query parameters and JSON body of one operation, as the contract defines them. */
export type RequestOptions<O extends OperationId> = PathPart<O> &
  QueryPart<O> &
  BodyPart<O> & { signal?: AbortSignal };

/** The options argument may be left out when the operation needs neither a path parameter nor a body. */
type RequestArgs<O extends OperationId> =
  Partial<RequestOptions<O>> extends RequestOptions<O>
    ? [options?: RequestOptions<O>]
    : [options: RequestOptions<O>];

type SuccessStatus = 200 | 201 | 204;

/** JSON body of the success answer of one operation; `undefined` for 204. */
export type OperationResult<O extends OperationId> = {
  [S in keyof Responses<O> & SuccessStatus]: Responses<O>[S] extends {
    content: { 'application/json': infer T };
  }
    ? T
    : undefined;
}[keyof Responses<O> & SuccessStatus];

export interface ApiClient {
  /**
   * Calls one operation of the contract by its `operationId`.
   * Resolves with the JSON body; rejects with an `ApiError` for every error answer and
   * for a request that got no answer.
   */
  request<O extends OperationId>(
    operation: O,
    ...args: RequestArgs<O>
  ): Promise<OperationResult<O>>;
}

export interface ApiClientOptions {
  /** Returns the access token held in memory, or `null` for a visitor. */
  getToken: () => string | null;
  /** A protected operation answered 401: the token is missing, expired or invalid (FLOW-07). */
  onUnauthorized?: () => void;
  /** An operation answered 403: the server refused the role or the ownership (FLOW-07). */
  onForbidden?: () => void;
}

interface LooseOptions {
  path?: Record<string, string | number>;
  query?: Record<string, string | number | boolean | undefined>;
  body?: unknown;
  signal?: AbortSignal;
}

function buildUrl(template: string, { path, query }: LooseOptions): string {
  const pathname = template.replace(/\{(\w+)\}/g, (_match, name: string) => {
    const value = path?.[name];
    if (value === undefined) {
      throw new Error(`Missing path parameter "${name}" for ${template}`);
    }
    return encodeURIComponent(String(value));
  });

  const search = new URLSearchParams();
  for (const [name, value] of Object.entries(query ?? {})) {
    if (value !== undefined) search.set(name, String(value));
  }
  const queryString = search.toString();
  return `${API_BASE_URL}${pathname}${queryString === '' ? '' : `?${queryString}`}`;
}

function isAbort(error: unknown): boolean {
  return (
    typeof error === 'object' && error !== null && 'name' in error && error.name === 'AbortError'
  );
}

/**
 * The one typed way for screens to call the API. It adds the bearer token, sends and
 * reads JSON, and turns every failure into an `ApiError`. The token goes into the
 * `Authorization` header only, never into a URL (ADR-0003).
 */
export function createApiClient({
  getToken,
  onUnauthorized,
  onForbidden,
}: ApiClientOptions): ApiClient {
  async function request(operation: OperationId, options: LooseOptions = {}): Promise<unknown> {
    const info: OperationInfo = OPERATIONS[operation];
    const headers: Record<string, string> = {
      Accept: 'application/json, application/problem+json',
    };
    const token = info.public ? null : getToken();
    if (token !== null) headers.Authorization = `Bearer ${token}`;
    if (options.body !== undefined) headers['Content-Type'] = 'application/json';

    let response: Response;
    try {
      response = await fetch(buildUrl(info.path, options), {
        method: info.method,
        headers,
        body: options.body === undefined ? undefined : JSON.stringify(options.body),
        signal: options.signal,
      });
    } catch (error) {
      // A cancelled request (TanStack Query aborts stale ones) is not an error to show.
      if (isAbort(error)) throw error;
      throw networkError();
    }

    if (!response.ok) {
      const error = await parseProblem(response);
      if (error.status === 401 && !info.public) onUnauthorized?.();
      if (error.status === 403) onForbidden?.();
      throw error;
    }

    if (response.status === 204) return undefined;
    return response.json();
  }

  // The implementation works on loose values; the public signature carries the contract types.
  return { request: request as ApiClient['request'] };
}
