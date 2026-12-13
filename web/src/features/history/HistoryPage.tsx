import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useEffect, useState, type ReactNode } from 'react';
import { useApi } from '../../auth/AuthContext';
import { Button, ButtonLink } from '../../components/Button';
import { PageTitle, useDocumentTitle } from '../../components/PageTitle';
import { Spinner } from '../../components/Spinner';
import { ErrorState, StateBlock } from '../../components/StateBlock';
import { ROUTES } from '../../routes';
import styles from './HistoryPage.module.css';
import { TrendBadge } from './TrendBadge';
import { formatCompletedAt, HISTORY_PAGE_SIZE, pageRange } from './historyFormat';

function StartSessionLink() {
  return (
    <ButtonLink variant="primary" to={ROUTES.home}>
      Start session
    </ButtonLink>
  );
}

interface PagingButtonProps {
  children: string;
  unavailable: boolean;
  onClick: () => void;
}

/**
 * *Previous* / *Next*. A button that cannot be used is marked with `aria-disabled` and not
 * with `disabled`, so it stays in the reading order and is announced as unavailable
 * (UI specification, SCR-07 accessibility).
 */
function PagingButton({ children, unavailable, onClick }: PagingButtonProps) {
  return (
    <Button
      size="small"
      className={unavailable ? styles.unavailable : undefined}
      aria-disabled={unavailable}
      onClick={() => {
        if (!unavailable) onClick();
      }}
    >
      {children}
    </Button>
  );
}

/**
 * SCR-07 Score history (FLOW-04, FR-48 … FR-50, US-13). Lists the completed sessions of the
 * signed-in user, newest first, one page of 20 at a time (`listMyResults`).
 *
 * The screen shows what the API returns and computes nothing itself: the order, the paging
 * total and the trend of each session against the one before it (D-05) all come from the
 * server. The operation has no user parameter; the server takes the owner from the token,
 * so sessions of other users can never be listed (FR-49).
 *
 * States: no completed session – SCR-11 "nothing here yet" in place of the table; loading
 * another page – the table stays and the paging buttons are unavailable; failure – SCR-11
 * "something went wrong" with *Retry*. A 401 ends the login; the API client handles it.
 */
export function HistoryPage() {
  useDocumentTitle('Score history');
  const api = useApi();
  const [page, setPage] = useState(0);

  const { data, isError, isFetching, isPlaceholderData, refetch } = useQuery({
    queryKey: ['history', 'results', page],
    // The answer is kept together with the page it belongs to, because the rows of the
    // previous page stay on the screen while the next one loads.
    queryFn: async ({ signal }) => ({
      page,
      results: await api.request('listMyResults', {
        query: { limit: HISTORY_PAGE_SIZE, offset: page * HISTORY_PAGE_SIZE },
        signal,
      }),
    }),
    placeholderData: keepPreviousData,
    retry: false,
  });

  const items = data?.results.items ?? [];
  const total = data?.results.total ?? 0;
  const shownPage = data?.page ?? page;
  const lastPage = Math.max(0, Math.ceil(total / HISTORY_PAGE_SIZE) - 1);
  const settled = data !== undefined && !isPlaceholderData;

  // The list got shorter since this page was opened (cannot happen today, sessions are
  // never deleted): fall back to the last page that exists instead of an empty table.
  useEffect(() => {
    if (settled && page > lastPage) setPage(lastPage);
  }, [settled, page, lastPage]);

  const failed = isError && !isFetching;
  const empty = settled && total === 0;
  const showTable = !failed && !empty && items.length > 0;

  let content: ReactNode;
  if (failed) {
    content = <ErrorState onRetry={() => void refetch()} />;
  } else if (empty) {
    content = (
      <StateBlock
        icon="inbox"
        title="You have not completed a session yet"
        action={<StartSessionLink />}
      >
        Finish a session and your scores appear here.
      </StateBlock>
    );
  } else if (showTable) {
    const { from, to } = pageRange(shownPage, items.length);
    const busy = isFetching && isPlaceholderData;
    content = (
      <>
        <section className={styles.tableCard} aria-label="Completed sessions" aria-busy={busy}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th scope="col">Completed</th>
                <th scope="col">Score</th>
                <th scope="col">Correct</th>
                <th scope="col">Trend</th>
              </tr>
            </thead>
            <tbody>
              {items.map((item) => (
                <tr key={item.sessionId}>
                  {/* `data-label` is the column name shown in front of the value on a phone. */}
                  <td data-label="Completed">
                    <time dateTime={item.completedAt}>{formatCompletedAt(item.completedAt)}</time>
                  </td>
                  <td data-label="Score">
                    <strong>{Math.round(item.score)}</strong>
                  </td>
                  <td data-label="Correct">
                    {item.correctCount} of {item.totalScenarios}
                  </td>
                  <td data-label="Trend">
                    <TrendBadge trend={item.trend} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className={styles.tableFoot}>
            <p className={styles.small} role="status">
              Showing {from}–{to} of {total} {total === 1 ? 'session' : 'sessions'}
            </p>
            <div className={styles.paging}>
              <PagingButton
                unavailable={busy || shownPage === 0}
                onClick={() => setPage(shownPage - 1)}
              >
                Previous
              </PagingButton>
              <PagingButton
                unavailable={busy || shownPage >= lastPage}
                onClick={() => setPage(shownPage + 1)}
              >
                Next
              </PagingButton>
            </div>
          </div>
        </section>
        <p className={styles.small}>Trend compares each score with the session before it.</p>
      </>
    );
  } else {
    // First load, or a page past the end until the effect above has moved back.
    content = <Spinner />;
  }

  return (
    <div data-screen="SCR-07" className={styles.screen}>
      <div className={styles.head}>
        <div>
          <PageTitle>Score history</PageTitle>
          <p className={styles.intro}>Your completed sessions, newest first.</p>
        </div>
        {/* One primary action per screen (P6): the empty state brings its own. */}
        {showTable ? <StartSessionLink /> : null}
      </div>
      {content}
    </div>
  );
}
