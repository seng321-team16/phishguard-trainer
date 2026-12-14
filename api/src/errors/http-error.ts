/** One entry of `errors[]` in a problem body: which field is wrong and why (D-12). */
export interface FieldError {
  field: string;
  message: string;
}

export interface HttpErrorOptions {
  /** Human-readable explanation that is safe to show to the client. */
  detail?: string;
  /** Field-level validation errors, rendered as `errors[]`. */
  errors?: readonly FieldError[];
  /** Extra response headers, for example `Retry-After`. */
  headers?: Readonly<Record<string, string>>;
  /** The original error. It is kept for the log and never sent to the client. */
  cause?: unknown;
}

/**
 * An error that the API is allowed to show to the client. Services and
 * middleware throw a subclass; the error middleware turns it into an
 * RFC 9457 `application/problem+json` response. Everything in it must be
 * safe to return – internal details belong in `cause`.
 */
export class HttpError extends Error {
  readonly status: number;
  readonly title: string;
  readonly detail?: string;
  readonly errors?: readonly FieldError[];
  readonly headers: Readonly<Record<string, string>>;

  constructor(status: number, title: string, options: HttpErrorOptions = {}) {
    super(options.detail ?? title, { cause: options.cause });
    this.name = new.target.name;
    this.status = status;
    this.title = title;
    this.detail = options.detail;
    this.errors = options.errors;
    this.headers = options.headers ?? {};
  }
}

/** 400 – the request breaks the contract; `errors[]` names the fields. */
export class BadRequestError extends HttpError {
  constructor(
    detail = 'The request is not valid',
    errors?: readonly FieldError[],
    options: Omit<HttpErrorOptions, 'detail' | 'errors'> = {},
  ) {
    super(400, 'Bad Request', { ...options, detail, errors });
  }
}

/** One text for a missing, malformed, forged and expired token: it does not say which. */
export const AUTH_REQUIRED_DETAIL = 'Authentication is required';

/** One text for every refused role and every foreign resource: it does not say why. */
export const FORBIDDEN_DETAIL = 'You are not allowed to do this';

/**
 * 401 – missing, expired or invalid credentials. Without a `detail` it is the
 * "authentication is required" answer of the API and carries the challenge
 * `WWW-Authenticate: Bearer`, wherever it is thrown. With an own `detail` (a
 * failed login) no header is added.
 */
export class UnauthorizedError extends HttpError {
  constructor(detail?: string, options: Omit<HttpErrorOptions, 'detail'> = {}) {
    super(
      401,
      'Unauthorized',
      detail === undefined
        ? {
            ...options,
            detail: AUTH_REQUIRED_DETAIL,
            headers: { 'WWW-Authenticate': 'Bearer', ...options.headers },
          }
        : { ...options, detail },
    );
  }
}

/** 403 – authenticated, but wrong role or not the owner of the resource. */
export class ForbiddenError extends HttpError {
  constructor(detail = FORBIDDEN_DETAIL, options: Omit<HttpErrorOptions, 'detail'> = {}) {
    super(403, 'Forbidden', { ...options, detail });
  }
}

/** 404 – the resource does not exist or is not visible to the caller. */
export class NotFoundError extends HttpError {
  constructor(detail = 'Resource not found', options: Omit<HttpErrorOptions, 'detail'> = {}) {
    super(404, 'Not Found', { ...options, detail });
  }
}

/** 409 – the request conflicts with the current state (duplicate, already answered …). */
export class ConflictError extends HttpError {
  constructor(
    detail = 'The request conflicts with the current state of the resource',
    options: Omit<HttpErrorOptions, 'detail'> = {},
  ) {
    super(409, 'Conflict', { ...options, detail });
  }
}

/** 422 – the request is well-formed but cannot be carried out (title as in the contract). */
export class UnprocessableEntityError extends HttpError {
  constructor(
    detail = 'The request cannot be processed',
    options: Omit<HttpErrorOptions, 'detail'> = {},
  ) {
    super(422, 'Unprocessable Content', { ...options, detail });
  }
}

/** 429 – rate limit exceeded; `Retry-After` is always whole seconds, never an HTTP date. */
export class TooManyRequestsError extends HttpError {
  readonly retryAfterSeconds?: number;

  constructor(
    retryAfterSeconds?: number,
    detail = 'Too many requests, try again later',
    options: Omit<HttpErrorOptions, 'detail' | 'headers'> = {},
  ) {
    const seconds =
      retryAfterSeconds === undefined ? undefined : Math.max(0, Math.ceil(retryAfterSeconds));
    super(429, 'Too Many Requests', {
      ...options,
      detail,
      headers: seconds === undefined ? {} : { 'Retry-After': String(seconds) },
    });
    this.retryAfterSeconds = seconds;
  }
}
