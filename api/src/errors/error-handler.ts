import type { ErrorRequestHandler, Request, RequestHandler } from 'express';
import { logger as defaultLogger } from '../logger.js';
import { BadRequestError, HttpError, NotFoundError } from './http-error.js';
import { instanceOf, problemFromHttpError, sendProblem, type ProblemBody } from './problem.js';

/** Minimal logger surface the handler needs; lets tests pass a spy. */
export interface ErrorLogger {
  error(fields: Record<string, unknown>, message: string): void;
}

/** Titles for client errors raised by Express middleware (body parser). */
const CLIENT_ERROR_TITLES: Readonly<Record<number, string>> = {
  400: 'Bad Request',
  413: 'Content Too Large',
  415: 'Unsupported Media Type',
};

/**
 * Errors thrown by `express.json()` and similar middleware carry a 4xx
 * `status` and `expose: true`. They are the client's fault, so they become a
 * 4xx problem – with a fixed text, because the parser message echoes input.
 */
function fromMiddlewareError(error: unknown): HttpError | undefined {
  if (typeof error !== 'object' || error === null) return undefined;
  const { status, expose, type } = error as { status?: unknown; expose?: unknown; type?: unknown };
  if (expose !== true || typeof status !== 'number' || status < 400 || status > 499) {
    return undefined;
  }
  if (type === 'entity.parse.failed') {
    return new BadRequestError('The request body is not valid JSON', undefined, { cause: error });
  }
  if (type === 'entity.too.large') {
    return new HttpError(413, 'Content Too Large', {
      detail: 'The request body is too large',
      cause: error,
    });
  }
  return new HttpError(status, CLIENT_ERROR_TITLES[status] ?? 'Bad Request', { cause: error });
}

function internalServerError(req: Request): ProblemBody {
  return {
    type: 'about:blank',
    title: 'Internal Server Error',
    status: 500,
    detail: 'An unexpected error occurred',
    instance: instanceOf(req),
  };
}

/**
 * The single place where an error becomes a response. Register it last.
 *
 * - `HttpError` → its own status, title, detail and `errors[]`.
 * - Anything else → a generic 500. The stack goes to the log only; the client
 *   never sees a message, a stack trace or a data-store detail (AC-05.2).
 */
export function createErrorHandler(log: ErrorLogger = defaultLogger): ErrorRequestHandler {
  // Express recognises an error handler by its four parameters.
  return (error: unknown, req, res, next) => {
    if (res.headersSent) {
      // The response has started; let Express close the connection.
      next(error);
      return;
    }

    const httpError = error instanceof HttpError ? error : fromMiddlewareError(error);

    if (httpError !== undefined && httpError.status < 500) {
      sendProblem(res, problemFromHttpError(httpError, req), httpError.headers);
      return;
    }

    log.error({ err: error, method: req.method, path: instanceOf(req) }, 'Unhandled error');
    sendProblem(res, internalServerError(req));
  };
}

/** 404 for every path that no route answered. Mount it after the routers. */
export const notFoundHandler: RequestHandler = (_req, _res, next) => {
  next(new NotFoundError('Resource not found'));
};
