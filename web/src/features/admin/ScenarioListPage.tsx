import { useQuery } from '@tanstack/react-query';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useLocation } from 'react-router-dom';
import { useAuth } from '../../auth/AuthContext';
import { Button, ButtonLink } from '../../components/Button';
import { Icon } from '../../components/Icon';
import { Input } from '../../components/Input';
import { Notice } from '../../components/Notice';
import { PageTitle, useDocumentTitle } from '../../components/PageTitle';
import { Spinner } from '../../components/Spinner';
import { ErrorState, StateBlock } from '../../components/StateBlock';
import { adminScenarioEditPath, ROUTES } from '../../routes';
import { DeleteScenarioDialog } from './DeleteScenarioDialog';
import styles from './ScenarioListPage.module.css';
import {
  difficultyLabel,
  filterScenarios,
  formatUpdatedAt,
  loadScenarioLibrary,
  SCENARIO_LIBRARY_KEY,
  SCENARIO_MISSING_MESSAGE,
  SCENARIO_PAGE_SIZE,
  scenarioPageRange,
  updatedByLabel,
  type AdminScenario,
  type ScenarioListLocationState,
} from './scenarioList';

function NewScenarioLink() {
  return (
    <ButtonLink variant="primary" to={ROUTES.adminScenarioNew}>
      <Icon name="plus" />
      New scenario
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
 * with `disabled`, so it stays in the reading order and is announced as unavailable.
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
 * SCR-08 Admin scenario list (FLOW-05 steps 1 and 2, FR-58, US-15). Shows the scenario
 * library as a table with a search box and paging, and leads to the form (SCR-09) through
 * *New scenario* and *Edit*.
 *
 * The route sits behind `RequireRole(['admin'])`, so the screen is never rendered for a
 * learner and calls nothing (FR-61). That guard only decides what the browser shows: the
 * server checks the admin role again on `adminListScenarios` and answers 403 otherwise.
 *
 * The library is read once and then searched and paged in the browser, because the
 * contract has no search parameter (see `loadScenarioLibrary`).
 *
 * States: empty library – SCR-11 "No scenarios yet" with *New scenario*; search without a
 * match – a message with *Clear search*; failure – SCR-11 "something went wrong" with
 * *Retry*.
 *
 * *Delete* on a row opens the confirmation dialog (`DeleteScenarioDialog`, FR-60); nothing
 * is sent before the admin confirms there. After a delete the row that held the focus is
 * gone, so focus moves to the title of the screen instead of being lost.
 */
export function ScenarioListPage() {
  useDocumentTitle('Scenarios');
  const { api, user } = useAuth();
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(0);
  // Set by the form (SCR-09) when the scenario to edit was gone (FLOW-05 steps 5 and 6, 404).
  const locationState = useLocation().state as Partial<ScenarioListLocationState> | null;
  // The scenario whose delete is being confirmed; `null` while the dialog is closed.
  const [deleting, setDeleting] = useState<AdminScenario | null>(null);
  // Set when a delete met a 404: somebody else deleted the scenario first (FLOW-05 step 8).
  const [deleteMissing, setDeleteMissing] = useState(false);
  const [deletedCount, setDeletedCount] = useState(0);
  const screenRef = useRef<HTMLDivElement>(null);
  const scenarioMissing = deleteMissing || locationState?.scenarioMissing === true;

  // Runs after the dialog has closed and handed focus back to the row, which is about to go.
  useEffect(() => {
    if (deletedCount > 0) screenRef.current?.querySelector('h1')?.focus();
  }, [deletedCount]);

  const { data, isError, isFetching, refetch } = useQuery({
    queryKey: SCENARIO_LIBRARY_KEY,
    queryFn: ({ signal }) => loadScenarioLibrary(api, signal),
    retry: false,
  });

  const searching = search.trim() !== '';
  const matches = filterScenarios(data ?? [], search);
  const lastPage = Math.max(0, Math.ceil(matches.length / SCENARIO_PAGE_SIZE) - 1);
  // The list can get shorter under the current page (a search, later a delete).
  const shownPage = Math.min(page, lastPage);
  const rows = matches.slice(shownPage * SCENARIO_PAGE_SIZE, (shownPage + 1) * SCENARIO_PAGE_SIZE);

  const failed = isError && !isFetching;
  const empty = data !== undefined && data.length === 0;
  const loaded = !failed && data !== undefined && data.length > 0;

  let content: ReactNode;
  if (failed) {
    content = <ErrorState onRetry={() => void refetch()} />;
  } else if (empty) {
    content = (
      <StateBlock icon="inbox" title="No scenarios yet" action={<NewScenarioLink />}>
        Add the first scenario so that training sessions have something to show.
      </StateBlock>
    );
  } else if (!loaded) {
    content = <Spinner />;
  } else {
    const { from, to } = scenarioPageRange(shownPage, rows.length);
    const noun = matches.length === 1 ? 'scenario' : 'scenarios';
    content = (
      <>
        <div className={styles.search}>
          <Input
            type="search"
            label="Search scenarios"
            hint="Searches the subject, the sender name and the sender address."
            autoComplete="off"
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              setPage(0);
            }}
          />
        </div>
        {rows.length === 0 ? (
          <StateBlock
            icon="search"
            title="No scenario matches your search"
            action={
              <Button
                onClick={() => {
                  setSearch('');
                  setPage(0);
                }}
              >
                Clear search
              </Button>
            }
          >
            Try another word, or clear the search to see every scenario.
          </StateBlock>
        ) : (
          <section className={styles.tableCard} aria-label="All scenarios">
            <table className={styles.table}>
              <thead>
                <tr>
                  <th scope="col">Subject</th>
                  <th scope="col">Sender</th>
                  <th scope="col">Verdict</th>
                  <th scope="col">Difficulty</th>
                  <th scope="col">Updated</th>
                  <th scope="col">Actions</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((scenario) => (
                  <tr key={scenario.id}>
                    {/* `data-label` is the column name shown in front of the value on a phone. */}
                    <td data-label="Subject">
                      <strong className={styles.subject}>{scenario.subject}</strong>
                    </td>
                    <td data-label="Sender">
                      <span>
                        {scenario.senderName}
                        <span className={styles.cellSub}>{scenario.senderAddress}</span>
                      </span>
                    </td>
                    <td data-label="Verdict">
                      {/* The badge contains the word; the colour is an extra (P5). */}
                      <span
                        className={`${styles.badge} ${
                          scenario.isPhishing ? styles.phishing : styles.legitimate
                        }`}
                      >
                        {scenario.isPhishing ? 'Phishing' : 'Legitimate'}
                      </span>
                    </td>
                    <td data-label="Difficulty">{difficultyLabel(scenario.difficulty)}</td>
                    <td data-label="Updated">
                      <span>
                        <time className={styles.nowrap} dateTime={scenario.updatedAt}>
                          {formatUpdatedAt(scenario.updatedAt)}
                        </time>
                        <span className={styles.cellSub}>
                          {updatedByLabel(scenario.updatedBy, user?.id)}
                        </span>
                      </span>
                    </td>
                    <td data-label="Actions">
                      <span className={styles.actions}>
                        <ButtonLink
                          size="small"
                          to={adminScenarioEditPath(scenario.id)}
                          aria-label={`Edit: ${scenario.subject}`}
                        >
                          Edit
                        </ButtonLink>
                        {/* Opens the confirmation dialog; nothing is sent yet (FR-60). */}
                        <Button
                          size="small"
                          variant="dangerOutline"
                          aria-label={`Delete: ${scenario.subject}`}
                          onClick={() => {
                            setDeleteMissing(false);
                            setDeleting(scenario);
                          }}
                        >
                          Delete
                        </Button>
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className={styles.tableFoot}>
              <p className={styles.small} role="status">
                Showing {from}–{to} of {matches.length} {searching ? `matching ${noun}` : noun}
              </p>
              <div className={styles.paging}>
                <PagingButton unavailable={shownPage === 0} onClick={() => setPage(shownPage - 1)}>
                  Previous
                </PagingButton>
                <PagingButton
                  unavailable={shownPage >= lastPage}
                  onClick={() => setPage(shownPage + 1)}
                >
                  Next
                </PagingButton>
              </div>
            </div>
          </section>
        )}
      </>
    );
  }

  return (
    <div ref={screenRef} data-screen="SCR-08" className={styles.screen}>
      <div className={styles.head}>
        <div>
          <PageTitle>Scenarios</PageTitle>
          <p className={styles.intro}>The scenario library that training sessions draw from.</p>
        </div>
        {/* One primary action per screen (P6): the empty state brings its own. */}
        {empty && !failed ? null : <NewScenarioLink />}
      </div>
      {scenarioMissing ? <Notice variant="info">{SCENARIO_MISSING_MESSAGE}</Notice> : null}
      {content}
      {deleting !== null ? (
        <DeleteScenarioDialog
          scenario={deleting}
          onClose={() => setDeleting(null)}
          onDeleted={() => {
            setDeleting(null);
            setDeletedCount((count) => count + 1);
          }}
          onMissing={() => {
            setDeleting(null);
            setDeleteMissing(true);
          }}
        />
      ) : null}
    </div>
  );
}
