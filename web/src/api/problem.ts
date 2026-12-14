import type { Schemas } from '@phishguard/contract';

/** One entry of `errors[]` in a 400 problem body: which field is wrong and why (D-12). */
export interface FieldError {
  field: string;
  message: string;
}

/** The problem body of the contract plus the `errors[]` extension the API sends for 400. */
export type ProblemBody = Partial<Schemas['Problem']> & { errors?: unknown };

interface ApiErrorInit {
  status: number;
  title: string;
  detail?: string;
  fieldErrors?: readonly FieldError[];
  retryAfterSeconds?: number;
}

/**
 * The one error type the API client throws. Screens decide what to show from `status`
 * (user flows, section 5) and never print `title` or `detail` as they are (FR-19).
 */
export class ApiError extends Error {
  /** HTTP status of the answer; `0` when no answer arrived (network error). */
  readonly status: number;
  readonly title: string;
  readonly detail?: string;
  /** Entries of `errors[]`; empty when the problem names no field. */
  readonly fieldErrors: readonly FieldError[];
  /** Whole seconds from the `Retry-After` header of a 429 answer. */
  readonly retryAfterSeconds?: number;

  constructor(init: ApiErrorInit) {
    super(init.title);
    this.name = 'ApiError';
    this.status = init.status;
    this.title = init.title;
    this.detail = init.detail;
    this.fieldErrors = init.fieldErrors ?? [];
    this.retryAfterSeconds = init.retryAfterSeconds;
  }

  /** True when the request got no answer at all. */
  get isNetworkError(): boolean {
    return this.status === 0;
  }
}

export function isApiError(error: unknown): error is ApiError {
  return error instanceof ApiError;
}

/** The error for a request that got no answer (offline, DNS, connection refused). */
export function networkError(): ApiError {
  return new ApiError({ status: 0, title: 'Network error' });
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function parseFieldErrors(value: unknown): FieldError[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item) =>
    isRecord(item) && typeof item.field === 'string' && typeof item.message === 'string'
      ? [{ field: item.field, message: item.message }]
      : [],
  );
}

function parseRetryAfter(header: string | null): number | undefined {
  if (header === null || !/^\d+$/.test(header.trim())) return undefined;
  return Number(header.trim());
}

/**
 * Turns an error answer into an `ApiError`. The API always sends
 * `application/problem+json` (RFC 9457), but a proxy in front of it may not, so a body
 * that is missing or is not a problem still gives a usable error and never throws.
 */
export async function parseProblem(response: Response): Promise<ApiError> {
  let body: unknown;
  try {
    body = await response.json();
  } catch {
    body = undefined;
  }
  const problem: ProblemBody = isRecord(body) ? body : {};

  return new ApiError({
    status: response.status,
    title:
      typeof problem.title === 'string' && problem.title !== ''
        ? problem.title
        : response.statusText || 'Request failed',
    detail: typeof problem.detail === 'string' ? problem.detail : undefined,
    fieldErrors: parseFieldErrors(problem.errors),
    retryAfterSeconds: parseRetryAfter(response.headers.get('Retry-After')),
  });
}
