import type { Schemas } from '@phishguard/contract';
import { useQuery } from '@tanstack/react-query';
import { useId, type ReactNode } from 'react';
import { useApi } from '../../auth/AuthContext';
import { Button } from '../../components/Button';
import { Icon } from '../../components/Icon';
import { PageTitle, useDocumentTitle } from '../../components/PageTitle';
import { Spinner } from '../../components/Spinner';
import { ErrorState, StateBlock } from '../../components/StateBlock';
import styles from './StatsPage.module.css';

type Stats = Schemas['Stats'];

/** Most rows the table shows (UI specification, SCR-10: "at most five rows"). */
export const HARDEST_SCENARIOS_SHOWN = 5;

/** `correctRate` (0–1) as a whole percentage between 0 and 100. */
export function correctRatePercent(correctRate: number): number {
  return Math.min(100, Math.max(0, Math.round(correctRate * 100)));
}

/** The average score with one decimal, as on the prototype ("71.4"). */
export function formatAverageScore(averageScore: number): string {
  return averageScore.toFixed(1);
}

/**
 * The rows of the table: lowest share of correct verdicts first, five at most. The server
 * already answers in this order; sorting again keeps the screen right if it ever does not.
 */
export function hardestScenarioRows(
  scenarios: Stats['hardestScenarios'],
): Stats['hardestScenarios'] {
  return [...scenarios]
    .sort((a, b) => a.correctRate - b.correctRate)
    .slice(0, HARDEST_SCENARIOS_SHOWN);
}

interface StatTileProps {
  label: string;
  children: ReactNode;
}

/** One figure. The tile is a section named by its label, so it is read as "Users, 42". */
function StatTile({ label, children }: StatTileProps) {
  const labelId = useId();
  return (
    <section className={styles.tile} aria-labelledby={labelId}>
      <p id={labelId} className={styles.statLabel}>
        {label}
      </p>
      <p className={styles.statValue}>{children}</p>
    </section>
  );
}

/**
 * SCR-10 Admin statistics (FLOW-06, FR-65 … FR-67, US-16). Shows the totals of all users
 * and the scenarios that are answered wrong most often (`adminGetStats`).
 *
 * The route sits behind `RequireRole(['admin'])`, so the screen is never rendered for a
 * learner and calls nothing. That guard only decides what the browser shows: the server
 * checks the admin role again and answers 403 otherwise.
 *
 * The answer holds aggregates only. Nothing on the screen is a link and no figure can be
 * traced to one person (FR-66).
 *
 * States: no answers yet – SCR-11 "No answers yet" in place of the table, the tiles show
 * what the server counted; refreshing – the figures stay and *Refresh* is unavailable;
 * failure – SCR-11 "something went wrong" with *Retry*.
 */
export function StatsPage() {
  useDocumentTitle('Statistics');
  const api = useApi();

  const { data, isError, isFetching, refetch } = useQuery({
    queryKey: ['admin', 'stats'],
    queryFn: ({ signal }) => api.request('adminGetStats', { signal }),
    retry: false,
  });

  const failed = isError && !isFetching;

  let content: ReactNode;
  if (failed) {
    content = <ErrorState onRetry={() => void refetch()} />;
  } else if (data === undefined) {
    content = <Spinner />;
  } else {
    const rows = hardestScenarioRows(data.hardestScenarios);
    content = (
      <>
        <div className={styles.tiles}>
          <StatTile label="Users">{data.totalUsers}</StatTile>
          <StatTile label="Completed sessions">{data.totalSessions}</StatTile>
          <StatTile label="Average score">
            {formatAverageScore(data.averageScore)} <span className={styles.unit}>/ 100</span>
          </StatTile>
        </div>
        {rows.length === 0 ? (
          <StateBlock icon="inbox" title="No answers yet">
            The hardest scenarios appear here after learners have answered some.
          </StateBlock>
        ) : (
          <section className={styles.tableCard}>
            <table className={styles.table}>
              <caption>
                Hardest scenarios{' '}
                <span className={styles.captionNote}>– lowest share of correct verdicts</span>
              </caption>
              <thead>
                <tr>
                  <th scope="col">Subject</th>
                  <th scope="col">Correct verdicts</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((scenario) => {
                  const percent = correctRatePercent(scenario.correctRate);
                  return (
                    <tr key={scenario.scenarioId}>
                      <td className={styles.subject}>{scenario.subject}</td>
                      <td>
                        <span className={styles.rate}>
                          {/* The percentage is text; the bar is decoration (P5). */}
                          <strong className={styles.rateText}>{percent} %</strong>
                          <span className={styles.rateTrack} aria-hidden="true">
                            <span className={styles.rateBar} style={{ width: `${percent}%` }} />
                          </span>
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </section>
        )}
      </>
    );
  }

  return (
    <div data-screen="SCR-10" className={styles.screen}>
      <div className={styles.head}>
        <div>
          <PageTitle>Statistics</PageTitle>
          <p className={styles.intro}>
            Totals for all users. No figure can be traced to one person.
          </p>
        </div>
        {/* `aria-disabled`, not `disabled`: the button keeps the focus while it refreshes. */}
        <Button
          className={isFetching ? styles.unavailable : undefined}
          aria-disabled={isFetching}
          onClick={() => {
            if (!isFetching) void refetch();
          }}
        >
          <Icon name="retry" />
          Refresh
        </Button>
      </div>
      {content}
    </div>
  );
}
