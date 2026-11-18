import { Router } from 'express';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../app.js';
import { UnauthorizedError } from '../errors/index.js';
import { createAuthRouter } from '../routes/auth.js';
import type { AuthService } from '../services/authService.js';
import {
  createLoginRateLimit,
  FixedWindowStore,
  loginKey,
  readLoginRateLimit,
  retryAfterSeconds,
  TOO_MANY_LOGINS_DETAIL,
} from './loginRateLimit.js';

const START = new Date('2026-11-15T10:00:00.000Z').getTime();

describe('loginKey', () => {
  it('combines the client address and the submitted username', () => {
    expect(loginKey('203.0.113.7', 'ada')).toBe('203.0.113.7|"ada"');
  });

  it('gives another username or another address its own key', () => {
    const key = loginKey('203.0.113.7', 'ada');

    expect(loginKey('203.0.113.7', 'grace')).not.toBe(key);
    expect(loginKey('203.0.113.8', 'ada')).not.toBe(key);
  });

  it('keeps the username exactly as submitted, like the account lookup', () => {
    expect(loginKey('203.0.113.7', 'Ada')).not.toBe(loginKey('203.0.113.7', 'ada'));
  });

  it('puts all addresses of one IPv6 /56 network on the same key', () => {
    const key = loginKey('2001:db8:1234:5600::1', 'ada');

    expect(loginKey('2001:db8:1234:56ff:aaaa::2', 'ada')).toBe(key);
    expect(loginKey('2001:db8:1234:5700::1', 'ada')).not.toBe(key);
  });

  it('treats an IPv4-mapped IPv6 address as the IPv4 address', () => {
    expect(loginKey('::ffff:203.0.113.7', 'ada')).toBe(loginKey('203.0.113.7', 'ada'));
  });

  it('cannot be made to collide through a crafted username', () => {
    expect(loginKey('203.0.113.7', 'a"|"b')).not.toBe(loginKey('203.0.113.7|"a"', 'b'));
  });

  it('still builds a key without an address or with a username that is not a string', () => {
    expect(loginKey(undefined, 'ada')).toBe('unknown|"ada"');
    expect(loginKey('203.0.113.7', undefined)).toBe('203.0.113.7|""');
    expect(loginKey('203.0.113.7', { $ne: '' })).toBe('203.0.113.7|""');
  });
});

describe('readLoginRateLimit', () => {
  it('defaults to 5', () => {
    expect(readLoginRateLimit({})).toBe(5);
  });

  it('reads LOGIN_RATE_LIMIT_PER_MINUTE as a number', () => {
    expect(readLoginRateLimit({ LOGIN_RATE_LIMIT_PER_MINUTE: '3' })).toBe(3);
  });

  it.each(['0', '-1', '2.5', 'many'])('rejects the value %s and names the variable', (value) => {
    expect(() => readLoginRateLimit({ LOGIN_RATE_LIMIT_PER_MINUTE: value })).toThrow(
      /LOGIN_RATE_LIMIT_PER_MINUTE/,
    );
  });
});

describe('retryAfterSeconds', () => {
  it('rounds the time left in the window up to whole seconds', () => {
    expect(retryAfterSeconds(new Date(START + 60_000), START)).toBe(60);
    expect(retryAfterSeconds(new Date(START + 60_000), START + 100)).toBe(60);
    expect(retryAfterSeconds(new Date(START + 60_000), START + 15_500)).toBe(45);
  });

  it('never goes below 1 or above the window', () => {
    expect(retryAfterSeconds(new Date(START + 60_000), START + 59_999)).toBe(1);
    expect(retryAfterSeconds(new Date(START), START)).toBe(1);
    expect(retryAfterSeconds(new Date(START + 90_000), START)).toBe(60);
    expect(retryAfterSeconds(undefined, START)).toBe(60);
  });
});

describe('FixedWindowStore', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'], now: START });
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('counts in a fixed window that starts with the first hit', () => {
    const store = new FixedWindowStore();

    expect(store.increment('k')).toEqual({ totalHits: 1, resetTime: new Date(START + 60_000) });
    vi.setSystemTime(START + 30_000);
    // A later hit does not move the end of the window.
    expect(store.increment('k')).toEqual({ totalHits: 2, resetTime: new Date(START + 60_000) });
  });

  it('starts again from zero when the window has ended', () => {
    const store = new FixedWindowStore();
    store.increment('k');
    store.increment('k');

    vi.setSystemTime(START + 60_000);

    expect(store.get('k')).toBeUndefined();
    expect(store.increment('k')).toEqual({ totalHits: 1, resetTime: new Date(START + 120_000) });
  });

  it('forgets a key whose only hit is taken back, so it starts no window', () => {
    const store = new FixedWindowStore();
    store.increment('k');
    store.decrement('k');
    expect(store.get('k')).toBeUndefined();

    vi.setSystemTime(START + 20_000);

    expect(store.increment('k').resetTime).toEqual(new Date(START + 80_000));
  });

  it('keeps the window when one of several hits is taken back', () => {
    const store = new FixedWindowStore();
    store.increment('k');
    store.increment('k');
    store.decrement('k');

    expect(store.get('k')).toEqual({ totalHits: 1, resetTime: new Date(START + 60_000) });
  });

  it('keeps one counter per key and can reset them', () => {
    const store = new FixedWindowStore();
    store.increment('a');
    store.increment('a');
    store.increment('b');

    expect(store.get('a')?.totalHits).toBe(2);
    expect(store.get('b')?.totalHits).toBe(1);

    store.resetKey('a');
    expect(store.get('a')).toBeUndefined();
    store.resetAll();
    expect(store.get('b')).toBeUndefined();
  });

  it('ignores a decrement for an unknown or expired key', () => {
    const store = new FixedWindowStore();
    store.decrement('missing');
    store.increment('k');
    vi.setSystemTime(START + 60_000);
    store.decrement('k');

    expect(store.increment('k').totalHits).toBe(1);
  });

  it('starts a new window for a key whose window ended between two clean-ups', () => {
    const store = new FixedWindowStore();
    store.increment('a'); // The clean-up runs here; the next one is due at 60 s.

    vi.setSystemTime(START + 30_000);
    for (let hit = 1; hit <= 5; hit += 1) store.increment('b'); // Window of `b`: 30 s to 90 s.

    vi.setSystemTime(START + 61_000);
    store.increment('a'); // The clean-up runs again; `b` has not expired and stays.

    // 95 s: the window of `b` has ended and no clean-up is due before 121 s.
    vi.setSystemTime(START + 95_000);
    expect(store.increment('b')).toEqual({ totalHits: 1, resetTime: new Date(START + 155_000) });
  });

  it('removes expired counters of other keys, so the map does not grow without bound', () => {
    const store = new FixedWindowStore();
    store.increment('gone');

    vi.setSystemTime(START + 61_000);
    store.increment('other');

    const counters = (store as unknown as { counters: Map<string, unknown> }).counters;
    expect([...counters.keys()]).toEqual(['other']);
  });
});

describe('POST /api/v1/auth/login behind the rate limit', () => {
  const PASSWORD = 'correct-horse-battery-staple';
  const TOKEN = { accessToken: 'token', tokenType: 'Bearer' as const, expiresIn: 3600 };

  const loginService = vi.fn<AuthService['login']>();
  const authService: AuthService = {
    register: vi.fn<AuthService['register']>(),
    login: loginService,
    getProfile: vi.fn<AuthService['getProfile']>(),
  };

  function appWithLimit(limit?: number) {
    const router = Router();
    router.use(createAuthRouter(authService, { loginRateLimit: createLoginRateLimit({ limit }) }));
    return createApp({ router, logger: { error: vi.fn() }, validateResponses: true });
  }

  function login(app: ReturnType<typeof appWithLimit>, username: string, password = 'wrong') {
    return request(app).post('/api/v1/auth/login').send({ username, password });
  }

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'], now: START });
    loginService.mockReset().mockImplementation(({ password }) => {
      if (password !== PASSWORD)
        return Promise.reject(new UnauthorizedError('Invalid credentials'));
      return Promise.resolve(TOKEN);
    });
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('answers failed logins 1 to 5 with 401 and the 6th with a 429 problem and Retry-After', async () => {
    const app = appWithLimit();

    for (let attempt = 1; attempt <= 5; attempt += 1) {
      expect((await login(app, 'ada')).status).toBe(401);
    }
    vi.setSystemTime(START + 15_500);
    const sixth = await login(app, 'ada');

    expect(sixth.status).toBe(429);
    expect(sixth.headers['retry-after']).toBe('45');
    expect(sixth.headers['content-type']).toMatch(/application\/problem\+json/);
    expect(sixth.body).toEqual({
      type: 'about:blank',
      title: 'Too Many Requests',
      status: 429,
      detail: TOO_MANY_LOGINS_DETAIL,
      instance: '/api/v1/auth/login',
    });
    // The limited attempt never reaches the password check.
    expect(loginService).toHaveBeenCalledTimes(5);
  });

  it('keeps answering 429 until the window ends, also for the right password', async () => {
    const app = appWithLimit();
    for (let attempt = 1; attempt <= 5; attempt += 1) await login(app, 'ada');

    expect((await login(app, 'ada')).status).toBe(429);
    expect((await login(app, 'ada')).status).toBe(429);
    vi.setSystemTime(START + 59_000);
    const last = await login(app, 'ada', PASSWORD);
    expect(last.status).toBe(429);
    expect(last.headers['retry-after']).toBe('1');

    // A new window: counted as attempt 1 again.
    vi.setSystemTime(START + 60_000);
    expect((await login(app, 'ada')).status).toBe(401);
    expect((await login(app, 'ada', PASSWORD)).status).toBe(200);
  });

  it('gives another username from the same address its own counter', async () => {
    const app = appWithLimit();
    for (let attempt = 1; attempt <= 6; attempt += 1) await login(app, 'ada');

    expect((await login(app, 'grace')).status).toBe(401);
    expect((await login(app, 'grace', PASSWORD)).status).toBe(200);
  });

  it('does not count successful logins and does not let them reset the counter', async () => {
    const app = appWithLimit();

    for (let attempt = 1; attempt <= 8; attempt += 1) {
      expect((await login(app, 'ada', PASSWORD)).status).toBe(200);
    }
    for (let attempt = 1; attempt <= 4; attempt += 1) await login(app, 'ada');
    expect((await login(app, 'ada', PASSWORD)).status).toBe(200);
    // Failure number 5 is still answered normally, the attempt after it is not.
    expect((await login(app, 'ada')).status).toBe(401);
    expect((await login(app, 'ada')).status).toBe(429);
  });

  it('does not count requests that break the contract (400)', async () => {
    const app = appWithLimit(1);

    for (let attempt = 1; attempt <= 3; attempt += 1) {
      const response = await request(app).post('/api/v1/auth/login').send({ username: 'ada' });
      expect(response.status).toBe(400);
    }
    expect((await login(app, 'ada')).status).toBe(401);
    expect((await login(app, 'ada')).status).toBe(429);
  });

  it('does not count a server error as a failed login', async () => {
    const app = appWithLimit(1);
    loginService.mockRejectedValueOnce(new Error('database is down'));

    expect((await login(app, 'ada')).status).toBe(500);
    expect((await login(app, 'ada')).status).toBe(401);
    expect((await login(app, 'ada')).status).toBe(429);
  });

  it('takes the limit from the configuration: limit 3 gives 429 on the 4th attempt', async () => {
    const app = appWithLimit(readLoginRateLimit({ LOGIN_RATE_LIMIT_PER_MINUTE: '3' }));

    for (let attempt = 1; attempt <= 3; attempt += 1) {
      expect((await login(app, 'ada')).status).toBe(401);
    }
    expect((await login(app, 'ada')).status).toBe(429);
  });

  it('uses the client address that the one trusted proxy forwards', async () => {
    const app = appWithLimit(1);
    const from = (address: string) =>
      request(app)
        .post('/api/v1/auth/login')
        .set('X-Forwarded-For', address)
        .send({ username: 'ada', password: 'wrong' });

    expect((await from('203.0.113.7')).status).toBe(401);
    expect((await from('203.0.113.7')).status).toBe(429);
    // Another client behind the proxy is not affected.
    expect((await from('203.0.113.8')).status).toBe(401);
    // A forged extra entry is ignored: only the hop added by the proxy counts.
    expect((await from('198.51.100.1, 203.0.113.7')).status).toBe(429);
  });
});
