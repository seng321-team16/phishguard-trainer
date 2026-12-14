import type { Schemas } from '@phishguard/contract';
import type { ApiClient } from '../../api/client';

export type AdminScenario = Schemas['AdminScenario'];

/**
 * Query key of the scenario library. The form (SCR-09) removes it after a save, so that
 * SCR-08 reads the library again and the table shows the new state.
 */
export const SCENARIO_LIBRARY_KEY = ['admin', 'scenarios'] as const;

/** State handed to SCR-08 when an edit met a 404: it shows "This scenario no longer exists." */
export interface ScenarioListLocationState {
  scenarioMissing: true;
}

export const SCENARIO_MISSING_MESSAGE = 'This scenario no longer exists.';

/** Rows per page of the table on SCR-08. */
export const SCENARIO_PAGE_SIZE = 20;

/** Scenarios asked for per request: the largest `limit` the contract allows. */
export const SCENARIO_FETCH_LIMIT = 100;

/**
 * Reads the whole scenario library with `adminListScenarios`, one request per 100 scenarios.
 *
 * The contract has no search parameter, so the search box of SCR-08 can only work on
 * scenarios the browser already holds. Reading the library once makes the search cover
 * every scenario and not just the page on the screen.
 */
export async function loadScenarioLibrary(
  api: ApiClient,
  signal?: AbortSignal,
): Promise<AdminScenario[]> {
  const scenarios: AdminScenario[] = [];
  for (;;) {
    const page = await api.request('adminListScenarios', {
      query: { limit: SCENARIO_FETCH_LIMIT, offset: scenarios.length },
      signal,
    });
    scenarios.push(...page.items);
    // An empty page ends the loop too, so a total that shrank in between cannot spin it.
    if (page.items.length === 0 || scenarios.length >= page.total) return scenarios;
  }
}

/**
 * Scenarios whose subject, sender name or sender address contains the search text.
 * Upper and lower case are the same; an empty search keeps every scenario.
 */
export function filterScenarios(scenarios: AdminScenario[], search: string): AdminScenario[] {
  const needle = search.trim().toLowerCase();
  if (needle === '') return scenarios;
  return scenarios.filter((scenario) =>
    [scenario.subject, scenario.senderName, scenario.senderAddress].some((value) =>
      value.toLowerCase().includes(needle),
    ),
  );
}

const DIFFICULTY_LABELS: Record<AdminScenario['difficulty'], string> = {
  easy: 'Easy',
  medium: 'Medium',
  hard: 'Hard',
};

export function difficultyLabel(difficulty: AdminScenario['difficulty']): string {
  return DIFFICULTY_LABELS[difficulty];
}

const UPDATED_AT = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
});

/**
 * Day of the last change as on the prototype, "15 Nov 2026", in the time zone of the
 * browser. A value that is not a date is shown as it came instead of "Invalid Date".
 */
export function formatUpdatedAt(updatedAt: string): string {
  const date = new Date(updatedAt);
  if (Number.isNaN(date.getTime())) return updatedAt;
  const parts = Object.fromEntries(
    UPDATED_AT.formatToParts(date).map((part) => [part.type, part.value]),
  );
  return `${parts.day} ${parts.month} ${parts.year}`;
}

/**
 * Who made the last change. The contract gives the identifier of that admin only, and no
 * operation turns an identifier into a name: the signed-in admin is "you", anybody else
 * is shown by the first eight characters of the identifier.
 */
export function updatedByLabel(updatedBy: string, currentUserId: string | undefined): string {
  if (updatedBy === currentUserId) return 'by you';
  return `by admin ${updatedBy.slice(0, 8)}`;
}

/** Numbers *a* and *b* of "Showing a–b of total" for the rows of one page (pages count from 0). */
export function scenarioPageRange(page: number, rowCount: number): { from: number; to: number } {
  const from = page * SCENARIO_PAGE_SIZE + 1;
  return { from, to: from + rowCount - 1 };
}
