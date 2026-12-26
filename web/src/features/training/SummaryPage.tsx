import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { isApiError } from '../../api/problem';
import { useApi } from '../../auth/AuthContext';
import { ButtonLink } from '../../components/Button';
import { Card } from '../../components/Card';
import { PageTitle, useDocumentTitle } from '../../components/PageTitle';
import { Spinner } from '../../components/Spinner';
import { ErrorState, NotFoundState } from '../../components/StateBlock';
import { ROUTES } from '../../routes';
import styles from './SummaryPage.module.css';
import {
  setTrainingState,
  useTrainingSession,
  type ScenarioAnswer,
  type ScenarioPublic,
  type TrainingState,
  type Verdict,
} from './trainingSession';

/**
 * Why `completeSession` gave no result, as far as the screen needs to know (FLOW-03 step 5):
 * - `unanswered`: 409, scenarios of the session have no answer yet (UC-03 8c, D-04);
 * - `alreadyCompleted`: 409, the session was completed before (UC-03 8a);
 * - `notFound`: 404, no such session (UC-03 8b);
 * - `failed`: no answer arrived, or anything else; the learner can try again.
 * A 401 ends the login and a 403 opens SCR-11; the API client handles both (`handled`).
 */
type CompleteFailure = 'unanswered' | 'alreadyCompleted' | 'notFound' | 'failed' | 'handled';

function toFailure(error: unknown): CompleteFailure {
  if (!isApiError(error) || error.isNetworkError) return 'failed';
  switch (error.status) {
    case 401:
    case 403:
      return 'handled';
    case 404:
      return 'notFound';
    case 409:
      // The contract uses 409 for both cases and tells them apart in `detail` only.
      // Anything that does not name unanswered scenarios is "already completed".
      return /unanswered/i.test(error.detail ?? '') ? 'unanswered' : 'alreadyCompleted';
    default:
      return 'failed';
  }
}

const VERDICT_NAMES: Record<Verdict, string> = { phishing: 'Phishing', legitimate: 'Legitimate' };

function VerdictBadge({ verdict }: { verdict: Verdict }) {
  return <span className={`${styles.badge} ${styles[verdict]}`}>{VERDICT_NAMES[verdict]}</span>;
}

function scenarios(count: number): string {
  return count === 1 ? '1 scenario' : `${count} scenarios`;
}

interface WrongScenario {
  scenario: ScenarioPublic;
  answer: ScenarioAnswer;
}

/** The wrongly answered scenarios, in the order of the session, from the feedback of SCR-05. */
function wrongScenarios(training: TrainingState): WrongScenario[] {
  return training.session.scenarios.flatMap((scenario) => {
    const answer = training.answers?.[scenario.id];
    return answer && !answer.feedback.correct ? [{ scenario, answer }] : [];
  });
}

/**
 * SCR-06 Session summary (FLOW-03 steps 5 to 7, FR-47). Opening the screen completes the
 * session with `completeSession` and shows its `SessionResult`: the score, "x of N correct"
 * and the scenarios the learner got wrong, each with both verdicts and its explanation, so
 * that the misses can be reviewed once more (AC-12.1). With no miss the screen says so
 * (AC-12.2).
 *
 * The list is built from the feedback already received on SCR-05; the contract has no
 * operation to read it again. A scenario whose feedback never reached this tab (409
 * "already answered" on SCR-04) counts in the score but cannot be listed; a line says so.
 *
 * The result is kept in the query cache under the session id, so coming back to the screen
 * shows it again instead of completing a second time (which the API answers with 409).
 * Opened without a session (address typed in, reload): SCR-03, the result is in the history.
 */
export function SummaryPage() {
  useDocumentTitle('Session complete');
  const api = useApi();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const training = useTrainingSession();
  const sessionId = training?.session.id;

  const {
    data: result,
    error,
    isFetching,
    refetch,
  } = useQuery({
    queryKey: ['training', 'result', sessionId],
    // No abort signal: a request that was sent must be allowed to finish, because the
    // session is completed on the server even when nobody waits for the answer.
    queryFn: () => api.request('completeSession', { path: { sessionId: sessionId ?? '' } }),
    enabled: sessionId !== undefined,
    retry: false,
    staleTime: Infinity,
    gcTime: Infinity,
  });

  const failure = result === undefined && error !== null && !isFetching ? toFailure(error) : null;
  const firstUnanswered =
    training?.session.scenarios.findIndex((scenario) => !training.answers?.[scenario.id]) ?? -1;

  // 409 unanswered (UC-03 8c): the session stays open and the first scenario without an
  // answer is shown again on SCR-04.
  useEffect(() => {
    if (failure !== 'unanswered' || !training || firstUnanswered < 0) return;
    if (training.position !== firstUnanswered) {
      setTrainingState(queryClient, { ...training, position: firstUnanswered });
    }
    void navigate(ROUTES.training, { replace: true });
  }, [failure, training, firstUnanswered, queryClient, navigate]);

  if (!training) {
    return <Navigate to={ROUTES.home} replace />;
  }
  // 409 already completed (UC-03 8a): the result is listed on SCR-07.
  if (failure === 'alreadyCompleted') {
    return <Navigate to={ROUTES.history} replace />;
  }
  // 404 (UC-03 8b): SCR-11 "not found" with the way back to SCR-03.
  if (failure === 'notFound') {
    return <NotFoundState />;
  }

  if (result === undefined) {
    // `unanswered` with every scenario answered in this tab cannot be repaired by going
    // back, so it is shown like any other failure.
    const failed = failure === 'failed' || (failure === 'unanswered' && firstUnanswered < 0);
    return (
      <div data-screen="SCR-06" className={styles.screen}>
        {failed ? (
          <>
            <PageTitle focusOnMount>Session results</PageTitle>
            <ErrorState onRetry={() => void refetch()} />
          </>
        ) : (
          <Spinner label="Calculating your score…" />
        )}
      </div>
    );
  }

  const wrong = wrongScenarios(training);
  const wrongCount = Math.max(0, result.totalScenarios - result.correctCount);
  const notListed = Math.max(0, wrongCount - wrong.length);

  return (
    <div data-screen="SCR-06" className={styles.screen}>
      <div>
        {/* The title receives focus so that the result is read first. */}
        <PageTitle focusOnMount>Session complete</PageTitle>
        <p className={styles.intro}>Here is how you did in this session.</p>
      </div>

      <Card title="Your score">
        <div className={styles.score}>
          <p>
            <span className={styles.scoreFigure}>{Math.round(result.score)}</span>{' '}
            <span className={styles.scoreUnit}>/ 100</span>
          </p>
          <div>
            <p>
              <strong>
                {result.correctCount} of {result.totalScenarios} correct
              </strong>
            </p>
            <p className={styles.muted}>
              {wrongCount === 0
                ? 'No scenarios to look at again.'
                : `${scenarios(wrongCount)} to look at again.`}
            </p>
          </div>
        </div>
      </Card>

      <Card title="Scenarios you got wrong">
        {wrongCount === 0 ? <p>You got every scenario right. Nothing was missed.</p> : null}
        {wrong.length > 0 ? (
          <ul className={styles.wrongList}>
            {wrong.map(({ scenario, answer }) => (
              <li key={scenario.id}>
                <p className={styles.subject}>{scenario.subject}</p>
                <dl className={styles.verdicts}>
                  <div>
                    <dt>Your verdict</dt>
                    <dd>
                      <VerdictBadge verdict={answer.verdict} />
                    </dd>
                  </div>
                  <div>
                    <dt>Correct verdict</dt>
                    <dd>
                      <VerdictBadge verdict={answer.feedback.correctVerdict} />
                    </dd>
                  </div>
                </dl>
                {/* Scenario text is rendered as a text node, never as markup (FR-20). */}
                <p className={styles.explanation}>{answer.feedback.explanation}</p>
              </li>
            ))}
          </ul>
        ) : null}
        {notListed > 0 ? (
          <p className={styles.muted}>
            {wrong.length > 0 ? `${scenarios(notListed)} more` : scenarios(notListed)}{' '}
            {notListed === 1 ? 'was' : 'were'} answered wrongly before, so the details cannot be
            shown here.
          </p>
        ) : null}
      </Card>

      <div className={styles.actions}>
        <ButtonLink variant="primary" to={ROUTES.home}>
          Start another session
        </ButtonLink>
        <ButtonLink variant="secondary" to={ROUTES.history}>
          View history
        </ButtonLink>
      </div>
    </div>
  );
}
