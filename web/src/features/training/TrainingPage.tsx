import { Navigate } from 'react-router-dom';
import { useDocumentTitle } from '../../components/PageTitle';
import { ROUTES } from '../../routes';
import { ScenarioMessage } from './ScenarioMessage';
import { SessionProgress } from './SessionProgress';
import styles from './TrainingPage.module.css';
import { useTrainingSession } from './trainingSession';

/**
 * SCR-04 Inbox scenario view: the current scenario of the running session with its
 * progress (FLOW-03 step 2). The scenarios come from the `startSession` answer of SCR-03;
 * this screen loads nothing itself. The subject of the message is the `h1` of the screen.
 *
 * The verdict card and the feedback panel (SCR-05) are added beside the message by T-25.
 */
export function TrainingPage() {
  useDocumentTitle('Training session');
  const training = useTrainingSession();
  const scenario = training?.session.scenarios[training.position];

  // Opened without a running session (address typed in, page reloaded): an open session
  // cannot be read again, so the learner starts a new one on SCR-03.
  if (!training || !scenario) {
    return <Navigate to={ROUTES.home} replace />;
  }

  return (
    <div data-screen="SCR-04" className={styles.screen}>
      <SessionProgress current={training.position + 1} total={training.session.scenarios.length} />
      <div className={styles.grid}>
        <ScenarioMessage key={scenario.id} scenario={scenario} />
      </div>
    </div>
  );
}
