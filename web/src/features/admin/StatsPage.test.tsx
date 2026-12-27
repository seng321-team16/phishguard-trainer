import type { Schemas } from '@phishguard/contract';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { App } from '../../App';
import { ROUTES } from '../../routes';
import {
  ADMIN,
  jsonResponse,
  LEARNER,
  mockApi,
  problemResponse,
  renderWithProviders,
  requestHeader,
  TEST_TOKEN,
} from '../../test/helpers';
import { correctRatePercent, formatAverageScore, hardestScenarioRows } from './StatsPage';

type Stats = Schemas['Stats'];

const STATS = 'GET /admin/stats';

function scenario(number: number, subject: string, correctRate: number) {
  return {
    scenarioId: `00000000-0000-4000-8000-${String(number).padStart(12, '0')}`,
    subject,
    correctRate,
  };
}

const EMPTY: Stats = { totalUsers: 0, totalSessions: 0, averageScore: 0, hardestScenarios: [] };

const POPULATED: Stats = {
  totalUsers: 42,
  totalSessions: 137,
  averageScore: 71.42,
  hardestScenarios: [
    scenario(1, 'Updated payroll details required', 0.38),
    scenario(2, 'Invoice 7731 for your recent order', 0.444),
    scenario(3, 'Timetable change for week 12', 0.52),
    scenario(4, 'Your parcel could not be delivered', 0.57),
    scenario(5, 'Unusual sign-in detected', 0.61),
  ],
};

function statsCalls(fetchMock: ReturnType<typeof mockApi>): number[] {
  return fetchMock.mock.calls.flatMap(([input], index) =>
    String(input).includes('/admin/stats') ? [index] : [],
  );
}

function openStats(answer: () => Response) {
  const fetchMock = mockApi(ADMIN, { [STATS]: answer });
  const view = renderWithProviders(<App />, { route: ROUTES.adminStats, signedIn: true });
  return { fetchMock, ...view };
}

/** The figure of the tile with this label, as a screen reader meets it: a named region. */
function tile(label: string): HTMLElement {
  return screen.getByRole('region', { name: label });
}

describe('StatsPage (SCR-10)', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('shows zero figures and "No answers yet" in place of the table when nothing was answered', async () => {
    const { container } = openStats(() => jsonResponse(EMPTY));

    expect(
      await screen.findByRole('heading', { level: 2, name: 'No answers yet' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1, name: 'Statistics' })).toBeInTheDocument();
    expect(
      screen.getByText('Totals for all users. No figure can be traced to one person.'),
    ).toBeInTheDocument();
    expect(container.querySelector('[data-screen="SCR-10"]')).not.toBeNull();
    await waitFor(() => expect(document.title).toBe('Statistics – PhishGuard Trainer'));

    expect(tile('Users')).toHaveTextContent(/^Users0$/);
    expect(tile('Completed sessions')).toHaveTextContent(/^Completed sessions0$/);
    expect(tile('Average score')).toHaveTextContent(/^Average score0\.0 \/ 100$/);

    expect(screen.queryByRole('table')).not.toBeInTheDocument();
    // An empty state is not a failure.
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Refresh' })).toBeInTheDocument();
  });

  it('shows the three figures and the hardest scenarios with their correct rates', async () => {
    const { fetchMock } = openStats(() => jsonResponse(POPULATED));

    const table = await screen.findByRole('table', { name: /^Hardest scenarios/ });
    expect(tile('Users')).toHaveTextContent(/^Users42$/);
    expect(tile('Completed sessions')).toHaveTextContent(/^Completed sessions137$/);
    // One decimal, out of 100.
    expect(tile('Average score')).toHaveTextContent(/^Average score71\.4 \/ 100$/);

    const headers = within(table).getAllByRole('columnheader');
    expect(headers.map((header) => header.textContent)).toEqual(['Subject', 'Correct verdicts']);
    for (const header of headers) expect(header).toHaveAttribute('scope', 'col');

    const rows = within(table).getAllByRole('row').slice(1);
    expect(rows.map((row) => within(row).getAllByRole('cell')[0]?.textContent)).toEqual(
      POPULATED.hardestScenarios.map((item) => item.subject),
    );
    // `correctRate` 0–1 becomes a whole percentage; the bar repeats it and is decoration.
    const expected = [38, 44, 52, 57, 61];
    for (const [index, row] of rows.entries()) {
      const cell = within(row).getAllByRole('cell')[1] as HTMLElement;
      expect(cell).toHaveTextContent(new RegExp(`^${expected[index]} %$`));
      const track = cell.querySelector('[aria-hidden="true"]') as HTMLElement;
      expect(track).not.toBeNull();
      expect(track.firstElementChild).toHaveStyle({ width: `${expected[index]}%` });
    }

    // Aggregates only: nothing in the table leads to a person or a scenario (FR-66).
    expect(within(table).queryByRole('link')).not.toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'No answers yet' })).not.toBeInTheDocument();

    // One request, with the token in the header.
    const calls = statsCalls(fetchMock);
    expect(calls).toHaveLength(1);
    expect(requestHeader(fetchMock, calls[0] as number, 'Authorization')).toBe(
      `Bearer ${TEST_TOKEN}`,
    );
  });

  it('shows a shorter table when fewer than five scenarios have answers', async () => {
    openStats(() =>
      jsonResponse({ ...POPULATED, hardestScenarios: POPULATED.hardestScenarios.slice(0, 2) }),
    );

    const table = await screen.findByRole('table');
    expect(within(table).getAllByRole('row')).toHaveLength(1 + 2);
  });

  it('keeps the figures and locks Refresh while the statistics are read again', async () => {
    let attempts = 0;
    const inner = mockApi(ADMIN, {
      [STATS]: () => {
        attempts += 1;
        return jsonResponse(attempts === 1 ? POPULATED : { ...POPULATED, totalUsers: 43 });
      },
    });
    // The second answer is held back until the test lets it through.
    let release: () => void = () => undefined;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    let statsRequests = 0;
    vi.stubGlobal('fetch', async (input: RequestInfo | URL, init?: RequestInit) => {
      if (String(input).includes('/admin/stats')) {
        statsRequests += 1;
        if (statsRequests > 1) await gate;
      }
      return inner(input, init);
    });
    renderWithProviders(<App />, { route: ROUTES.adminStats, signedIn: true });
    await screen.findByRole('table');
    const refresh = screen.getByRole('button', { name: 'Refresh' });
    expect(refresh).toHaveAttribute('aria-disabled', 'false');

    fireEvent.click(refresh);

    await waitFor(() => expect(refresh).toHaveAttribute('aria-disabled', 'true'));
    expect(tile('Users')).toHaveTextContent(/^Users42$/);
    expect(screen.getByRole('table')).toBeInTheDocument();
    // A second press while it is unavailable sends nothing.
    fireEvent.click(refresh);
    expect(statsRequests).toBe(2);

    release();

    await waitFor(() => expect(tile('Users')).toHaveTextContent(/^Users43$/));
    expect(refresh).toHaveAttribute('aria-disabled', 'false');
  });

  it('offers Retry after a failure and shows the figures when the retry works', async () => {
    let attempts = 0;
    const { fetchMock } = openStats(() => {
      attempts += 1;
      return attempts === 1
        ? problemResponse(500, 'Internal Server Error')
        : jsonResponse(POPULATED);
    });

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Something went wrong');
    expect(screen.queryByText(/Internal Server Error|500/)).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1, name: 'Statistics' })).toBeInTheDocument();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'No answers yet' })).not.toBeInTheDocument();

    fireEvent.click(within(alert).getByRole('button', { name: 'Retry' }));

    expect(await screen.findByRole('table')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(statsCalls(fetchMock)).toHaveLength(2);
  });

  it('shows "forbidden" to a learner and does not ask for the statistics', async () => {
    const fetchMock = mockApi(LEARNER, { [STATS]: () => jsonResponse(POPULATED) });

    renderWithProviders(<App />, { route: ROUTES.adminStats, signedIn: true });

    expect(
      await screen.findByRole('heading', {
        level: 1,
        name: 'You are not allowed to open this page',
      }),
    ).toBeInTheDocument();
    expect(statsCalls(fetchMock)).toHaveLength(0);
  });
});

describe('statistics formatting', () => {
  it('turns a correct rate into a whole percentage between 0 and 100', () => {
    expect(correctRatePercent(0)).toBe(0);
    expect(correctRatePercent(0.385)).toBe(39);
    expect(correctRatePercent(1)).toBe(100);
    expect(correctRatePercent(1.2)).toBe(100);
    expect(correctRatePercent(-0.1)).toBe(0);
  });

  it('shows the average score with one decimal', () => {
    expect(formatAverageScore(0)).toBe('0.0');
    expect(formatAverageScore(71.42)).toBe('71.4');
    expect(formatAverageScore(100)).toBe('100.0');
  });

  it('keeps the five scenarios with the lowest correct rate, lowest first', () => {
    const rows = hardestScenarioRows([
      scenario(1, 'A', 0.9),
      scenario(2, 'B', 0.1),
      scenario(3, 'C', 0.5),
      scenario(4, 'D', 0.3),
      scenario(5, 'E', 0.7),
      scenario(6, 'F', 0.2),
    ]);

    expect(rows.map((row) => row.subject)).toEqual(['B', 'F', 'D', 'C', 'E']);
  });
});
