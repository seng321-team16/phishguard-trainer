import { useId } from 'react';
import styles from './SessionProgress.module.css';

interface SessionProgressProps {
  /** Number of the scenario that is shown, starting at 1. */
  current: number;
  /** Number of scenarios of the session. */
  total: number;
  /** The scenario that is shown has its feedback (SCR-05): the text adds "– answered". */
  answered?: boolean;
}

/** "Scenario n of N" above a bar. The text carries the information; the bar is an extra. */
export function SessionProgress({ current, total, answered = false }: SessionProgressProps) {
  const textId = useId();
  const percent = total > 0 ? Math.min(100, Math.max(0, (current / total) * 100)) : 0;

  return (
    <div>
      <p id={textId} className={styles.text}>
        Scenario {current} of {total}
        {answered ? ' – answered' : ''}
      </p>
      <div
        className={styles.track}
        role="progressbar"
        aria-labelledby={textId}
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={current}
      >
        <div className={styles.bar} style={{ width: `${percent}%` }} />
      </div>
    </div>
  );
}
