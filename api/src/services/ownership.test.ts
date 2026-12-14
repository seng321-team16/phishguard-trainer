import { describe, expect, it } from 'vitest';
import { ForbiddenError, NotFoundError } from '../errors/index.js';
import { assertOwnedBy, isOwnedBy, NOT_OWNER_DETAIL, requireOwned } from './ownership.js';

const ADA = '3f2b8c1e-6d4a-4b7e-9c1f-2a5d8e7b6c4d';
const BOB = '8a1d5e2f-7c3b-4f6a-b2d9-1e4c7a9f0b35';

const session = { id: '5c0e9b7a-2d4f-4a1b-8e6c-3f7d1a2b9c40', userId: ADA, status: 'created' };

describe('isOwnedBy', () => {
  it('is true for the owner and false for anyone else', () => {
    expect(isOwnedBy(session, ADA)).toBe(true);
    expect(isOwnedBy(session, BOB)).toBe(false);
  });

  it('compares the whole id exactly', () => {
    expect(isOwnedBy(session, ADA.toUpperCase())).toBe(false);
    expect(isOwnedBy(session, ADA.slice(0, -1))).toBe(false);
    expect(isOwnedBy(session, `${ADA} `)).toBe(false);
  });

  it('is never true for an empty caller id', () => {
    expect(isOwnedBy({ userId: '' }, '')).toBe(false);
  });
});

describe('assertOwnedBy', () => {
  it('returns quietly for the owner', () => {
    expect(() => assertOwnedBy(session, ADA)).not.toThrow();
  });

  it('throws a 403 for another user', () => {
    expect(() => assertOwnedBy(session, BOB)).toThrow(ForbiddenError);
    try {
      assertOwnedBy(session, BOB);
    } catch (error) {
      expect(error).toMatchObject({ status: 403, title: 'Forbidden', detail: NOT_OWNER_DETAIL });
    }
  });

  it('does not put either user id in the error', () => {
    try {
      assertOwnedBy(session, BOB);
      expect.unreachable();
    } catch (error) {
      const text = JSON.stringify(error) + String((error as Error).message);
      expect(text).not.toContain(ADA);
      expect(text).not.toContain(BOB);
    }
  });
});

describe('requireOwned', () => {
  it('returns the same resource to its owner', () => {
    expect(requireOwned(session, ADA)).toBe(session);
  });

  it('throws a 404 when the resource does not exist', () => {
    expect(() => requireOwned(null, ADA)).toThrow(NotFoundError);
    expect(() => requireOwned(undefined, ADA)).toThrow(NotFoundError);
  });

  it('uses the given text for the 404', () => {
    try {
      requireOwned(null, ADA, 'Session not found');
      expect.unreachable();
    } catch (error) {
      expect(error).toMatchObject({ status: 404, detail: 'Session not found' });
    }
  });

  it('throws a 403 when the resource belongs to someone else', () => {
    expect(() => requireOwned(session, BOB)).toThrow(ForbiddenError);
  });

  it('has no exception for an admin: only the owner passes', () => {
    const adminId = 'd2b7f4c1-9a3e-4c5d-a1f8-6b0e2c7d4a19';

    expect(() => requireOwned(session, adminId)).toThrow(ForbiddenError);
  });
});
