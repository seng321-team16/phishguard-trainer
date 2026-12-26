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
import type { Session } from './trainingSession';

type StartHandler = (init: RequestInit | undefined) => Response;

/** Answer of `startSession` with `count` scenarios; none of them carries an answer key. */
function sessionOf(count: number): Session {
  return {
    id: '33333333-3333-4333-8333-333333333333',
    startedAt: '2026-11-15T09:30:00.000Z',
    scenarios: Array.from({ length: count }, (_unused, index) => ({
      id: `44444444-4444-4444-8444-${String(index).padStart(12, '0')}`,
      subject: `Subject ${index + 1}`,
      senderName: 'Northwind Bank Customer Service',
      senderAddress: 'support@northwind-bank.account-check.test',
      body: `Body of message ${index + 1}`,
    })),
  };
}

async function openHome(user = LEARNER, startSession?: StartHandler) {
  const fetchMock = mockApi(user, startSession ? { 'POST /sessions': startSession } : {});
  renderWithProviders(<App />, { route: ROUTES.home, signedIn: true });
  await screen.findByRole('heading', { level: 1, name: `Welcome back, ${user.username}` });
  return fetchMock;
}

function countSelect(): HTMLSelectElement {
  return screen.getByLabelText('Number of scenarios');
}

function startButton(): HTMLElement {
  return screen.getByRole('button', { name: 'Start session' });
}

describe('HomePage (SCR-03)', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  describe('start card', () => {
    it('offers 1 to 20 scenarios with 10 chosen and one primary button', async () => {
      await openHome();

      const card = screen.getByRole('region', { name: 'Start a training session' });
      const options = within(countSelect()).getAllByRole('option');
      expect(options.map((option) => option.textContent)).toEqual(
        Array.from({ length: 20 }, (_unused, index) => String(index + 1)),
      );
      expect(countSelect()).toHaveValue('10');
      expect(countSelect()).toHaveAccessibleDescription('1 to 20. Ten take about five minutes.');
      expect(within(card).getByRole('button', { name: 'Start session' })).toBeEnabled();
      expect(screen.queryByRole('alert')).not.toBeInTheDocument();
      await waitFor(() => expect(document.title).toBe('Home – PhishGuard Trainer'));
    });

    it('does not render the administration card for a learner', async () => {
      await openHome(LEARNER);

      expect(screen.queryByRole('region', { name: 'Administration' })).not.toBeInTheDocument();
      expect(screen.queryByRole('link', { name: 'Manage scenarios' })).not.toBeInTheDocument();
    });

    it('gives an admin the way to the scenarios and the statistics', async () => {
      await openHome(ADMIN);

      const card = screen.getByRole('region', { name: 'Administration' });
      expect(within(card).getByRole('link', { name: 'Manage scenarios' })).toHaveAttribute(
        'href',
        ROUTES.adminScenarios,
      );
      expect(within(card).getByRole('link', { name: 'View statistics' })).toHaveAttribute(
        'href',
        ROUTES.adminStats,
      );
    });
  });

  describe('answers of startSession', () => {
    it('201: sends the default of 10 with the token and opens the first scenario', async () => {
      const fetchMock = await openHome(LEARNER, () => jsonResponse(sessionOf(10), 201));

      fireEvent.click(startButton());

      expect(await screen.findByRole('heading', { level: 1, name: 'Subject 1' })).toBeVisible();
      expect(screen.getByText('Scenario 1 of 10')).toBeInTheDocument();
      const [url, init] = fetchMock.mock.calls[2] ?? [];
      expect(String(url)).toBe('/api/v1/sessions');
      expect(init?.method).toBe('POST');
      expect(JSON.parse(String(init?.body))).toEqual({ scenarioCount: 10 });
      expect(requestHeader(fetchMock, 2, 'Authorization')).toBe(`Bearer ${TEST_TOKEN}`);
    });

    it('201: sends the number the learner chose', async () => {
      const fetchMock = await openHome(LEARNER, () => jsonResponse(sessionOf(5), 201));

      fireEvent.change(countSelect(), { target: { value: '5' } });
      fireEvent.click(startButton());

      expect(await screen.findByText('Scenario 1 of 5')).toBeInTheDocument();
      expect(JSON.parse(String(fetchMock.mock.calls[2]?.[1]?.body))).toEqual({ scenarioCount: 5 });
    });

    it('422: says that fewer scenarios are available and stays on the screen', async () => {
      await openHome(LEARNER, () =>
        problemResponse(422, 'Unprocessable Content', {
          detail: 'Not enough scenarios are available for this request',
        }),
      );

      fireEvent.change(countSelect(), { target: { value: '20' } });
      fireEvent.click(startButton());

      expect(await screen.findByRole('alert')).toHaveTextContent(
        'Not enough scenarios are available. Choose a smaller number.',
      );
      expect(countSelect()).toHaveValue('20');
      expect(startButton()).toBeEnabled();
      expect(screen.queryByText(/422|Unprocessable/)).not.toBeInTheDocument();
    });

    it('429: shows the seconds of Retry-After and disables the button', async () => {
      const fetchMock = await openHome(LEARNER, () =>
        problemResponse(429, 'Too Many Requests', {}, { 'Retry-After': '30' }),
      );

      fireEvent.click(startButton());

      expect(await screen.findByRole('alert')).toHaveTextContent(
        'Too many attempts. Try again in 30 seconds.',
      );
      const button = screen.getByRole('button', { name: 'Try again in 30 s' });
      expect(button).toBeDisabled();

      fireEvent.click(button);
      fireEvent.submit(countSelect());

      expect(fetchMock).toHaveBeenCalledTimes(3);
    });

    it('unexpected answer: shows a plain message without technical text', async () => {
      await openHome(LEARNER, () =>
        problemResponse(500, 'Internal Server Error', { detail: 'stack trace' }),
      );

      fireEvent.click(startButton());

      const alert = await screen.findByRole('alert');
      expect(alert).toHaveTextContent('Something went wrong. Try again.');
      expect(alert).not.toHaveTextContent(/500|Internal|stack/);
      expect(startButton()).toBeEnabled();
    });
  });
});
