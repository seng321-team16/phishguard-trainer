import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { App } from '../../App';
import { adminScenarioEditPath, ROUTES } from '../../routes';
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
import {
  filterScenarios,
  formatUpdatedAt,
  scenarioPageRange,
  updatedByLabel,
  type AdminScenario,
} from './scenarioList';

const SCENARIOS = 'GET /admin/scenarios';
const OTHER_ADMIN = '9b2f4c1e-7a3d-4e5f-8a1b-0c2d3e4f5a6b';

/** One scenario; `number` makes the id and the subject unique. */
function scenario(number: number, overrides: Partial<AdminScenario> = {}): AdminScenario {
  return {
    id: `00000000-0000-4000-8000-${String(number).padStart(12, '0')}`,
    subject: `Scenario subject ${number}`,
    senderName: 'Campus IT Helpdesk',
    senderAddress: 'helpdesk@campus-it.account-update.test',
    body: 'Your mailbox is almost full.',
    isPhishing: true,
    indicators: ['urgent_language'],
    difficulty: 'easy',
    explanation: 'The sender domain is not the campus domain.',
    createdAt: '2026-11-15T09:00:00.000Z',
    createdBy: ADMIN.id,
    updatedAt: '2026-11-15T09:00:00.000Z',
    updatedBy: ADMIN.id,
    ...overrides,
  };
}

function library(count: number): AdminScenario[] {
  return Array.from({ length: count }, (_unused, index) => scenario(index + 1));
}

function scenarioCalls(fetchMock: ReturnType<typeof mockApi>): URL[] {
  return fetchMock.mock.calls
    .map(([input]) => new URL(String(input), 'http://localhost'))
    .filter((url) => url.pathname.endsWith('/admin/scenarios'));
}

/** Fake `adminListScenarios` over `all`: answers the page that `limit` and `offset` ask for. */
function openScenarios(all: AdminScenario[], user = ADMIN) {
  const fetchMock = mockApi(user, {
    [SCENARIOS]: () => {
      const url = scenarioCalls(fetchMock).at(-1);
      const limit = Number(url?.searchParams.get('limit'));
      const offset = Number(url?.searchParams.get('offset'));
      return jsonResponse({ items: all.slice(offset, offset + limit), total: all.length });
    },
  });
  const view = renderWithProviders(<App />, { route: ROUTES.adminScenarios, signedIn: true });
  return { fetchMock, ...view };
}

function dataRows(): HTMLElement[] {
  return within(screen.getByRole('table')).getAllByRole('row').slice(1);
}

function search(text: string) {
  fireEvent.change(screen.getByRole('searchbox', { name: 'Search scenarios' }), {
    target: { value: text },
  });
}

describe('ScenarioListPage (SCR-08)', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('does not show the route to a learner and calls no admin operation', async () => {
    const { fetchMock, container } = openScenarios(library(3), LEARNER);

    expect(
      await screen.findByRole('heading', {
        level: 1,
        name: 'You are not allowed to open this page',
      }),
    ).toBeInTheDocument();
    expect(container.querySelector('[data-screen="SCR-08"]')).toBeNull();
    expect(screen.queryByRole('heading', { name: 'Scenarios' })).not.toBeInTheDocument();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /New scenario/ })).not.toBeInTheDocument();
    expect(scenarioCalls(fetchMock)).toHaveLength(0);
    // The navigation has no entry for the screen either (FR-61).
    const nav = screen.getByRole('navigation', { name: 'Main' });
    expect(within(nav).queryByRole('link', { name: 'Scenarios' })).not.toBeInTheDocument();
  });

  it('sends a visitor to the login screen', () => {
    const fetchMock = mockApi();

    renderWithProviders(<App />, { route: ROUTES.adminScenarios });

    expect(screen.getByRole('heading', { level: 1, name: 'Log in' })).toBeInTheDocument();
    expect(scenarioCalls(fetchMock)).toHaveLength(0);
  });

  it('renders the scenarios of the API as a table', async () => {
    const phishing = scenario(1, {
      subject: 'Your mailbox is almost full',
      difficulty: 'medium',
      updatedAt: new Date(2026, 10, 21, 16, 5).toISOString(),
      updatedBy: ADMIN.id,
    });
    const legitimate = scenario(2, {
      subject: 'Library books due next week',
      senderName: 'Lakeside City Library',
      senderAddress: 'notices@lakesidelibrary.example.org',
      isPhishing: false,
      indicators: [],
      difficulty: 'hard',
      updatedBy: OTHER_ADMIN,
    });
    const { fetchMock, container } = openScenarios([phishing, legitimate]);

    const table = await screen.findByRole('table');
    expect(container.querySelector('[data-screen="SCR-08"]')).not.toBeNull();
    await waitFor(() => expect(document.title).toBe('Scenarios – PhishGuard Trainer'));
    expect(screen.getByRole('region', { name: 'All scenarios' })).toContainElement(table);

    const headers = within(table).getAllByRole('columnheader');
    expect(headers.map((header) => header.textContent)).toEqual([
      'Subject',
      'Sender',
      'Verdict',
      'Difficulty',
      'Updated',
      'Actions',
    ]);
    for (const header of headers) expect(header).toHaveAttribute('scope', 'col');

    const rows = dataRows();
    expect(rows).toHaveLength(2);
    const first = within(rows[0] as HTMLElement).getAllByRole('cell');
    expect(first.map((cell) => cell.getAttribute('data-label'))).toEqual([
      'Subject',
      'Sender',
      'Verdict',
      'Difficulty',
      'Updated',
      'Actions',
    ]);
    expect(first[0]).toHaveTextContent(/^Your mailbox is almost full$/);
    expect(first[1]).toHaveTextContent('Campus IT Helpdesk');
    expect(first[1]).toHaveTextContent('helpdesk@campus-it.account-update.test');
    expect(first[2]).toHaveTextContent(/^Phishing$/);
    expect(first[3]).toHaveTextContent(/^Medium$/);
    const time = (first[4] as HTMLElement).querySelector('time');
    expect(time).toHaveAttribute('datetime', phishing.updatedAt);
    expect(time).toHaveTextContent('21 Nov 2026');
    expect(first[4]).toHaveTextContent('by you');

    const second = within(rows[1] as HTMLElement).getAllByRole('cell');
    expect(second[2]).toHaveTextContent(/^Legitimate$/);
    expect(second[3]).toHaveTextContent(/^Hard$/);
    expect(second[4]).toHaveTextContent('by admin 9b2f4c1e');

    expect(screen.getByText('Showing 1–2 of 2 scenarios')).toBeInTheDocument();

    // One request for the whole library, with the token in the header only.
    const calls = scenarioCalls(fetchMock);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.searchParams.get('limit')).toBe('100');
    expect(calls[0]?.searchParams.get('offset')).toBe('0');
    expect(calls[0]?.search).not.toContain(TEST_TOKEN);
    const callIndex = fetchMock.mock.calls.findIndex(([input]) =>
      String(input).includes('/admin/scenarios'),
    );
    expect(requestHeader(fetchMock, callIndex, 'Authorization')).toBe(`Bearer ${TEST_TOKEN}`);
  });

  it('offers New scenario, and Edit and Delete named after the scenario on each row', async () => {
    const one = scenario(1, { subject: 'Your mailbox is almost full' });
    const two = scenario(2, { subject: 'Timetable change for week 12' });
    const { fetchMock } = openScenarios([one, two]);
    await screen.findByRole('table');

    const create = screen.getAllByRole('link', { name: 'New scenario' });
    expect(create).toHaveLength(1);
    expect(create[0]).toHaveAttribute('href', ROUTES.adminScenarioNew);

    expect(screen.getByRole('link', { name: 'Edit: Your mailbox is almost full' })).toHaveAttribute(
      'href',
      adminScenarioEditPath(one.id),
    );
    expect(
      screen.getByRole('link', { name: 'Edit: Timetable change for week 12' }),
    ).toHaveAttribute('href', adminScenarioEditPath(two.id));

    // Delete only opens the confirmation dialog (FR-60): a click sends nothing.
    // The dialog itself is covered by DeleteScenarioDialog.test.tsx.
    const remove = screen.getByRole('button', { name: 'Delete: Your mailbox is almost full' });
    expect(remove).toHaveTextContent(/^Delete$/);
    expect(remove).not.toHaveAttribute('aria-disabled');
    const before = fetchMock.mock.calls.length;
    fireEvent.click(remove);
    expect(screen.getByRole('alertdialog', { name: 'Delete this scenario?' })).toBeInTheDocument();
    expect(fetchMock.mock.calls).toHaveLength(before);
    expect(dataRows()).toHaveLength(2);
  });

  it('opens the empty form from New scenario', async () => {
    openScenarios([scenario(1, { subject: 'Your mailbox is almost full' })]);

    fireEvent.click(await screen.findByRole('link', { name: 'New scenario' }));
    expect(screen.getByRole('heading', { level: 1, name: 'New scenario' })).toBeInTheDocument();
  });

  it('opens the edit form of the row', async () => {
    openScenarios([scenario(1, { subject: 'Your mailbox is almost full' })]);

    fireEvent.click(await screen.findByRole('link', { name: 'Edit: Your mailbox is almost full' }));
    expect(screen.getByRole('heading', { level: 1, name: 'Edit scenario' })).toBeInTheDocument();
  });

  it('shows scenario text as text, never as markup', async () => {
    openScenarios([scenario(1, { subject: '<img src=x onerror=alert(1)> Invoice' })]);

    const table = await screen.findByRole('table');
    expect(within(table).getByText('<img src=x onerror=alert(1)> Invoice')).toBeInTheDocument();
    expect(table.querySelector('img')).toBeNull();
  });

  it('searches subject, sender name and sender address without another request', async () => {
    const { fetchMock } = openScenarios([
      scenario(1, { subject: 'Your mailbox is almost full' }),
      scenario(2, {
        subject: 'Library books due next week',
        senderName: 'Lakeside City Library',
        senderAddress: 'notices@lakesidelibrary.example.org',
      }),
      scenario(3, {
        subject: 'Updated payroll details required',
        senderName: 'HR Team',
        senderAddress: 'hr@company.example.com',
      }),
    ]);
    await screen.findByRole('table');

    search('  MAILBOX ');
    expect(dataRows()).toHaveLength(1);
    expect(dataRows()[0]).toHaveTextContent('Your mailbox is almost full');
    expect(screen.getByText('Showing 1–1 of 1 matching scenario')).toBeInTheDocument();

    search('lakeside city');
    expect(dataRows()).toHaveLength(1);
    expect(dataRows()[0]).toHaveTextContent('Library books due next week');

    search('company.example.com');
    expect(dataRows()).toHaveLength(1);
    expect(dataRows()[0]).toHaveTextContent('Updated payroll details required');

    search('');
    expect(dataRows()).toHaveLength(3);
    expect(screen.getByText('Showing 1–3 of 3 scenarios')).toBeInTheDocument();
    expect(scenarioCalls(fetchMock)).toHaveLength(1);
  });

  it('says so when the search matches nothing and clears the search again', async () => {
    openScenarios(library(3));
    await screen.findByRole('table');

    search('no such words');

    expect(
      screen.getByRole('heading', { level: 2, name: 'No scenario matches your search' }),
    ).toBeInTheDocument();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
    // The search box stays, so the text can be changed.
    expect(screen.getByRole('searchbox', { name: 'Search scenarios' })).toHaveValue(
      'no such words',
    );

    fireEvent.click(screen.getByRole('button', { name: 'Clear search' }));

    expect(dataRows()).toHaveLength(3);
    expect(screen.getByRole('searchbox', { name: 'Search scenarios' })).toHaveValue('');
  });

  it('pages through the library 20 scenarios at a time', async () => {
    openScenarios(library(45));

    expect(await screen.findByText('Showing 1–20 of 45 scenarios')).toBeInTheDocument();
    expect(dataRows()).toHaveLength(20);
    const previous = screen.getByRole('button', { name: 'Previous' });
    const next = screen.getByRole('button', { name: 'Next' });
    // `aria-disabled`, not `disabled`: the buttons stay in the reading order.
    expect(previous).toHaveAttribute('aria-disabled', 'true');
    expect(previous).not.toBeDisabled();
    expect(next).toHaveAttribute('aria-disabled', 'false');

    fireEvent.click(previous);
    expect(screen.getByText('Showing 1–20 of 45 scenarios')).toBeInTheDocument();

    fireEvent.click(next);
    expect(screen.getByText('Showing 21–40 of 45 scenarios')).toBeInTheDocument();
    expect(dataRows()[0]).toHaveTextContent('Scenario subject 21');
    expect(previous).toHaveAttribute('aria-disabled', 'false');

    fireEvent.click(next);
    expect(screen.getByText('Showing 41–45 of 45 scenarios')).toBeInTheDocument();
    expect(dataRows()).toHaveLength(5);
    expect(next).toHaveAttribute('aria-disabled', 'true');

    fireEvent.click(next);
    expect(screen.getByText('Showing 41–45 of 45 scenarios')).toBeInTheDocument();

    fireEvent.click(previous);
    expect(screen.getByText('Showing 21–40 of 45 scenarios')).toBeInTheDocument();
  });

  it('goes back to the first page when a search starts', async () => {
    openScenarios(library(45));
    await screen.findByText('Showing 1–20 of 45 scenarios');
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));

    // "subject 1" matches 1 and 10 … 19: one page.
    search('subject 1');

    expect(screen.getByText('Showing 1–11 of 11 matching scenarios')).toBeInTheDocument();
    expect(dataRows()).toHaveLength(11);
    expect(screen.getByRole('button', { name: 'Next' })).toHaveAttribute('aria-disabled', 'true');
  });

  it('reads a library of more than 100 scenarios with several requests', async () => {
    const { fetchMock } = openScenarios(library(230));

    expect(await screen.findByText('Showing 1–20 of 230 scenarios')).toBeInTheDocument();
    expect(scenarioCalls(fetchMock).map((url) => url.searchParams.get('offset'))).toEqual([
      '0',
      '100',
      '200',
    ]);

    // The search covers the scenarios of every request, not only the first one.
    search('subject 230');
    expect(dataRows()).toHaveLength(1);
  });

  it('shows the empty state with New scenario in place of the table', async () => {
    openScenarios([]);

    expect(
      await screen.findByRole('heading', { level: 2, name: 'No scenarios yet' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1, name: 'Scenarios' })).toBeInTheDocument();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
    expect(screen.queryByRole('searchbox')).not.toBeInTheDocument();
    // Exactly one primary action.
    const create = screen.getAllByRole('link', { name: 'New scenario' });
    expect(create).toHaveLength(1);
    expect(create[0]).toHaveAttribute('href', ROUTES.adminScenarioNew);
  });

  it('offers Retry after a failure and shows the table when the retry works', async () => {
    let attempts = 0;
    const fetchMock = mockApi(ADMIN, {
      [SCENARIOS]: () => {
        attempts += 1;
        return attempts === 1
          ? problemResponse(500, 'Internal Server Error')
          : jsonResponse({ items: library(2), total: 2 });
      },
    });
    renderWithProviders(<App />, { route: ROUTES.adminScenarios, signedIn: true });

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Something went wrong');
    expect(screen.queryByText(/Internal Server Error|500/)).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1, name: 'Scenarios' })).toBeInTheDocument();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();

    fireEvent.click(within(alert).getByRole('button', { name: 'Retry' }));

    expect(await screen.findByRole('table')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(scenarioCalls(fetchMock)).toHaveLength(2);
  });

  it('shows "forbidden" when the server refuses the role', async () => {
    // The profile says admin, the server says no: the answer of the server counts.
    mockApi(ADMIN, { [SCENARIOS]: () => problemResponse(403, 'Forbidden') });

    renderWithProviders(<App />, { route: ROUTES.adminScenarios, signedIn: true });

    expect(
      await screen.findByRole('heading', {
        level: 1,
        name: 'You are not allowed to open this page',
      }),
    ).toBeInTheDocument();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
  });
});

describe('scenarioList', () => {
  it('keeps every scenario for an empty search', () => {
    const all = library(3);
    expect(filterScenarios(all, '   ')).toBe(all);
  });

  it('does not search the body or the explanation', () => {
    expect(filterScenarios([scenario(1)], 'mailbox')).toEqual([]);
    expect(filterScenarios([scenario(1)], 'campus domain')).toEqual([]);
  });

  it('formats the day of the last change like the prototype, in local time', () => {
    expect(formatUpdatedAt(new Date(2026, 10, 15, 9, 0).toISOString())).toBe('15 Nov 2026');
    expect(formatUpdatedAt(new Date(2026, 0, 3, 0, 7).toISOString())).toBe('3 Jan 2026');
  });

  it('shows a value that is not a date as it came', () => {
    expect(formatUpdatedAt('not-a-date')).toBe('not-a-date');
  });

  it('names the signed-in admin "you" and anybody else by a short identifier', () => {
    expect(updatedByLabel(ADMIN.id, ADMIN.id)).toBe('by you');
    expect(updatedByLabel(OTHER_ADMIN, ADMIN.id)).toBe('by admin 9b2f4c1e');
    expect(updatedByLabel(OTHER_ADMIN, undefined)).toBe('by admin 9b2f4c1e');
  });

  it('numbers the rows of a page', () => {
    expect(scenarioPageRange(0, 20)).toEqual({ from: 1, to: 20 });
    expect(scenarioPageRange(2, 5)).toEqual({ from: 41, to: 45 });
  });
});
