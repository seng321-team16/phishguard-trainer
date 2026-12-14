import { useState, type FormEvent } from 'react';
import { useAuth } from '../../auth/AuthContext';
import { Button, ButtonLink } from '../../components/Button';
import { Card } from '../../components/Card';
import { Select } from '../../components/Input';
import { Notice } from '../../components/Notice';
import { PageTitle, useDocumentTitle } from '../../components/PageTitle';
import { ROUTES } from '../../routes';
import styles from './HomePage.module.css';
import {
  DEFAULT_SCENARIO_COUNT,
  MAX_SCENARIO_COUNT,
  MIN_SCENARIO_COUNT,
  useStartSession,
  type StartFailure,
} from './useStartSession';

const SCENARIO_COUNTS = Array.from(
  { length: MAX_SCENARIO_COUNT - MIN_SCENARIO_COUNT + 1 },
  (_unused, index) => MIN_SCENARIO_COUNT + index,
);

/** Messages in plain words: no status code and no technical text (FR-19). */
function failureMessage(failure: StartFailure): string {
  switch (failure.kind) {
    case 'notEnough':
      return 'Not enough scenarios are available. Choose a smaller number.';
    case 'network':
      return 'We could not reach the server. Check your connection and try again.';
    default:
      return 'Something went wrong. Try again.';
  }
}

/** Card "Start a training session": the number of scenarios and the one primary button of SCR-03. */
function StartSessionCard() {
  const { starting, failure, waitSeconds, start } = useStartSession();
  const [scenarioCount, setScenarioCount] = useState(DEFAULT_SCENARIO_COUNT);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void start(scenarioCount);
  }

  const waiting = waitSeconds > 0;
  const retryAfter = failure?.retryAfterSeconds ?? 0;
  let submitLabel = 'Start session';
  if (starting) submitLabel = 'Starting…';
  else if (waiting) submitLabel = `Try again in ${waitSeconds} s`;

  return (
    <Card title="Start a training session">
      <p>
        You get a set of messages one by one. Decide for each one whether it is phishing or
        legitimate, and see right away what gave it away.
      </p>
      <form className={styles.form} onSubmit={handleSubmit}>
        <div className={styles.count}>
          <Select
            id="scenario-count"
            name="scenarioCount"
            label="Number of scenarios"
            hint={`${MIN_SCENARIO_COUNT} to ${MAX_SCENARIO_COUNT}. Ten take about five minutes.`}
            value={scenarioCount}
            disabled={starting}
            onChange={(event) => setScenarioCount(Number(event.target.value))}
          >
            {SCENARIO_COUNTS.map((count) => (
              <option key={count} value={count}>
                {count}
              </option>
            ))}
          </Select>
        </div>
        <div>
          <Button type="submit" variant="primary" disabled={starting || waiting}>
            {submitLabel}
          </Button>
        </div>
        {waiting ? (
          <Notice variant="warning">
            Too many attempts. Try again in {retryAfter} {retryAfter === 1 ? 'second' : 'seconds'}.
          </Notice>
        ) : null}
        {failure !== null && failure.kind !== 'rateLimited' ? (
          <Notice variant="error">{failureMessage(failure)}</Notice>
        ) : null}
      </form>
    </Card>
  );
}

/**
 * SCR-03 Home / Dashboard: starts a training session (FLOW-03 step 1). The administration
 * card is not rendered for a learner at all (FR-61).
 */
export function HomePage() {
  const { user } = useAuth();
  useDocumentTitle('Home');

  return (
    <div data-screen="SCR-03" className={styles.screen}>
      <div>
        <PageTitle>Welcome back{user === null ? '' : `, ${user.username}`}</PageTitle>
        <p className={styles.intro}>
          Practise spotting phishing messages. Nothing here is a real email.
        </p>
      </div>
      <div className={styles.cards}>
        <StartSessionCard />
      </div>
      {user?.role === 'admin' ? (
        <Card title="Administration">
          <p className={styles.muted}>
            Only administrators see this card and the two navigation entries.
          </p>
          <div className={styles.row}>
            <ButtonLink to={ROUTES.adminScenarios}>Manage scenarios</ButtonLink>
            <ButtonLink to={ROUTES.adminStats}>View statistics</ButtonLink>
          </div>
        </Card>
      ) : null}
    </div>
  );
}
