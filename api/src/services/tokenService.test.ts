import jwt from 'jsonwebtoken';
import { describe, expect, it } from 'vitest';
import {
  ACCESS_TOKEN_TTL_SECONDS,
  createTokenService,
  InvalidTokenError,
  tokenService,
} from './tokenService.js';

const SECRET = 'unit-test-secret-not-used-anywhere-else';
const USER_ID = '3f2b8c1e-6d4a-4b7e-9c1f-2a5d8e7b6c4d';
const START = Date.parse('2026-11-15T10:00:00.000Z');

/** A service on a clock the test moves by hand. */
function serviceWithClock() {
  const clock = { now: START };
  const service = createTokenService({ secret: SECRET, now: () => clock.now });
  return { service, clock };
}

describe('TokenService.issue', () => {
  it('reports a lifetime of 60 minutes (D-01)', () => {
    const { service } = serviceWithClock();

    const issued = service.issue({ id: USER_ID, role: 'learner' });

    expect(ACCESS_TOKEN_TTL_SECONDS).toBe(3600);
    expect(issued.expiresIn).toBe(3600);
  });

  it('signs with HS256 and puts only sub, role, iat and exp into the token', () => {
    const { service } = serviceWithClock();

    const { accessToken } = service.issue({ id: USER_ID, role: 'admin' });
    const decoded = jwt.decode(accessToken, { complete: true });

    expect(decoded?.header.alg).toBe('HS256');
    expect(decoded?.payload).toEqual({
      sub: USER_ID,
      role: 'admin',
      iat: START / 1000,
      exp: START / 1000 + 3600,
    });
  });

  it('refuses an empty secret', () => {
    expect(() => createTokenService({ secret: '' })).toThrow(/secret/);
  });
});

describe('TokenService.verify', () => {
  it('returns the user id and the role of a token it issued', () => {
    const { service } = serviceWithClock();
    const { accessToken } = service.issue({ id: USER_ID, role: 'learner' });

    expect(service.verify(accessToken)).toEqual({ id: USER_ID, role: 'learner' });
  });

  it('accepts the token until just before the 60 minutes are over', () => {
    const { service, clock } = serviceWithClock();
    const { accessToken } = service.issue({ id: USER_ID, role: 'learner' });

    clock.now = START + 3599 * 1000;

    expect(service.verify(accessToken)).toEqual({ id: USER_ID, role: 'learner' });
  });

  it('rejects the token once it has expired', () => {
    const { service, clock } = serviceWithClock();
    const { accessToken } = service.issue({ id: USER_ID, role: 'learner' });

    clock.now = START + 3600 * 1000;

    expect(() => service.verify(accessToken)).toThrow(InvalidTokenError);
  });

  it('rejects a token signed with another secret', () => {
    const { service } = serviceWithClock();
    const other = createTokenService({ secret: `${SECRET}-other`, now: () => START });
    const { accessToken } = other.issue({ id: USER_ID, role: 'admin' });

    expect(() => service.verify(accessToken)).toThrow(InvalidTokenError);
  });

  it('rejects a token whose payload was changed after signing', () => {
    const { service } = serviceWithClock();
    const { accessToken } = service.issue({ id: USER_ID, role: 'learner' });
    const [header, , signature] = accessToken.split('.');
    const forgedPayload = Buffer.from(
      JSON.stringify({ sub: USER_ID, role: 'admin', iat: START / 1000, exp: START / 1000 + 3600 }),
    ).toString('base64url');

    expect(() => service.verify(`${header}.${forgedPayload}.${signature}`)).toThrow(
      InvalidTokenError,
    );
  });

  it('rejects an unsigned token (alg none)', () => {
    const { service } = serviceWithClock();
    const unsigned = jwt.sign({ role: 'admin' }, '', { algorithm: 'none', subject: USER_ID });

    expect(() => service.verify(unsigned)).toThrow(InvalidTokenError);
  });

  it('rejects a token signed with another HMAC algorithm', () => {
    const { service } = serviceWithClock();
    const hs512 = jwt.sign({ role: 'admin', iat: START / 1000 }, SECRET, {
      algorithm: 'HS512',
      subject: USER_ID,
      expiresIn: 3600,
    });

    expect(() => service.verify(hs512)).toThrow(InvalidTokenError);
  });

  it.each([
    ['no subject', { role: 'learner' }, { expiresIn: 3600 }],
    ['no role', {}, { subject: USER_ID, expiresIn: 3600 }],
    ['an unknown role', { role: 'superuser' }, { subject: USER_ID, expiresIn: 3600 }],
    ['no expiry', { role: 'learner' }, { subject: USER_ID }],
  ] as const)('rejects a correctly signed token with %s', (_name, payload, options) => {
    const { service } = serviceWithClock();
    const token = jwt.sign({ ...payload, iat: START / 1000 }, SECRET, {
      algorithm: 'HS256',
      ...options,
    });

    expect(() => service.verify(token)).toThrow(InvalidTokenError);
  });

  it.each(['', 'not-a-token', 'a.b.c'])('rejects the malformed token "%s"', (token) => {
    const { service } = serviceWithClock();

    expect(() => service.verify(token)).toThrow(InvalidTokenError);
  });
});

describe('default tokenService', () => {
  it('fails with a configuration error, not a token error, when JWT_SECRET is missing', () => {
    const saved = process.env.JWT_SECRET;
    delete process.env.JWT_SECRET;
    try {
      expect(() => tokenService.verify('a.b.c')).toThrow(/JWT_SECRET is not set/);
    } finally {
      if (saved !== undefined) process.env.JWT_SECRET = saved;
    }
  });
});
