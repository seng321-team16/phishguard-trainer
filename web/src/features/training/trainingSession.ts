import type { Schemas } from '@phishguard/contract';
import { useQuery, type QueryClient } from '@tanstack/react-query';

export type Session = Schemas['Session'];
export type ScenarioPublic = Schemas['ScenarioPublic'];

export type Verdict = Schemas['Verdict'];
export type AnswerFeedback = Schemas['AnswerFeedback'];

/** What the learner sends for one scenario (`AnswerRequest` without the scenario id). */
export interface VerdictChoice {
  verdict: Verdict;
  flaggedIndicators: Schemas['IndicatorCode'][];
}

/** One answered scenario: what the learner sent and the feedback of `submitAnswer`. */
export interface ScenarioAnswer extends VerdictChoice {
  feedback: AnswerFeedback;
}

/** The running training session of this browser tab. */
export interface TrainingState {
  /** Answer of `startSession`: the scenarios without their answer keys (FR-31). */
  session: Session;
  /** Index of the scenario that is shown, starting at 0. */
  position: number;
  /**
   * Answers given so far, by scenario id. The contract has no operation to read feedback
   * again, so SCR-05 and the summary (SCR-06) show what is kept here.
   */
  answers?: Record<string, ScenarioAnswer>;
}

const TRAINING_KEY = ['training', 'session'] as const;

/**
 * Keeps the answer of `startSession` for SCR-04 … SCR-06. The contract has no operation to
 * read an open session again, so the screens after SCR-03 load nothing themselves.
 *
 * The session lives in the query cache, that is in memory only: reloading the page ends it,
 * and logging out removes it together with all other data of the user (`queryClient.clear()`
 * in the auth context).
 */
export function setTrainingState(queryClient: QueryClient, state: TrainingState): void {
  queryClient.setQueryData<TrainingState>(TRAINING_KEY, state);
}

/** The running session, or `null` when none was started in this tab. */
export function useTrainingSession(): TrainingState | null {
  const { data } = useQuery<TrainingState | null>({
    queryKey: TRAINING_KEY,
    // Never fetched: the value is only ever written by `setTrainingState`.
    queryFn: () => null,
    enabled: false,
    staleTime: Infinity,
    gcTime: Infinity,
  });
  return data ?? null;
}
