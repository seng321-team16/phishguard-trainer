import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { isApiError } from '../../api/problem';
import { useApi } from '../../auth/AuthContext';
import { Button, ButtonLink } from '../../components/Button';
import { Notice } from '../../components/Notice';
import { useDocumentTitle } from '../../components/PageTitle';
import { NotFoundState } from '../../components/StateBlock';
import { ROUTES } from '../../routes';
import { FeedbackPanel } from './FeedbackPanel';
import { ScenarioMessage } from './ScenarioMessage';
import { SessionProgress } from './SessionProgress';
import styles from './TrainingPage.module.css';
import side from './TrainingSide.module.css';
import { setTrainingState, useTrainingSession, type VerdictChoice } from './trainingSession';
import { VerdictControls } from './VerdictControls';

/**
 * Why `submitAnswer` gave no feedback, as far as the screen needs to know (FLOW-03 step 3):
 * - `alreadyAnswered`: 409, the scenario has an answer; the first answer is kept (AC-10.2);
 * - `sessionCompleted`: 409, the session is closed (AC-10.5);
 * - `notFound`: 404, no such session or the scenario is not part of it (AC-10.4);
 * - `network`: no answer arrived; `unexpected`: anything else, including a 400 that the
 *   controls cannot cause.
 * A 401 ends the login and a 403 opens SCR-11; the API client handles both (`handled`).
 */
type SubmitFailure =
  'alreadyAnswered' | 'sessionCompleted' | 'notFound' | 'network' | 'unexpected' | 'handled';

function toFailure(error: unknown): SubmitFailure {
  if (!isApiError(error)) return 'unexpected';
  if (error.isNetworkError) return 'network';
  switch (error.status) {
    case 401:
    case 403:
      return 'handled';
    case 404:
      return 'notFound';
    case 409:
      // The contract uses 409 for both cases and tells them apart in `detail` only.
      // Anything that does not name a completed session is "already answered".
      return /completed/i.test(error.detail ?? '') ? 'sessionCompleted' : 'alreadyAnswered';
    default:
      return 'unexpected';
  }
}

const ALREADY_ANSWERED = 'You already answered this scenario. Your first answer is kept.';

/**
 * SCR-04 Inbox scenario view with the feedback panel SCR-05 (FLOW-03 steps 2 to 5). The
 * message is on the left (above on a phone); the side column holds the verdict card and,
 * after `submitAnswer`, the feedback in its place, so every red flag can be compared with
 * the message (AC-10.6). The scenarios come from the `startSession` answer of SCR-03.
 *
 * After the last scenario *See results* opens SCR-06, which completes the session (T-29).
 */
export function TrainingPage() {
  useDocumentTitle('Training session');
  const api = useApi();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const training = useTrainingSession();
  const [submitting, setSubmitting] = useState(false);
  const [failure, setFailure] = useState<SubmitFailure | null>(null);
  /** Scenario that is shown because the one before it was already answered (409). */
  const [skippedTo, setSkippedTo] = useState<string | null>(null);

  const scenario = training?.session.scenarios[training.position];

  // Opened without a running session (address typed in, page reloaded): an open session
  // cannot be read again, so the learner starts a new one on SCR-03.
  if (!training || !scenario) {
    return <Navigate to={ROUTES.home} replace />;
  }
  // 404 (UC-03 5c): SCR-11 "not found" with the way back to SCR-03.
  if (failure === 'notFound') {
    return <NotFoundState />;
  }

  const total = training.session.scenarios.length;
  const last = training.position === total - 1;
  const answer = training.answers?.[scenario.id];
  const state = training;
  const current = scenario;

  function showNext() {
    setFailure(null);
    setTrainingState(queryClient, { ...state, position: state.position + 1 });
  }

  function leaveForResults() {
    void navigate(ROUTES.summary);
  }

  async function submit(choice: VerdictChoice) {
    if (submitting) return;
    setSubmitting(true);
    setFailure(null);
    setSkippedTo(null);
    try {
      const feedback = await api.request('submitAnswer', {
        path: { sessionId: state.session.id },
        body: { scenarioId: current.id, ...choice },
      });
      setTrainingState(queryClient, {
        ...state,
        answers: { ...state.answers, [current.id]: { ...choice, feedback } },
      });
    } catch (error) {
      const result = toFailure(error);
      const next = state.session.scenarios[state.position + 1];
      if (result === 'alreadyAnswered' && next) {
        // The flow goes on with the next scenario and says why (UC-03 5a).
        setSkippedTo(next.id);
        setTrainingState(queryClient, { ...state, position: state.position + 1 });
      } else {
        setFailure(result);
      }
    } finally {
      setSubmitting(false);
    }
  }

  let sideColumn;
  if (answer) {
    sideColumn = (
      <FeedbackPanel
        key={`feedback-${current.id}`}
        answer={answer}
        last={last}
        onNext={last ? leaveForResults : showNext}
      />
    );
  } else if (failure === 'sessionCompleted') {
    sideColumn = (
      <section className={side.side} aria-label="Your verdict">
        <Notice variant="info">
          This session is already completed, so no more answers can be added. Your result is in the
          score history.
        </Notice>
        <ButtonLink variant="primary" block to={ROUTES.history}>
          View score history
        </ButtonLink>
      </section>
    );
  } else if (failure === 'alreadyAnswered') {
    // Already answered and no scenario is left: the only way on is the result.
    sideColumn = (
      <section className={side.side} aria-label="Your verdict">
        <Notice variant="info">{ALREADY_ANSWERED}</Notice>
        <Button variant="primary" block onClick={leaveForResults}>
          See results
        </Button>
      </section>
    );
  } else {
    let notice = null;
    if (failure === 'network') {
      notice = (
        <Notice variant="error">
          We could not reach the server, so your verdict was not sent. Check your connection and
          submit again.
        </Notice>
      );
    } else if (failure === 'unexpected') {
      notice = (
        <Notice variant="error">
          Something went wrong and your verdict was not sent. Submit it again.
        </Notice>
      );
    } else if (skippedTo === current.id) {
      notice = <Notice variant="info">{ALREADY_ANSWERED} This is the next scenario.</Notice>;
    }
    sideColumn = (
      <VerdictControls
        key={`verdict-${current.id}`}
        submitting={submitting}
        notice={notice}
        onSubmit={(choice) => void submit(choice)}
      />
    );
  }

  return (
    <div data-screen="SCR-04" className={styles.screen}>
      <SessionProgress current={training.position + 1} total={total} answered={Boolean(answer)} />
      <div className={styles.grid}>
        {/* From the second scenario on, focus moves to the subject of the new message. */}
        {/* The keys differ from the keys of the side column: siblings must not share one. */}
        <ScenarioMessage
          key={`message-${current.id}`}
          scenario={current}
          focusSubject={training.position > 0}
        />
        {sideColumn}
      </div>
    </div>
  );
}
