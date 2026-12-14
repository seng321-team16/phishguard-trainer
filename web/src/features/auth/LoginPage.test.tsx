import type { Schemas } from '@phishguard/contract';
import { useQueryClient } from '@tanstack/react-query';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { useState } from 'react';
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

const VALID = { username: 'selin.kaya', password: 'a long training phrase' };

type LoginHandler = (init: RequestInit | undefined) => Response;

function openLogin(login?: LoginHandler) {
  const fetchMock = mockApi(LEARNER, login ? { 'POST /auth/login': login } : {});
  renderWithProviders(<App />, { route: ROUTES.login });
  return fetchMock;
}

function field(name: 'Username' | 'Password'): HTMLInputElement {
  return screen.getByLabelText(name);
}

function fillForm(values: Partial<typeof VALID> = {}) {
  const { username, password } = { ...VALID, ...values };
  fireEvent.change(field('Username'), { target: { value: username } });
  fireEvent.change(field('Password'), { target: { value: password } });
}

function submit() {
  fireEvent.click(screen.getByRole('button', { name: 'Log in' }));
}

const SESSION: Schemas['Session'] = {
  id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
  startedAt: '2026-11-15T09:30:00.000Z',
  scenarios: [
    {
      id: '55555555-5555-4555-8555-555555555555',
      subject: 'Confirm your account today',
      senderName: 'Northwind Bank Customer Service',
      senderAddress: 'support@northwind-bank.account-check.test',
      body: 'Confirm your identity within 24 hours.',
      displayedLinks: [],
    },
  ],
};

/**
 * Shows the id of the training session in the query cache at the moment of the click.
 * It reads the cache directly: an observer (`useQuery`) that stays mounted keeps its old
 * value after `queryClient.clear()` and would not notice what is left in the cache.
 */
function CacheProbe() {
  const queryClient = useQueryClient();
  const [cached, setCached] = useState('not read');
  const read = () => {
    const state = queryClient.getQueryData<{ session: { id: string } }>(['training', 'session']);
    setCached(state?.session.id ?? 'none');
  };
  return (
    <>
      <button type="button" onClick={read}>
        Read cache
      </button>
      <output data-testid="cached-session">{cached}</output>
    </>
  );
}

function readCachedSession(): HTMLElement {
  fireEvent.click(screen.getByRole('button', { name: 'Read cache' }));
  return screen.getByTestId('cached-session');
}

/** Logs in on SCR-01 and starts a session on SCR-03, so that the cache holds data of the user. */
async function logInAndStartSession(routes: Parameters<typeof mockApi>[1] = {}) {
  mockApi(LEARNER, { 'POST /sessions': () => jsonResponse(SESSION, 201), ...routes });
  renderWithProviders(
    <>
      <App />
      <CacheProbe />
    </>,
    { route: ROUTES.login },
  );
  fillForm();
  submit();
  fireEvent.click(await screen.findByRole('button', { name: 'Start session' }));
  await screen.findByRole('article');
  expect(readCachedSession()).toHaveTextContent(SESSION.id);
}

describe('LoginPage (SCR-01)', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  describe('form', () => {
    it('shows two labelled fields for password managers, no notice and the way to SCR-02', () => {
      openLogin();

      expect(field('Username')).toHaveAttribute('autocomplete', 'username');
      expect(field('Username')).toHaveValue('');
      expect(field('Password')).toHaveAttribute('type', 'password');
      expect(field('Password')).toHaveAttribute('autocomplete', 'current-password');
      expect(document.querySelectorAll('input')).toHaveLength(2);
      expect(screen.queryByRole('alert')).not.toBeInTheDocument();
      expect(screen.getByRole('link', { name: 'Create account' })).toHaveAttribute(
        'href',
        ROUTES.register,
      );
    });

    it('reports an empty field under it, focuses the first one and sends nothing', () => {
      const fetchMock = openLogin();

      submit();

      expect(screen.getByText('Enter your username.')).toBeInTheDocument();
      expect(screen.getByText('Enter your password.')).toBeInTheDocument();
      expect(field('Username')).toHaveAttribute('aria-invalid', 'true');
      expect(field('Username')).toHaveFocus();

      fireEvent.change(field('Username'), { target: { value: VALID.username } });
      submit();

      expect(screen.queryByText('Enter your username.')).not.toBeInTheDocument();
      expect(field('Password')).toHaveFocus();
      expect(fetchMock).not.toHaveBeenCalled();
    });

    it('opens with the username pre-filled after a registration', async () => {
      mockApi(LEARNER, { 'POST /auth/register': () => jsonResponse(LEARNER, 201) });
      renderWithProviders(<App />, { route: ROUTES.register });
      fireEvent.change(screen.getByLabelText('Username'), { target: { value: VALID.username } });
      fireEvent.change(screen.getByLabelText('Email address'), {
        target: { value: 'selin.kaya@example.com' },
      });
      fireEvent.change(screen.getByLabelText('Password'), { target: { value: VALID.password } });
      fireEvent.click(screen.getByRole('button', { name: 'Create account' }));

      await screen.findByRole('heading', { level: 1, name: 'Log in' });
      expect(field('Username')).toHaveValue(VALID.username);
      expect(field('Password')).toHaveValue('');
    });
  });

  describe('answers of login', () => {
    it('200: sends the credentials, reads the profile with the token and opens the home screen', async () => {
      const fetchMock = openLogin();
      fillForm({ username: '  selin.kaya ' });

      submit();

      expect(
        await screen.findByRole('heading', { level: 1, name: 'Welcome back, selin.kaya' }),
      ).toBeInTheDocument();
      expect(fetchMock).toHaveBeenCalledTimes(2);
      const [loginUrl, loginInit] = fetchMock.mock.calls[0] ?? [];
      expect(String(loginUrl)).toBe('/api/v1/auth/login');
      expect(JSON.parse(String(loginInit?.body))).toEqual(VALID);
      expect(requestHeader(fetchMock, 0, 'Authorization')).toBeUndefined();
      expect(String(fetchMock.mock.calls[1]?.[0])).toBe('/api/v1/me');
      expect(requestHeader(fetchMock, 1, 'Authorization')).toBe(`Bearer ${TEST_TOKEN}`);
    });

    it('shows "Logging in…" on a disabled button while the request is running', async () => {
      let answer: (response: Response) => void = () => undefined;
      const pending = new Promise<Response>((resolve) => {
        answer = resolve;
      });
      vi.stubGlobal(
        'fetch',
        vi.fn(() => pending),
      );
      renderWithProviders(<App />, { route: ROUTES.login });
      fillForm();

      submit();

      expect(await screen.findByRole('button', { name: 'Logging in…' })).toBeDisabled();
      answer(problemResponse(401, 'Unauthorized'));
      expect(await screen.findByRole('button', { name: 'Log in' })).toBeEnabled();
    });

    it('401: shows one generic message, clears the password and keeps the username', async () => {
      const fetchMock = openLogin(() =>
        problemResponse(401, 'Unauthorized', { detail: 'Invalid username or password' }),
      );
      fillForm();

      submit();

      const alert = await screen.findByRole('alert');
      expect(alert).toHaveTextContent('Username or password is wrong.');
      expect(alert.parentElement).toHaveFocus();
      expect(field('Username')).toHaveValue(VALID.username);
      expect(field('Password')).toHaveValue('');
      expect(screen.getByRole('button', { name: 'Log in' })).toBeEnabled();
      expect(screen.getByRole('heading', { level: 1, name: 'Log in' })).toBeInTheDocument();
      // A 401 of `login` is an answer, not an expired session.
      expect(screen.queryByText(/session has expired/)).not.toBeInTheDocument();
      // Only `login` was called: no profile request without a token.
      expect(fetchMock).toHaveBeenCalledTimes(1);
    });

    it('401: the text is the same for an unknown user and a wrong password', async () => {
      const details = ['no such user', 'password mismatch'];
      openLogin(() => problemResponse(401, 'Unauthorized', { detail: details.shift() }));

      fillForm({ username: 'nobody' });
      submit();
      const first = (await screen.findByRole('alert')).textContent;

      fillForm({ username: VALID.username, password: 'a wrong training phrase' });
      submit();
      await waitFor(() => expect(details).toHaveLength(0));
      const second = (await screen.findByRole('alert')).textContent;

      expect(first).toBe('Username or password is wrong.');
      expect(second).toBe(first);
      expect(screen.queryByText(/no such user|password mismatch/)).not.toBeInTheDocument();
    });

    it('429: shows the seconds of Retry-After and disables the button until then', async () => {
      const fetchMock = openLogin(() =>
        problemResponse(429, 'Too Many Requests', {}, { 'Retry-After': '1' }),
      );
      fillForm();

      submit();

      const alert = await screen.findByRole('alert');
      expect(alert).toHaveTextContent('Too many failed attempts. Try again in 1 second.');
      expect(alert.parentElement).toHaveFocus();
      const waitingButton = screen.getByRole('button', { name: 'Try again in 1 s' });
      expect(waitingButton).toBeDisabled();
      fireEvent.submit(waitingButton.closest('form') as HTMLFormElement);
      expect(fetchMock).toHaveBeenCalledTimes(1);

      await waitFor(() => expect(screen.getByRole('button', { name: 'Log in' })).toBeEnabled(), {
        timeout: 3000,
      });
      expect(screen.queryByRole('alert')).not.toBeInTheDocument();
      // The form is still filled, so the user can try again after the wait.
      expect(field('Password')).toHaveValue(VALID.password);
    });

    it('429: names the seconds in the plural and counts down on the button', async () => {
      openLogin(() => problemResponse(429, 'Too Many Requests', {}, { 'Retry-After': '42' }));
      fillForm();

      submit();

      expect(await screen.findByRole('alert')).toHaveTextContent(
        'Too many failed attempts. Try again in 42 seconds.',
      );
      expect(screen.getByRole('button', { name: 'Try again in 42 s' })).toBeDisabled();
      expect(
        await screen.findByRole('button', { name: 'Try again in 41 s' }, { timeout: 3000 }),
      ).toBeDisabled();
      // The notice keeps the seconds of the header; only the button counts down.
      expect(screen.getByRole('alert')).toHaveTextContent('Try again in 42 seconds.');
    });

    it('429 without Retry-After: waits for the 60 seconds of the window', async () => {
      openLogin(() => problemResponse(429, 'Too Many Requests'));
      fillForm();

      submit();

      expect(await screen.findByRole('alert')).toHaveTextContent('Try again in 60 seconds.');
      expect(screen.getByRole('button', { name: 'Try again in 60 s' })).toBeDisabled();
    });

    it('400: asks for the username and the password', async () => {
      openLogin(() => problemResponse(400, 'Bad Request', { detail: 'internal detail' }));
      fillForm();

      submit();

      expect(await screen.findByRole('alert')).toHaveTextContent(
        'Enter your username and password.',
      );
      expect(screen.queryByText(/internal detail/)).not.toBeInTheDocument();
    });

    it('no answer: asks to check the connection and keeps the form', async () => {
      vi.stubGlobal(
        'fetch',
        vi.fn(async () => {
          throw new TypeError('Failed to fetch');
        }),
      );
      renderWithProviders(<App />, { route: ROUTES.login });
      fillForm();

      submit();

      expect(await screen.findByRole('alert')).toHaveTextContent(
        'We could not reach the server. Check your connection and try again.',
      );
      expect(field('Password')).toHaveValue(VALID.password);
    });

    it('500: shows a general message and never the problem text', async () => {
      openLogin(() => problemResponse(500, 'Internal Server Error', { detail: 'db down' }));
      fillForm();

      submit();

      expect(await screen.findByRole('alert')).toHaveTextContent(
        'Something went wrong. Try again.',
      );
      expect(screen.queryByText(/db down/)).not.toBeInTheDocument();
    });

    it('a profile request that fails after login leaves the user logged out', async () => {
      mockApi(LEARNER, { 'GET /me': () => problemResponse(500, 'Internal Server Error') });
      renderWithProviders(<App />, { route: ROUTES.login });
      fillForm();

      submit();

      expect(await screen.findByRole('alert')).toHaveTextContent(
        'Something went wrong. Try again.',
      );
      expect(screen.getByRole('heading', { level: 1, name: 'Log in' })).toBeInTheDocument();
    });
  });

  describe('log out (D-01)', () => {
    it('discards the token without a request and shows an empty login form', async () => {
      const fetchMock = openLogin();
      fillForm();
      submit();
      await screen.findByRole('heading', { level: 1, name: 'Welcome back, selin.kaya' });
      const callsBeforeLogout = fetchMock.mock.calls.length;

      fireEvent.click(screen.getByRole('button', { name: 'Log out' }));

      expect(await screen.findByRole('heading', { level: 1, name: 'Log in' })).toBeInTheDocument();
      expect(field('Username')).toHaveValue('');
      expect(field('Password')).toHaveValue('');
      // Logging out is not an expired session, and the API has no logout operation.
      expect(screen.queryByText(/session has expired/)).not.toBeInTheDocument();
      expect(fetchMock).toHaveBeenCalledTimes(callsBeforeLogout);
      // The token was only ever in memory.
      expect(window.localStorage).toHaveLength(0);
      expect(window.sessionStorage).toHaveLength(0);
      expect(document.cookie).toBe('');
    });

    it('after logging out a protected screen needs a new login, which sends a new token', async () => {
      const tokens = ['first-token', 'second-token'];
      const fetchMock = mockApi(LEARNER, {
        'POST /auth/login': () =>
          jsonResponse({ accessToken: tokens.shift(), tokenType: 'Bearer', expiresIn: 3600 }),
      });
      renderWithProviders(<App />, { route: ROUTES.login });
      fillForm();
      submit();
      await screen.findByRole('heading', { level: 1, name: 'Welcome back, selin.kaya' });
      expect(requestHeader(fetchMock, 1, 'Authorization')).toBe('Bearer first-token');

      fireEvent.click(screen.getByRole('button', { name: 'Log out' }));
      await screen.findByRole('heading', { level: 1, name: 'Log in' });
      expect(screen.queryByRole('button', { name: 'Log out' })).not.toBeInTheDocument();

      fillForm();
      submit();
      await screen.findByRole('heading', { level: 1, name: 'Welcome back, selin.kaya' });
      expect(requestHeader(fetchMock, 3, 'Authorization')).toBe('Bearer second-token');
    });

    it('removes the cached data of the user, so the next user of the tab cannot see it', async () => {
      await logInAndStartSession();

      fireEvent.click(screen.getByRole('button', { name: 'Log out' }));
      await screen.findByRole('heading', { level: 1, name: 'Log in' });

      expect(readCachedSession()).toHaveTextContent('none');
    });

    it('removes the cached data of the user also when a 401 ends the session', async () => {
      await logInAndStartSession({
        'GET /me/results': () => problemResponse(401, 'Unauthorized'),
      });

      fireEvent.click(screen.getByRole('link', { name: 'History' }));
      await screen.findByRole('heading', { level: 1, name: 'Log in' });
      expect(screen.getByText(/session has expired/)).toBeInTheDocument();

      expect(readCachedSession()).toHaveTextContent('none');
    });
  });
});
