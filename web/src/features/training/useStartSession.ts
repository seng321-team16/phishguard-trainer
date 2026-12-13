import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { isApiError } from '../../api/problem';
import { useApi } from '../../auth/AuthContext';
import { ROUTES } from '../../routes';
import { setTrainingState } from './trainingSession';

/** Limits and default of `scenarioCount` in api/openapi.yaml (FR-28, FR-29). */
export const MIN_SCENARIO_COUNT = 1;
export const MAX_SCENARIO_COUNT = 20;
export const DEFAULT_SCENARIO_COUNT = 10;

/** Wait used when a 429 answer carries no usable `Retry-After` header. */
const DEFAULT_RETRY_SECONDS = 60;

/**
 * Why no session was started, as far as SCR-03 needs to know:
 * - `notEnough`: 422, fewer scenarios are available than were asked for (UC-03 2a);
 * - `rateLimited`: 429;
 * - `network`: no answer arrived;
 * - `unexpected`: anything else, including a 400 that the select cannot cause.
 * A 401 ends the login and a 403 opens SCR-11; the API client handles both.
 */
export type StartFailureKind = 'notEnough' | 'rateLimited' | 'network' | 'unexpected';

export interface StartFailure {
  kind: StartFailureKind;
  /** Seconds of the `Retry-After` header; set for `rateLimited` only. */
  retryAfterSeconds?: number;
}

function toFailure(error: unknown): StartFailure {
  if (!isApiError(error)) return { kind: 'unexpected' };
  if (error.isNetworkError) return { kind: 'network' };
  switch (error.status) {
    case 422:
      return { kind: 'notEnough' };
    case 429:
      return {
        kind: 'rateLimited',
        retryAfterSeconds: Math.max(1, error.retryAfterSeconds ?? DEFAULT_RETRY_SECONDS),
      };
    default:
      return { kind: 'unexpected' };
  }
}

export interface UseStartSession {
  /** A `startSession` request is on its way. */
  starting: boolean;
  /** The last failure; `null` after a new attempt started. */
  failure: StartFailure | null;
  /** Seconds left until the rate limit allows the next attempt; `0` when there is no wait. */
  waitSeconds: number;
  /** Starts a session of `scenarioCount` scenarios and opens SCR-04 (FLOW-03 step 1). */
  start: (scenarioCount: number) => Promise<void>;
}

/** State of the card "Start a training session" of SCR-03. */
export function useStartSession(): UseStartSession {
  const api = useApi();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [starting, setStarting] = useState(false);
  const [failure, setFailure] = useState<StartFailure | null>(null);
  const [waitSeconds, setWaitSeconds] = useState(0);

  useEffect(() => {
    if (waitSeconds <= 0) return undefined;
    const timer = setTimeout(() => setWaitSeconds((seconds) => seconds - 1), 1000);
    return () => clearTimeout(timer);
  }, [waitSeconds]);

  const start = useCallback(
    async (scenarioCount: number) => {
      // Attempts during the wait would only be answered 429 again.
      if (starting || waitSeconds > 0) return;

      setFailure(null);
      setStarting(true);
      try {
        const session = await api.request('startSession', { body: { scenarioCount } });
        setTrainingState(queryClient, { session, position: 0 });
        navigate(ROUTES.training);
      } catch (error) {
        const result = toFailure(error);
        setFailure(result);
        if (result.kind === 'rateLimited') setWaitSeconds(result.retryAfterSeconds ?? 0);
        setStarting(false);
      }
    },
    [api, queryClient, navigate, starting, waitSeconds],
  );

  return { starting, failure, waitSeconds, start };
}
