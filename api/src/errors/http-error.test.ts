import { describe, expect, it } from 'vitest';
import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  HttpError,
  NotFoundError,
  TooManyRequestsError,
  UnauthorizedError,
  UnprocessableEntityError,
} from './http-error.js';

describe('HttpError hierarchy', () => {
  it.each([
    [new BadRequestError(), 400, 'Bad Request', 'BadRequestError'],
    [new UnauthorizedError(), 401, 'Unauthorized', 'UnauthorizedError'],
    [new ForbiddenError(), 403, 'Forbidden', 'ForbiddenError'],
    [new NotFoundError(), 404, 'Not Found', 'NotFoundError'],
    [new ConflictError(), 409, 'Conflict', 'ConflictError'],
    [new UnprocessableEntityError(), 422, 'Unprocessable Content', 'UnprocessableEntityError'],
    [new TooManyRequestsError(), 429, 'Too Many Requests', 'TooManyRequestsError'],
  ])('%o has the right status, title and name', (error, status, title, name) => {
    expect(error).toBeInstanceOf(HttpError);
    expect(error).toBeInstanceOf(Error);
    expect(error.status).toBe(status);
    expect(error.title).toBe(title);
    expect(error.name).toBe(name);
    expect(error.detail).toEqual(expect.any(String));
  });

  it('uses the given detail as the error message', () => {
    const error = new ConflictError('Username or email is already in use');

    expect(error.detail).toBe('Username or email is already in use');
    expect(error.message).toBe('Username or email is already in use');
  });

  it('keeps field errors on a bad request', () => {
    const errors = [{ field: 'password', message: 'must be at least 12 characters' }];

    expect(new BadRequestError('Validation failed', errors).errors).toEqual(errors);
  });

  it('keeps the cause for the log', () => {
    const cause = new Error('unique constraint failed');

    expect(new ConflictError('Already in use', { cause }).cause).toBe(cause);
  });

  it('turns the retry delay into a Retry-After header in whole seconds', () => {
    const error = new TooManyRequestsError(41.2);

    expect(error.retryAfterSeconds).toBe(42);
    expect(error.headers).toEqual({ 'Retry-After': '42' });
  });

  it('sends no Retry-After header when the delay is unknown', () => {
    expect(new TooManyRequestsError().headers).toEqual({});
  });
});
