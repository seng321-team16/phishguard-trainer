import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { App } from '../../App';
import { ROUTES } from '../../routes';
import {
  ADMIN,
  jsonResponse,
  mockApi,
  problemResponse,
  renderWithProviders,
  requestHeader,
  TEST_TOKEN,
} from '../../test/helpers';
import { SCENARIO_DELETE_FAILED_MESSAGE, SCENARIO_DELETED_MESSAGE } from './DeleteScenarioDialog';
import { SCENARIO_MISSING_MESSAGE, type AdminScenario } from './scenarioList';

function scenario(number: number, subject: string): AdminScenario {
  return {
    id: `00000000-0000-4000-8000-${String(number).padStart(12, '0')}`,
    subject,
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
  };
}

const MAILBOX = scenario(1, 'Your mailbox is almost full');
const TIMETABLE = scenario(2, 'Timetable change for week 12');
const DELETE_MAILBOX = `DELETE /admin/scenarios/${MAILBOX.id}`;

type DeleteAnswer = () => Response;

/**
 * Opens SCR-08 as an admin over a fake library of two scenarios. `adminDeleteScenario`
 * for the first one answers with `answer`; a 204 or a 404 also takes it out of the library,
 * as the server would, so a reload shows the new state.
 */
function openLibrary(answer: DeleteAnswer = () => new Response(null, { status: 204 })) {
  let stored = [MAILBOX, TIMETABLE];
  const fetchMock = mockApi(ADMIN, {
    'GET /admin/scenarios': () => jsonResponse({ items: stored, total: stored.length }),
    [DELETE_MAILBOX]: () => {
      const response = answer();
      if (response.status === 204 || response.status === 404) {
        stored = stored.filter((item) => item.id !== MAILBOX.id);
      }
      return response;
    },
  });
  renderWithProviders(<App />, { route: ROUTES.adminScenarios, signedIn: true });
  return fetchMock;
}

function callsOf(fetchMock: ReturnType<typeof mockApi>, method: string): number[] {
  return fetchMock.mock.calls.flatMap(([input, init], index) =>
    (init?.method ?? 'GET') === method && String(input).includes('/admin/scenarios') ? [index] : [],
  );
}

async function openDialog(subject = MAILBOX.subject) {
  const opener = await screen.findByRole('button', { name: `Delete: ${subject}` });
  opener.focus();
  fireEvent.click(opener);
  return { opener, dialog: screen.getByRole('alertdialog') };
}

function dataRows(): HTMLElement[] {
  return within(screen.getByRole('table')).getAllByRole('row').slice(1);
}

describe('DeleteScenarioDialog (SCR-08 dialog, FR-60)', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('asks before deleting, names the scenario and sends nothing yet', async () => {
    const fetchMock = openLibrary();

    const { dialog } = await openDialog();

    expect(dialog).toHaveAccessibleName('Delete this scenario?');
    expect(dialog).toHaveAttribute('aria-modal', 'true');
    expect(dialog).toHaveAccessibleDescription(
      '“Your mailbox is almost full” will be removed from the library. This cannot be undone.',
    );
    expect(callsOf(fetchMock, 'DELETE')).toHaveLength(0);
  });

  it('starts on Cancel, the safe choice, and keeps the Tab key inside the dialog', async () => {
    openLibrary();
    const { dialog } = await openDialog();
    const cancel = within(dialog).getByRole('button', { name: 'Cancel' });
    const confirm = within(dialog).getByRole('button', { name: 'Delete scenario' });

    expect(cancel).toHaveFocus();
    expect(within(dialog).getAllByRole('button')).toEqual([cancel, confirm]);

    fireEvent.keyDown(cancel, { key: 'Tab', shiftKey: true });
    expect(confirm).toHaveFocus();
    fireEvent.keyDown(confirm, { key: 'Tab' });
    expect(cancel).toHaveFocus();
  });

  it('Cancel closes the dialog, does not call the API and returns focus to the row', async () => {
    const fetchMock = openLibrary();
    const { opener, dialog } = await openDialog();

    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));

    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    expect(callsOf(fetchMock, 'DELETE')).toHaveLength(0);
    expect(dataRows()).toHaveLength(2);
    expect(opener).toHaveFocus();
  });

  it('Esc closes the dialog, does not call the API and returns focus to the row', async () => {
    const fetchMock = openLibrary();
    const { opener, dialog } = await openDialog();

    fireEvent.keyDown(dialog, { key: 'Escape' });

    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    expect(callsOf(fetchMock, 'DELETE')).toHaveLength(0);
    expect(dataRows()).toHaveLength(2);
    expect(opener).toHaveFocus();
  });

  it('a click outside the dialog does not close it', async () => {
    openLibrary();
    const { dialog } = await openDialog();

    fireEvent.click(dialog.parentElement as HTMLElement);

    expect(screen.getByRole('alertdialog')).toBeInTheDocument();
  });

  it('confirm calls adminDeleteScenario for that scenario with the bearer token', async () => {
    const fetchMock = openLibrary();
    const { dialog } = await openDialog();

    fireEvent.click(within(dialog).getByRole('button', { name: 'Delete scenario' }));

    await waitFor(() => expect(callsOf(fetchMock, 'DELETE')).toHaveLength(1));
    const [callIndex] = callsOf(fetchMock, 'DELETE');
    const [input, init] = fetchMock.mock.calls[callIndex as number] ?? [];
    expect(String(input)).toBe(`/api/v1/admin/scenarios/${MAILBOX.id}`);
    expect(init?.body).toBeUndefined();
    expect(requestHeader(fetchMock, callIndex as number, 'Authorization')).toBe(
      `Bearer ${TEST_TOKEN}`,
    );
  });

  it('after a 204 closes, shows the toast and reloads the table without the scenario', async () => {
    const fetchMock = openLibrary();
    const { dialog } = await openDialog();
    const listCalls = callsOf(fetchMock, 'GET').length;

    fireEvent.click(within(dialog).getByRole('button', { name: 'Delete scenario' }));

    expect(await screen.findByText(SCENARIO_DELETED_MESSAGE)).toBeInTheDocument();
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    await waitFor(() => expect(dataRows()).toHaveLength(1));
    expect(callsOf(fetchMock, 'GET').length).toBeGreaterThan(listCalls);
    expect(
      screen.queryByRole('button', { name: `Delete: ${MAILBOX.subject}` }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: `Delete: ${TIMETABLE.subject}` }),
    ).toBeInTheDocument();
    // The row that held the focus is gone: focus is on the title of the screen, not lost.
    expect(screen.getByRole('heading', { level: 1, name: 'Scenarios' })).toHaveFocus();
  });

  it('sends one request even when Delete scenario is clicked twice', async () => {
    const fetchMock = openLibrary();
    const { dialog } = await openDialog();
    const confirm = within(dialog).getByRole('button', { name: 'Delete scenario' });

    fireEvent.click(confirm);
    fireEvent.click(confirm);

    await screen.findByText(SCENARIO_DELETED_MESSAGE);
    expect(callsOf(fetchMock, 'DELETE')).toHaveLength(1);
  });

  it('after a 404 closes, says the scenario no longer exists and reloads the table', async () => {
    openLibrary(() => problemResponse(404, 'Not Found'));
    const { dialog } = await openDialog();

    fireEvent.click(within(dialog).getByRole('button', { name: 'Delete scenario' }));

    expect(await screen.findByText(SCENARIO_MISSING_MESSAGE)).toBeInTheDocument();
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    expect(screen.queryByText(SCENARIO_DELETED_MESSAGE)).not.toBeInTheDocument();
    await waitFor(() => expect(dataRows()).toHaveLength(1));
  });

  it('after a failure stays open with an error, and a second try can succeed', async () => {
    let fail = true;
    const fetchMock = openLibrary(() =>
      fail ? problemResponse(500, 'Internal Server Error') : new Response(null, { status: 204 }),
    );
    const { dialog } = await openDialog();

    fireEvent.click(within(dialog).getByRole('button', { name: 'Delete scenario' }));

    expect(await within(dialog).findByRole('alert')).toHaveTextContent(
      SCENARIO_DELETE_FAILED_MESSAGE,
    );
    expect(screen.queryByText('Internal Server Error')).not.toBeInTheDocument();
    expect(screen.queryByText(SCENARIO_DELETED_MESSAGE)).not.toBeInTheDocument();
    expect(dataRows()).toHaveLength(2);

    fail = false;
    fireEvent.click(within(dialog).getByRole('button', { name: 'Delete scenario' }));

    expect(await screen.findByText(SCENARIO_DELETED_MESSAGE)).toBeInTheDocument();
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    expect(callsOf(fetchMock, 'DELETE')).toHaveLength(2);
  });
});
