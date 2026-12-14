import type { Schemas } from '@phishguard/contract';
import styles from './TrendBadge.module.css';

type Trend = Schemas['Trend'];

/** Word and arrow of each trend (UI specification, SCR-07). Arrows are drawn on a 24 × 24 grid. */
const TRENDS: Record<Trend, { label: string; arrow: string }> = {
  improving: { label: 'Improving', arrow: 'M12 19V6M6 11l6-6 6 6' },
  flat: { label: 'Flat', arrow: 'M5 12h14M14 7l5 5-5 5' },
  declining: { label: 'Declining', arrow: 'M12 5v13M6 13l6 6 6-6' },
};

interface TrendBadgeProps {
  /** `trend` of a `SessionHistoryItem`; absent for the first completed session of the user. */
  trend?: Trend;
}

/**
 * Trend of one session against the completed session before it (D-05). The value is taken
 * from the API as it is; the client never compares scores itself, because the session
 * before the first row of a page is on another page.
 *
 * The trend is an arrow plus a word, so it does not depend on colour (P5). Without a
 * trend the session is the first one: "First session" and no arrow.
 */
export function TrendBadge({ trend }: TrendBadgeProps) {
  // `Object.hasOwn`: a value the contract does not know is shown like "no trend".
  if (trend === undefined || !Object.hasOwn(TRENDS, trend)) {
    return <span className={styles.none}>First session</span>;
  }
  const { label, arrow } = TRENDS[trend];
  return (
    <span className={`${styles.trend} ${styles[trend]}`} data-trend={trend}>
      <svg className={styles.arrow} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
        <path d={arrow} />
      </svg>
      {label}
    </span>
  );
}
