import { useEffect, useState } from 'react';
import type { ApiError } from './problem';

/** Wait used when a 429 answer carries no usable `Retry-After` header: the length of the window (D-02). */
export const DEFAULT_RETRY_SECONDS = 60;

/** Seconds to wait after the 429 answer `error`: its `Retry-After`, at least one second. */
export function retrySecondsOf(error: ApiError): number {
  return Math.max(1, error.retryAfterSeconds ?? DEFAULT_RETRY_SECONDS);
}

export interface RetryCountdown {
  /** Seconds left until the rate limit allows the next attempt; `0` when there is no wait. */
  waitSeconds: number;
  /** Starts a wait of `seconds` seconds; `waitSeconds` then counts down to `0`. */
  startWait: (seconds: number) => void;
}

/** The countdown after a 429 answer, shared by every screen that locks its button during the wait. */
export function useRetryCountdown(): RetryCountdown {
  const [waitSeconds, setWaitSeconds] = useState(0);

  useEffect(() => {
    if (waitSeconds <= 0) return undefined;
    const timer = setTimeout(() => setWaitSeconds((seconds) => seconds - 1), 1000);
    return () => clearTimeout(timer);
  }, [waitSeconds]);

  return { waitSeconds, startWait: setWaitSeconds };
}
