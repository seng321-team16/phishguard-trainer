import type { Request, RequestHandler } from 'express';
import {
  ipKeyGenerator,
  rateLimit,
  type ClientRateLimitInfo,
  type Store,
} from 'express-rate-limit';
import { loadConfig } from '../config.js';
import { TooManyRequestsError } from '../errors/index.js';

/** D-02: one fixed window of 60 seconds per key. */
export const LOGIN_RATE_LIMIT_WINDOW_MS = 60_000;

export const TOO_MANY_LOGINS_DETAIL = 'Too many failed login attempts, try again later';

/**
 * The failed-login limit of the deployment (`LOGIN_RATE_LIMIT_PER_MINUTE`,
 * default 5, FR-15). An invalid value (not a whole number, below 1) stops the
 * start-up instead of silently switching the limit off.
 */
export function readLoginRateLimit(env: NodeJS.ProcessEnv = process.env): number {
  return loadConfig(env).LOGIN_RATE_LIMIT_PER_MINUTE;
}

/**
 * The counter key of D-02: client address **and** submitted username, one
 * counter per pair. Another username from the same address, or the same
 * username from another address, has its own counter (AC-04.2).
 *
 * - The address goes through `ipKeyGenerator`, which maps an IPv6 address to
 *   its /56 network: one IPv6 customer owns a whole block and could otherwise
 *   get a fresh counter with every address of it.
 * - The username is used exactly as submitted, because the account lookup is
 *   case-sensitive too. It is JSON-encoded so that no username can be crafted
 *   to collide with the key of another address.
 */
export function loginKey(address: string | undefined, username: unknown): string {
  const client = address === undefined || address === '' ? 'unknown' : ipKeyGenerator(address);
  return `${client}|${JSON.stringify(typeof username === 'string' ? username : '')}`;
}

function loginKeyOf(request: Request): string {
  // The contract validator runs first, so the body is a LoginRequest here.
  const body = request.body as { username?: unknown } | undefined;
  return loginKey(request.ip, body?.username);
}

interface Counter {
  totalHits: number;
  resetAt: number;
}

/**
 * In-memory counters with the window of D-02: it is fixed and starts with the
 * first failed attempt of a key. The limiter counts every login when it comes
 * in and takes the hit back when the login did not fail; a counter that drops
 * to zero is removed, so a successful login never starts a window.
 *
 * One API process is assumed (C4, single `api` container). Expired counters
 * are removed while counting, at most once per window, so the map cannot grow
 * without bound and no timer keeps the process alive.
 */
export class FixedWindowStore implements Store {
  readonly localKeys = true;
  private readonly counters = new Map<string, Counter>();
  private nextSweepAt = 0;

  constructor(private readonly windowMs: number = LOGIN_RATE_LIMIT_WINDOW_MS) {}

  get(key: string): ClientRateLimitInfo | undefined {
    const counter = this.counters.get(key);
    if (counter === undefined || counter.resetAt <= Date.now()) return undefined;
    return { totalHits: counter.totalHits, resetTime: new Date(counter.resetAt) };
  }

  increment(key: string): ClientRateLimitInfo {
    const now = Date.now();
    this.sweep(now);

    let counter = this.counters.get(key);
    if (counter === undefined || counter.resetAt <= now) {
      counter = { totalHits: 0, resetAt: now + this.windowMs };
      this.counters.set(key, counter);
    }
    counter.totalHits += 1;
    return { totalHits: counter.totalHits, resetTime: new Date(counter.resetAt) };
  }

  decrement(key: string): void {
    const counter = this.counters.get(key);
    if (counter === undefined || counter.resetAt <= Date.now()) return;
    counter.totalHits -= 1;
    if (counter.totalHits <= 0) this.counters.delete(key);
  }

  resetKey(key: string): void {
    this.counters.delete(key);
  }

  resetAll(): void {
    this.counters.clear();
  }

  private sweep(now: number): void {
    if (now < this.nextSweepAt) return;
    this.nextSweepAt = now + this.windowMs;
    for (const [key, counter] of this.counters) {
      if (counter.resetAt <= now) this.counters.delete(key);
    }
  }
}

/** Whole seconds left in the window, never below 1 or above the window (D-02: 1 to 60). */
export function retryAfterSeconds(
  resetTime: Date | undefined,
  now: number = Date.now(),
  windowMs: number = LOGIN_RATE_LIMIT_WINDOW_MS,
): number {
  const windowSeconds = Math.ceil(windowMs / 1000);
  if (resetTime === undefined) return windowSeconds;
  return Math.min(windowSeconds, Math.max(1, Math.ceil((resetTime.getTime() - now) / 1000)));
}

export interface LoginRateLimitOptions {
  /** Failed logins answered normally per window. Default: `LOGIN_RATE_LIMIT_PER_MINUTE`. */
  limit?: number;
  /** Window length. Default 60 s (D-02); tests may shorten it. */
  windowMs?: number;
}

/**
 * Rate limit for `POST /auth/login` (US-04, FR-14, D-02).
 *
 * Only failed logins count, that is answers with 401. A successful login is
 * not counted and does not reset the counter; a 400 never gets here and a 500
 * is not the client's guess. So a user who types the right password is never
 * slowed down, while password guessing is: after `limit` failures in the
 * window, the next attempt for the same address and username – and every
 * further one until the window ends, also with the right password – gets a
 * 429 problem with `Retry-After`, before the password is looked at. That
 * keeps the expensive Argon2id verification away from an attacker.
 *
 * Each login is counted when it arrives and the hit is taken back when the
 * answer is not 401, so parallel guesses cannot slip past the limit.
 */
export function createLoginRateLimit(options: LoginRateLimitOptions = {}): RequestHandler {
  const limit = options.limit ?? readLoginRateLimit();
  const windowMs = options.windowMs ?? LOGIN_RATE_LIMIT_WINDOW_MS;

  return rateLimit({
    windowMs,
    limit,
    store: new FixedWindowStore(windowMs),
    keyGenerator: (request) => loginKeyOf(request),
    skipSuccessfulRequests: true,
    requestWasSuccessful: (_request, response) => response.statusCode !== 401,
    // The contract documents `Retry-After` only; it is set by the error handler.
    standardHeaders: false,
    legacyHeaders: false,
    handler: (request, _response, next) => {
      // `rateLimit` is put on the request by express-rate-limit.
      const info = (request as Request & { rateLimit?: ClientRateLimitInfo }).rateLimit;
      next(
        new TooManyRequestsError(
          retryAfterSeconds(info?.resetTime, Date.now(), windowMs),
          TOO_MANY_LOGINS_DETAIL,
        ),
      );
    },
  });
}
