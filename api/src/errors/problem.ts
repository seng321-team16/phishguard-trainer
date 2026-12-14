import type { Schemas } from '@phishguard/contract';
import type { Request, Response } from 'express';
import type { FieldError, HttpError } from './http-error.js';

export const PROBLEM_CONTENT_TYPE = 'application/problem+json';

/**
 * RFC 9457 problem details. The base is the `Problem` schema of the contract;
 * `instance` and `errors[]` are the RFC member and the D-12 extension.
 */
export type ProblemBody = Schemas['Problem'] & {
  type: string;
  instance?: string;
  errors?: FieldError[];
};

/** The path of the request without the query string (a query may hold user input). */
export function instanceOf(req: Request): string {
  return req.originalUrl.split('?')[0] ?? req.originalUrl;
}

export function problemFromHttpError(error: HttpError, req: Request): ProblemBody {
  return {
    type: 'about:blank',
    title: error.title,
    status: error.status,
    ...(error.detail === undefined ? {} : { detail: error.detail }),
    instance: instanceOf(req),
    ...(error.errors === undefined
      ? {}
      : { errors: error.errors.map(({ field, message }) => ({ field, message })) }),
  };
}

/** Writes the problem with the right status and media type. */
export function sendProblem(
  res: Response,
  problem: ProblemBody,
  headers: Readonly<Record<string, string>> = {},
): void {
  res.status(problem.status).set(headers).type(PROBLEM_CONTENT_TYPE).json(problem);
}
