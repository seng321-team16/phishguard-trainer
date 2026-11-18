import type { NextFunction, Request, Response } from 'express';
import * as OpenApiValidator from 'express-openapi-validator';
import { describe, expect, it, vi } from 'vitest';
import { BadRequestError } from '../errors/index.js';
import { MAX_FIELD_ERRORS, contractErrorHandler } from './validation.js';

/** A request error of the validator with one entry per given path. */
function validatorError(paths: readonly string[]) {
  return new OpenApiValidator.error.BadRequest({
    path: '/api/v1/admin/scenarios',
    message: 'request is not valid',
    errors: paths.map((path) => ({ path, message: 'must be valid' })),
  });
}

/** Runs the handler and returns the error it passed on. */
function handle(error: unknown): unknown {
  const next = vi.fn<(error?: unknown) => void>();
  contractErrorHandler(error, {} as Request, {} as Response, next as NextFunction);
  expect(next).toHaveBeenCalledOnce();
  return next.mock.calls[0]?.[0];
}

describe('contractErrorHandler – limit of errors[]', () => {
  it('lists every invalid field while they are fewer than the limit', () => {
    const paths = Array.from({ length: 11 }, (_, index) => `/body/field${index}`);

    const error = handle(validatorError(paths));

    expect(error).toBeInstanceOf(BadRequestError);
    expect((error as BadRequestError).errors).toHaveLength(11);
    expect((error as BadRequestError).errors?.[10]).toMatchObject({ field: 'field10' });
  });

  it('stops at MAX_FIELD_ERRORS entries for a request with thousands of violations', () => {
    const paths = Array.from({ length: 9000 }, (_, index) => `/body/displayedLinks/${index}/x`);

    const error = handle(validatorError(paths));

    expect(error).toBeInstanceOf(BadRequestError);
    const { errors } = error as BadRequestError;
    expect(errors).toHaveLength(MAX_FIELD_ERRORS);
    // The first violations are the ones kept, in the order of the validator.
    expect(errors?.[0]).toMatchObject({ field: 'displayedLinks.0.x' });
    expect(errors?.[MAX_FIELD_ERRORS - 1]).toMatchObject({
      field: `displayedLinks.${MAX_FIELD_ERRORS - 1}.x`,
    });
  });

  it('counts only distinct entries towards the limit', () => {
    const paths = Array.from({ length: 200 }, (_, index) => `/body/field${index % 3}`);

    const error = handle(validatorError(paths));

    expect((error as BadRequestError).errors).toHaveLength(3);
  });
});

describe('contractErrorHandler – one entry per field', () => {
  it('joins the messages of a field with several violations into one entry', () => {
    const error = handle(
      new OpenApiValidator.error.BadRequest({
        path: '/api/v1/auth/register',
        message: 'request is not valid',
        errors: [
          { path: '/body/username', message: 'must be longer' },
          { path: '/body/username', message: 'must match pattern' },
          { path: '/body/email', message: 'must match format "email"' },
          { path: '/body/username', message: 'must be longer' },
        ],
      }),
    );

    expect((error as BadRequestError).errors).toEqual([
      { field: 'username', message: 'must be longer; must match pattern' },
      { field: 'email', message: 'must match format "email"' },
    ]);
  });
});
