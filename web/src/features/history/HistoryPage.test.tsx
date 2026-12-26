import type { Schemas } from '@phishguard/contract';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { App } from '../../App';
import { ROUTES } from '../../routes';
import {
  jsonResponse,
  LEARNER,
  mockApi,
  problemResponse,
  renderWithProviders,
  requestHeader,
  TEST_TOKEN,
} from '../../test/helpers';
import { formatCompletedAt, HISTORY_PAGE_SIZE, pageRange } from './historyFormat';

type HistoryItem = Schemas['SessionHistoryItem'];

const RESULTS = 'GET /me/results';

/** One row; `number` makes the session id and the completion minute unique. */
function item(number: number, overrides: Partial<HistoryItem> = {}): HistoryItem {
  return {
    sessionId: `00000000-0000-4000-8000-${String(number).padStart(12, '0')}`,
    completedAt: new Date(Date.UTC(2026, 10, 1, 9, 0) + number * 60_000).toISOString(),
    totalScenarios: 10,
    correctCount: 8,
    score: 80,
    trend: 'flat',
    ...overrides,
  };
}

/** `count` sessions, newest first, as the API returns them; the oldest one has no trend. */
function history(count: number): HistoryItem[] {
  return Array.from({ length: count }, (_unused, index) => {
    const number = count - index;
    return number === 1 ? item(number, { trend: undefined }) : item(number);
  });
}

function resultsCalls(fetchMock: ReturnType<typeof mockApi>): URL[] {
  return fetchMock.mock.calls
    .map(([input]) => new URL(String(input), 'http://localhost'))
    .filter((url) => url.pathname.endsWith('/me/results'));
}

/** Fake `listMyResults` over `all`: answers the page that `limit` and `offset` ask for. */
function openHistory(all: HistoryItem[]) {
  const fetchMock = mockApi(LEARNER, {
    [RESULTS]: () => {
      const url = resultsCalls(fetchMock).at(-1);
      const limit = Number(url?.searchParams.get('limit'));
      const offset = Number(url?.searchParams.get('offset'));
      return jsonResponse({ items: all.slice(offset, offset + limit), total: all.length });
    },
  });
  const view = renderWithProviders(<App />, { route: ROUTES.history, signedIn: true });
  return { fetchMock, ...view };
}

function pagingButton(name: 'Previous' | 'Next') {
  return screen.getByRole('button', { name });
}

describe('HistoryPage (SCR-07)', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('shows the empty state with Start session in place of the table', async () => {
    const { container } = openHistory([]);

    expect(
      await screen.findByRole('heading', {
        level: 2,
        name: 'You have not completed a session yet',
      }),
    ).toBeInTheDocument();
    expect(screen.getByText('Finish a session and your scores appear here.')).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1, name: 'Score history' })).toBeInTheDocument();
    expect(container.querySelector('[data-screen="SCR-07"]')).not.toBeNull();
    await waitFor(() => expect(document.title).toBe('Score history – PhishGuard Trainer'));

    // No table, no paging, and exactly one primary action.
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Next' })).not.toBeInTheDocument();
    expect(screen.queryByText(/^Showing/)).not.toBeInTheDocument();
    const start = screen.getAllByRole('link', { name: 'Start session' });
    expect(start).toHaveLength(1);
    expect(start[0]).toHaveAttribute('href', ROUTES.home);
  });

  it('opens SCR-03 from the empty state', async () => {
    openHistory([]);

    fireEvent.click(await screen.findByRole('link', { name: 'Start session' }));

    expect(await screen.findByRole('button', { name: 'Start session' })).toBeInTheDocument();
  });

  it('shows the trend badge of each session as an arrow with a word', async () => {
    openHistory([
      item(4, { score: 90, correctCount: 9, trend: 'improving' }),
      item(3, { score: 80, correctCount: 8, trend: 'flat' }),
      item(2, { score: 80, correctCount: 8, trend: 'declining' }),
      item(1, { score: 90, correctCount: 9, trend: undefined }),
    ]);

    const table = await screen.findByRole('table');
    const rows = within(table).getAllByRole('row').slice(1);
    expect(rows).toHaveLength(4);
    const trendCells = rows.map((row) => within(row).getAllByRole('cell')[3] as HTMLElement);

    for (const [index, [trend, word]] of (
      [
        ['improving', 'Improving'],
        ['flat', 'Flat'],
        ['declining', 'Declining'],
      ] as const
    ).entries()) {
      const cell = trendCells[index] as HTMLElement;
      expect(cell).toHaveTextContent(new RegExp(`^${word}$`));
      expect(cell.querySelector(`[data-trend="${trend}"]`)).not.toBeNull();
      // The arrow is decoration; the word carries the information.
      expect(cell.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
    }

    // The oldest session: no trend in the answer, so "First session" and no arrow.
    const first = trendCells[3] as HTMLElement;
    expect(first).toHaveTextContent(/^First session$/);
    expect(first.querySelector('svg')).toBeNull();
    expect(first.querySelector('[data-trend]')).toBeNull();

    expect(
      screen.getByText('Trend compares each score with the session before it.'),
    ).toBeInTheDocument();
  });

  it('takes the trend from the API and does not derive it from the scores', async () => {
    // The scores alone would say "declining"; the answer says "improving".
    openHistory([
      item(2, { score: 40, trend: 'improving' }),
      item(1, { score: 90, trend: 'flat' }),
    ]);

    const table = await screen.findByRole('table');
    const [newest, oldest] = within(table).getAllByRole('row').slice(1) as [
      HTMLElement,
      HTMLElement,
    ];
    expect(within(newest).getByText('Improving')).toBeInTheDocument();
    // The last row is not assumed to be the first session either.
    expect(within(oldest).getByText('Flat')).toBeInTheDocument();
    expect(within(table).queryByText('First session')).not.toBeInTheDocument();
  });

  it('lists the sessions in the order of the answer with date, score and correct count', async () => {
    const newest = item(2, {
      completedAt: '2026-11-21T13:05:00.000Z',
      score: 66.7,
      correctCount: 2,
      totalScenarios: 3,
      trend: 'improving',
    });
    const oldest = item(1, { completedAt: '2026-11-15T08:03:00.000Z', score: 50, correctCount: 5 });
    const { fetchMock } = openHistory([newest, oldest]);

    const table = await screen.findByRole('table');
    expect(
      within(table)
        .getAllByRole('columnheader')
        .map((header) => header.textContent),
    ).toEqual(['Completed', 'Score', 'Correct', 'Trend']);
    for (const header of within(table).getAllByRole('columnheader')) {
      expect(header).toHaveAttribute('scope', 'col');
    }

    const rows = within(table).getAllByRole('row').slice(1);
    expect(rows).toHaveLength(2);
    const cells = within(rows[0] as HTMLElement).getAllByRole('cell');
    expect(cells.map((cell) => cell.getAttribute('data-label'))).toEqual([
      'Completed',
      'Score',
      'Correct',
      'Trend',
    ]);
    const time = (cells[0] as HTMLElement).querySelector('time');
    expect(time).toHaveAttribute('datetime', newest.completedAt);
    expect(time).toHaveTextContent(formatCompletedAt(newest.completedAt));
    expect(cells[1]).toHaveTextContent(/^67$/);
    expect(cells[2]).toHaveTextContent(/^2 of 3$/);
    expect(within(rows[1] as HTMLElement).getAllByRole('cell')[2]).toHaveTextContent(/^5 of 10$/);

    expect(screen.getByRole('region', { name: 'Completed sessions' })).toContainElement(table);
    expect(screen.getByRole('link', { name: 'Start session' })).toHaveAttribute(
      'href',
      ROUTES.home,
    );

    // One request: the first page of 20, with the token in the header only.
    const calls = resultsCalls(fetchMock);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.searchParams.get('limit')).toBe('20');
    expect(calls[0]?.searchParams.get('offset')).toBe('0');
    expect(calls[0]?.search).not.toContain(TEST_TOKEN);
    const callIndex = fetchMock.mock.calls.findIndex(([input]) =>
      String(input).includes('/me/results'),
    );
    expect(requestHeader(fetchMock, callIndex, 'Authorization')).toBe(`Bearer ${TEST_TOKEN}`);
  });

  it('marks both paging buttons unavailable when there is one page only', async () => {
    openHistory(history(1));

    expect(await screen.findByText('Showing 1–1 of 1 session')).toBeInTheDocument();
    // `aria-disabled`, not `disabled`: the buttons stay in the reading order.
    for (const name of ['Previous', 'Next'] as const) {
      expect(pagingButton(name)).toHaveAttribute('aria-disabled', 'true');
      expect(pagingButton(name)).not.toBeDisabled();
    }
  });

  it('pages through the history with Next and Previous', async () => {
    const all = history(45);
    const { fetchMock } = openHistory(all);

    expect(await screen.findByText('Showing 1–20 of 45 sessions')).toBeInTheDocument();
    expect(screen.getAllByRole('row')).toHaveLength(1 + HISTORY_PAGE_SIZE);
    expect(pagingButton('Previous')).toHaveAttribute('aria-disabled', 'true');
    expect(pagingButton('Next')).toHaveAttribute('aria-disabled', 'false');

    // An unavailable button sends nothing.
    fireEvent.click(pagingButton('Previous'));
    expect(resultsCalls(fetchMock)).toHaveLength(1);

    fireEvent.click(pagingButton('Next'));
    expect(await screen.findByText('Showing 21–40 of 45 sessions')).toBeInTheDocument();
    expect(resultsCalls(fetchMock).at(-1)?.searchParams.get('offset')).toBe('20');
    expect(resultsCalls(fetchMock).at(-1)?.searchParams.get('limit')).toBe('20');
    expect(pagingButton('Previous')).toHaveAttribute('aria-disabled', 'false');
    expect(pagingButton('Next')).toHaveAttribute('aria-disabled', 'false');

    fireEvent.click(pagingButton('Next'));
    expect(await screen.findByText('Showing 41–45 of 45 sessions')).toBeInTheDocument();
    expect(resultsCalls(fetchMock).at(-1)?.searchParams.get('offset')).toBe('40');
    expect(screen.getAllByRole('row')).toHaveLength(1 + 5);
    expect(pagingButton('Next')).toHaveAttribute('aria-disabled', 'true');
    // The oldest session of all is the last row of the last page.
    expect(screen.getByText('First session')).toBeInTheDocument();

    fireEvent.click(pagingButton('Next'));
    expect(resultsCalls(fetchMock)).toHaveLength(3);

    fireEvent.click(pagingButton('Previous'));
    expect(await screen.findByText('Showing 21–40 of 45 sessions')).toBeInTheDocument();
    expect(screen.queryByText('First session')).not.toBeInTheDocument();
  });

  it('keeps the table and locks the paging buttons while another page loads', async () => {
    const all = history(25);
    const inner = mockApi(LEARNER, {
      [RESULTS]: () => {
        const offset = Number(resultsCalls(inner).at(-1)?.searchParams.get('offset'));
        return jsonResponse({ items: all.slice(offset, offset + 20), total: all.length });
      },
    });
    // The second page is held back until the test lets it through.
    let release: () => void = () => undefined;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    vi.stubGlobal('fetch', async (input: RequestInfo | URL, init?: RequestInit) => {
      if (String(input).includes('offset=20')) await gate;
      return inner(input, init);
    });
    renderWithProviders(<App />, { route: ROUTES.history, signedIn: true });
    await screen.findByText('Showing 1–20 of 25 sessions');

    fireEvent.click(pagingButton('Next'));

    await waitFor(() => expect(pagingButton('Next')).toHaveAttribute('aria-disabled', 'true'));
    expect(pagingButton('Previous')).toHaveAttribute('aria-disabled', 'true');
    expect(screen.getByText('Showing 1–20 of 25 sessions')).toBeInTheDocument();
    expect(screen.getAllByRole('row')).toHaveLength(1 + 20);
    expect(screen.getByRole('region', { name: 'Completed sessions' })).toHaveAttribute(
      'aria-busy',
      'true',
    );

    release();

    expect(await screen.findByText('Showing 21–25 of 25 sessions')).toBeInTheDocument();
    expect(pagingButton('Previous')).toHaveAttribute('aria-disabled', 'false');
    expect(screen.getByRole('region', { name: 'Completed sessions' })).toHaveAttribute(
      'aria-busy',
      'false',
    );
  });

  it('offers Retry after a failure and shows the table when the retry works', async () => {
    let attempts = 0;
    const fetchMock = mockApi(LEARNER, {
      [RESULTS]: () => {
        attempts += 1;
        return attempts === 1
          ? problemResponse(500, 'Internal Server Error')
          : jsonResponse({ items: history(2), total: 2 });
      },
    });
    renderWithProviders(<App />, { route: ROUTES.history, signedIn: true });

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Something went wrong');
    expect(screen.queryByText(/Internal Server Error|500/)).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1, name: 'Score history' })).toBeInTheDocument();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
    expect(screen.queryByText(/not completed a session/)).not.toBeInTheDocument();

    fireEvent.click(within(alert).getByRole('button', { name: 'Retry' }));

    expect(await screen.findByRole('table')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(resultsCalls(fetchMock)).toHaveLength(2);
  });
});

describe('historyFormat', () => {
  it('formats the completion time like the prototype, in local time', () => {
    expect(formatCompletedAt(new Date(2026, 10, 21, 16, 5).toISOString())).toBe(
      '21 Nov 2026, 16:05',
    );
    expect(formatCompletedAt(new Date(2026, 0, 3, 0, 7).toISOString())).toBe('3 Jan 2026, 00:07');
  });

  it('shows a value that is not a date as it came', () => {
    expect(formatCompletedAt('not-a-date')).toBe('not-a-date');
  });

  it('numbers the rows of a page', () => {
    expect(pageRange(0, 20)).toEqual({ from: 1, to: 20 });
    expect(pageRange(2, 5)).toEqual({ from: 41, to: 45 });
  });
});
