import { fireEvent, screen, waitFor } from '@testing-library/react';
import { Route, Routes } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ForbiddenState } from '../components/StateBlock';
import { LoginPage } from '../pages/LoginPage';
import { ROUTES } from '../routes';
import {
  ADMIN,
  LEARNER,
  mockApi,
  problemResponse,
  jsonResponse,
  renderWithProviders,
  requestHeader,
  TEST_TOKEN,
} from '../test/helpers';
import { useApi, useAuth } from './AuthContext';
import { PublicOnly, RequireAuth, RequireRole } from './guards';

/** A protected screen that calls one operation and can log out. */
function Probe() {
  const api = useApi();
  const { logout } = useAuth();
  return (
    <>
      <h1>Protected screen</h1>
      <button
        type="button"
        onClick={() => void api.request('listMyResults').catch(() => undefined)}
      >
        Load results
      </button>
      <button type="button" onClick={logout}>
        Log out
      </button>
    </>
  );
}

function AdminProbe() {
  const api = useApi();
  void api.request('adminGetStats').catch(() => undefined);
  return <h1>Admin screen</h1>;
}

function TestRoutes() {
  return (
    <Routes>
      <Route element={<PublicOnly />}>
        <Route path={ROUTES.login} element={<LoginPage />} />
      </Route>
      <Route element={<RequireAuth />}>
        <Route path={ROUTES.home} element={<h1>Home screen</h1>} />
        <Route path="/protected" element={<Probe />} />
        <Route element={<RequireRole roles={['admin']} />}>
          <Route path="/admin-only" element={<AdminProbe />} />
        </Route>
      </Route>
      <Route path={ROUTES.forbidden} element={<ForbiddenState />} />
      {/* Outside the guards, so a request can still be made after the session ended. */}
      <Route path="/unguarded" element={<Probe />} />
    </Routes>
  );
}

const EXPIRED_NOTICE = 'Your session has expired. Please log in again.';
const FORBIDDEN_TITLE = 'You are not allowed to open this page';

describe('route guards', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  describe('RequireAuth', () => {
    it('sends a visitor to the login screen and requests nothing', () => {
      const fetchMock = mockApi();

      renderWithProviders(<TestRoutes />, { route: '/protected' });

      expect(screen.getByRole('heading', { level: 1, name: 'Log in' })).toBeInTheDocument();
      expect(screen.queryByText('Protected screen')).not.toBeInTheDocument();
      expect(screen.queryByText(EXPIRED_NOTICE)).not.toBeInTheDocument();
      expect(fetchMock).not.toHaveBeenCalled();
    });

    it('shows the screen to a logged-in user', async () => {
      mockApi(LEARNER);

      renderWithProviders(<TestRoutes />, { route: '/protected', signedIn: true });

      expect(await screen.findByRole('heading', { name: 'Protected screen' })).toBeInTheDocument();
    });

    it('discards the session on a 401 and opens the login screen with a notice', async () => {
      const fetchMock = mockApi(LEARNER, {
        'GET /me/results': () => problemResponse(401, 'Unauthorized'),
      });
      renderWithProviders(<TestRoutes />, { route: '/protected', signedIn: true });

      fireEvent.click(await screen.findByRole('button', { name: 'Load results' }));

      expect(await screen.findByRole('heading', { level: 1, name: 'Log in' })).toBeInTheDocument();
      expect(screen.getByText(EXPIRED_NOTICE).closest('[role="status"]')).not.toBeNull();
      expect(screen.queryByText('Protected screen')).not.toBeInTheDocument();
      // login, getCurrentUser, listMyResults – and the failed call carried the token.
      expect(fetchMock).toHaveBeenCalledTimes(3);
      expect(requestHeader(fetchMock, 2, 'Authorization')).toBe(`Bearer ${TEST_TOKEN}`);
    });

    it('opens the forbidden screen on a 403', async () => {
      mockApi(LEARNER, { 'GET /me/results': () => problemResponse(403, 'Forbidden') });
      renderWithProviders(<TestRoutes />, { route: '/protected', signedIn: true });

      fireEvent.click(await screen.findByRole('button', { name: 'Load results' }));

      const title = await screen.findByRole('heading', { level: 1, name: FORBIDDEN_TITLE });
      expect(title).toHaveFocus();
      expect(screen.getByRole('link', { name: 'Back to home' })).toHaveAttribute('href', '/');
    });

    it('logs out without a request and without the expiry notice', async () => {
      const fetchMock = mockApi(LEARNER);
      renderWithProviders(<TestRoutes />, { route: '/protected', signedIn: true });

      fireEvent.click(await screen.findByRole('button', { name: 'Log out' }));

      expect(await screen.findByRole('heading', { level: 1, name: 'Log in' })).toBeInTheDocument();
      expect(screen.queryByText(EXPIRED_NOTICE)).not.toBeInTheDocument();
      // Only login and getCurrentUser: the API has no logout operation.
      expect(fetchMock).toHaveBeenCalledTimes(2);
    });
  });

  describe('RequireRole', () => {
    it('shows the forbidden state to a learner and calls no admin operation', async () => {
      const fetchMock = mockApi(LEARNER, { 'GET /admin/stats': () => jsonResponse({}) });

      renderWithProviders(<TestRoutes />, { route: '/admin-only', signedIn: true });

      expect(
        await screen.findByRole('heading', { level: 1, name: FORBIDDEN_TITLE }),
      ).toBeInTheDocument();
      expect(screen.queryByText('Admin screen')).not.toBeInTheDocument();
      const calledPaths = fetchMock.mock.calls.map(([input]) => String(input));
      expect(calledPaths).toEqual(['/api/v1/auth/login', '/api/v1/me']);
    });

    it('shows the screen to an admin', async () => {
      const fetchMock = mockApi(ADMIN, { 'GET /admin/stats': () => jsonResponse({}) });

      renderWithProviders(<TestRoutes />, { route: '/admin-only', signedIn: true });

      expect(await screen.findByRole('heading', { name: 'Admin screen' })).toBeInTheDocument();
      await waitFor(() =>
        expect(fetchMock.mock.calls.map(([input]) => String(input))).toContain(
          '/api/v1/admin/stats',
        ),
      );
    });
  });

  describe('PublicOnly', () => {
    it('sends a logged-in user from the login screen to home', async () => {
      mockApi(LEARNER);

      renderWithProviders(<TestRoutes />, { route: ROUTES.login, signedIn: true });

      expect(await screen.findByRole('heading', { name: 'Home screen' })).toBeInTheDocument();
    });
  });

  describe('token storage (ADR-0003)', () => {
    it('keeps the token in memory only: nothing is written to browser storage or cookies', async () => {
      const fetchMock = mockApi(LEARNER, {
        'GET /me/results': () => jsonResponse({ items: [], total: 0 }),
      });
      renderWithProviders(<TestRoutes />, { route: '/protected', signedIn: true });

      fireEvent.click(await screen.findByRole('button', { name: 'Load results' }));
      await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(3));

      // The token is used …
      expect(requestHeader(fetchMock, 1, 'Authorization')).toBe(`Bearer ${TEST_TOKEN}`);
      expect(requestHeader(fetchMock, 2, 'Authorization')).toBe(`Bearer ${TEST_TOKEN}`);
      // … but is not stored anywhere a script could read it later.
      expect(window.localStorage).toHaveLength(0);
      expect(window.sessionStorage).toHaveLength(0);
      expect(document.cookie).toBe('');
    });

    it('holds no token after logout: the next protected request carries no Authorization header (FR-10)', async () => {
      const fetchMock = mockApi(LEARNER, {
        'GET /me/results': () => jsonResponse({ items: [], total: 0 }),
      });
      renderWithProviders(<TestRoutes />, { route: '/unguarded', signedIn: true });
      fireEvent.click(await screen.findByRole('button', { name: 'Load results' }));
      await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(3));
      expect(requestHeader(fetchMock, 2, 'Authorization')).toBe(`Bearer ${TEST_TOKEN}`);

      fireEvent.click(screen.getByRole('button', { name: 'Log out' }));
      fireEvent.click(screen.getByRole('button', { name: 'Load results' }));
      await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(4));

      expect(String(fetchMock.mock.calls[3]?.[0])).toBe('/api/v1/me/results');
      expect(requestHeader(fetchMock, 3, 'Authorization')).toBeUndefined();
    });
  });
});
