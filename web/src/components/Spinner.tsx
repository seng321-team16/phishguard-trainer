import { useEffect, useState } from 'react';
import styles from './Spinner.module.css';

interface SpinnerProps {
  label?: string;
  /** Wait before anything is shown, so a fast answer causes no flash (UI specification, section 5). */
  delayMs?: number;
}

/** Loading state of a content area: a small ring and the text "Loading…", announced politely. */
export function Spinner({ label = 'Loading…', delayMs = 300 }: SpinnerProps) {
  const [visible, setVisible] = useState(delayMs <= 0);

  useEffect(() => {
    if (delayMs <= 0) return undefined;
    const timer = setTimeout(() => setVisible(true), delayMs);
    return () => clearTimeout(timer);
  }, [delayMs]);

  return (
    <div role="status" className={styles.spinner}>
      {visible ? (
        <>
          <span className={styles.ring} aria-hidden="true" />
          <span>{label}</span>
        </>
      ) : null}
    </div>
  );
}
