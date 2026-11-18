import { fileURLToPath } from 'node:url';
import type { ErrorRequestHandler, RequestHandler } from 'express';
import * as OpenApiValidator from 'express-openapi-validator';
import { BadRequestError, HttpError, NotFoundError, type FieldError } from '../errors/index.js';

/**
 * The API contract. The path is the same from `src/middleware` (tsx, tests)
 * and from `dist/middleware` (compiled build): two levels up is `api/`.
 */
export const OPENAPI_SPEC_PATH = fileURLToPath(new URL('../../openapi.yaml', import.meta.url));

export interface ContractValidatorOptions {
  /** Also check what the API sends. Meant for development and tests, off in production. */
  validateResponses: boolean;
  /** Contract file; only tests override it. */
  apiSpec?: string;
}

/**
 * Checks every request against `api/openapi.yaml` before a controller runs:
 * types, formats, required fields, length and range limits, and unknown
 * properties (`additionalProperties: false` in the contract). A request that
 * breaks the contract is passed to the error chain and never reaches a route.
 *
 * Mount it on the app itself (not under the API prefix): the validator finds
 * the operation from the full path, using the `servers` base path `/api/v1`.
 */
export function createContractValidator(options: ContractValidatorOptions): RequestHandler[] {
  return OpenApiValidator.middleware({
    apiSpec: options.apiSpec ?? OPENAPI_SPEC_PATH,
    validateApiSpec: true,
    validateRequests: {
      // Report every invalid field in one answer (AC-01.3). Bodies are capped
      // at 100 kB, but one body can still break the contract thousands of
      // times, so the answer lists at most MAX_FIELD_ERRORS of them.
      allErrors: true,
      allowUnknownQueryParameters: false,
      // Unknown properties are rejected, never silently dropped.
      removeAdditional: false,
    },
    validateResponses: options.validateResponses ? { allErrors: true } : false,
    // Authentication and roles are enforced by their own middleware (T-05, T-08).
    validateSecurity: false,
  });
}

const LOCATIONS: ReadonlySet<string> = new Set(['body', 'query', 'params', 'headers', 'cookies']);

/**
 * Turns a validator path into the field name of D-12:
 * `/body/username` → `username`, `/body/displayedLinks/0/label` →
 * `displayedLinks.0.label`, `/query/limit` → `limit`, `/params/sessionId` →
 * `sessionId`. A problem with the body as a whole stays `body`.
 */
export function fieldNameOf(path: string): string {
  const segments = path.split(/[/.]/).filter((segment) => segment !== '');
  const [first, ...rest] = segments;
  if (first === undefined) return 'request';
  if (LOCATIONS.has(first) && rest.length > 0) return rest.join('.');
  return segments.join('.');
}

type ValidatorError = InstanceType<typeof OpenApiValidator.error.BadRequest>;

/**
 * Upper limit of `errors[]` in one 400 answer. The largest form has 11 fields;
 * without a limit a 72 kB body with 9 000 invalid items was answered with
 * 27 000 entries (2.3 MB).
 */
export const MAX_FIELD_ERRORS = 50;

/**
 * One entry per invalid field (FR-04, AC-01.3): a field that breaks the
 * contract in several ways keeps one entry whose `message` joins the distinct
 * messages with `; `.
 */
function toFieldErrors(error: ValidatorError): FieldError[] {
  const seen = new Set<string>();
  const byField = new Map<string, FieldError>();
  const fieldErrors: FieldError[] = [];
  for (const item of error.errors ?? []) {
    const field = fieldNameOf(item.path);
    const key = `${field}\u0000${item.message}`;
    if (seen.has(key)) continue;
    const known = byField.get(field);
    if (known !== undefined) {
      seen.add(key);
      known.message = `${known.message}; ${item.message}`;
      continue;
    }
    if (fieldErrors.length >= MAX_FIELD_ERRORS) break;
    seen.add(key);
    const entry = { field, message: item.message };
    byField.set(field, entry);
    fieldErrors.push(entry);
  }
  return fieldErrors;
}

const { error: validatorErrors } = OpenApiValidator;

/**
 * Translates a request error of the validator into the API's own `HttpError`.
 * Details are fixed texts: validator messages for 404/415 echo the path or
 * a header. Returns `undefined` for everything else – in particular a failed
 * *response* validation, which must stay an unexpected error (logged, 500).
 */
function fromValidatorError(error: unknown): HttpError | undefined {
  if (error instanceof validatorErrors.BadRequest) {
    return new BadRequestError(
      'The request does not match the API contract',
      toFieldErrors(error),
      {
        cause: error,
      },
    );
  }
  // A path or a method the contract does not have is "no such resource": the
  // same 404 the API gave before the validator was added (the contract
  // documents no 405).
  if (
    error instanceof validatorErrors.NotFound ||
    error instanceof validatorErrors.MethodNotAllowed
  ) {
    return new NotFoundError('Resource not found', { cause: error });
  }
  if (error instanceof validatorErrors.UnsupportedMediaType) {
    return new HttpError(415, 'Unsupported Media Type', {
      detail: 'The request body must be application/json',
      cause: error,
    });
  }
  if (error instanceof validatorErrors.NotAcceptable) {
    return new HttpError(406, 'Not Acceptable', { cause: error });
  }
  if (error instanceof validatorErrors.RequestEntityTooLarge) {
    return new HttpError(413, 'Content Too Large', {
      detail: 'The request body is too large',
      cause: error,
    });
  }
  return undefined;
}

/**
 * The one place where contract-validation errors are shaped: a contract
 * violation becomes a 400 `BadRequestError` whose `errors[]` lists `field`
 * and `message` (D-12). Mount it after the routes and before the final error
 * handler, which renders the problem+json response.
 */
export const contractErrorHandler: ErrorRequestHandler = (error: unknown, _req, _res, next) => {
  next(fromValidatorError(error) ?? error);
};
