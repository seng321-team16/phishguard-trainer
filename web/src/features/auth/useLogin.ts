import { useCallback, useEffect, useState } from 'react';
import { isApiError } from '../../api/problem';
import { useAuth, type Credentials } from '../../auth/AuthContext';

/**
 * Why a login did not succeed, as far as the screen needs to know:
 * - `invalid`: 400, the request was malformed (UC-02 2c);
 * - `credentials`: 401, unknown user or wrong password – the API does not say which (FR-07);
 * - `rateLimited`: 429, too many failed attempts for this address and username (D-02);
 * - `network`: no answer arrived;
 * - `unexpected`: anything else.
 */
export type LoginFailureKind = 'invalid' | 'credentials' | 'rateLimited' | 'network' | 'unexpected';

export interface LoginFailure {
  kind: LoginFailureKind;
  /** Seconds of the `Retry-After` header; set for `rateLimited` only. */
  retryAfterSeconds?: number;
}

/** Wait used when a 429 answer carries no usable `Retry-After` header: the length of the window (D-02). */
export const DEFAULT_RETRY_SECONDS = 60;

function toFailure(error: unknown): LoginFailure {
  if (!isApiError(error)) return { kind: 'unexpected' };
  if (error.isNetworkError) return { kind: 'network' };
  switch (error.status) {
    case 400:
      return { kind: 'invalid' };
    case 401:
      return { kind: 'credentials' };
    case 429:
      return {
        kind: 'rateLimited',
        retryAfterSeconds: Math.max(1, error.retryAfterSeconds ?? DEFAULT_RETRY_SECONDS),
      };
    default:
      return { kind: 'unexpected' };
  }
}

export interface UseLogin {
  /** A login request is on its way. */
  submitting: boolean;
  /** The last failure; a new object for every failed attempt, `null` after a new attempt started. */
  failure: LoginFailure | null;
  /** Seconds left until the rate limit allows the next attempt; `0` when there is no wait. */
  waitSeconds: number;
  /**
   * `login`, then `getCurrentUser` through the session (FLOW-02 steps 1–4). Resolves with
   * `null` on success – the session then holds the token in memory and the route guard opens
   * SCR-03 – or with the failure. Sends nothing while a request is running or a wait is on.
   */
  submit: (credentials: Credentials) => Promise<LoginFailure | null>;
}

/** State of the login form of SCR-01: the request, its failure and the rate-limit countdown. */
export function useLogin(): UseLogin {
  const { login } = useAuth();
  const [submitting, setSubmitting] = useState(false);
  const [failure, setFailure] = useState<LoginFailure | null>(null);
  const [waitSeconds, setWaitSeconds] = useState(0);

  useEffect(() => {
    if (waitSeconds <= 0) return undefined;
    const timer = setTimeout(() => setWaitSeconds((seconds) => seconds - 1), 1000);
    return () => clearTimeout(timer);
  }, [waitSeconds]);

  const submit = useCallback(
    async (credentials: Credentials) => {
      // Attempts during the wait would only be answered 429 again.
      if (submitting || waitSeconds > 0) return failure;

      setFailure(null);
      setSubmitting(true);
      try {
        await login(credentials);
        return null;
      } catch (error) {
        const result = toFailure(error);
        setFailure(result);
        if (result.kind === 'rateLimited') setWaitSeconds(result.retryAfterSeconds ?? 0);
        return result;
      } finally {
        setSubmitting(false);
      }
    },
    [login, submitting, waitSeconds, failure],
  );

  return { submitting, failure, waitSeconds, submit };
}
