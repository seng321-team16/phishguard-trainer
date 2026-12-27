import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { App } from './App';
import { adminScenarioEditPath, ROUTES } from './routes';
import type { AdminScenario } from './features/admin/scenarioList';
import { ADMIN, jsonResponse, LEARNER, mockApi, renderWithProviders } from './test/helpers';

/** The scenario behind the edit route of the route table below. */
const EDITED_SCENARIO: AdminScenario = {
  id: '3f6c7a52-1b8e-4d0b-9a3e-2f9d7c1a5b10',
  subject: 'Your mailbox is almost full',
  senderName: 'Campus IT Helpdesk',
  senderAddress: 'helpdesk@campus-it.account-update.test',
  body: 'Your mailbox is almost full.',
  isPhishing: true,
  difficulty: 'easy',
  explanation: 'The sender domain is not the campus domain.',
  createdAt: '2026-11-15T09:00:00.000Z',
  createdBy: ADMIN.id,
  updatedAt: '2026-11-15T09:00:00.000Z',
  updatedBy: ADMIN.id,
};

function navLinkNames(): (string | null)[] {
  const nav = screen.getByRole('navigation', { name: 'Main' });
  return within(nav)
    .getAllByRole('link')
    .map((link) => link.textContent);
}

describe('App', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  describe('routes', () => {
    it.each([
      [ROUTES.login, 'Log in'],
      [ROUTES.register, 'Create account'],
    ])('shows %s to a visitor without the page header', (route, title) => {
      mockApi();

      renderWithProviders(<App />, { route });

      expect(screen.getByRole('heading', { level: 1, name: title })).toBeInTheDocument();
      expect(screen.queryByRole('navigation')).not.toBeInTheDocument();
      expect(document.title).toBe(`${title} – PhishGuard Trainer`);
    });

    it.each([
      [ROUTES.home, 'Welcome back, admin', 'SCR-03'],
      [ROUTES.history, 'Score history', 'SCR-07'],
      [ROUTES.adminScenarios, 'Scenarios', 'SCR-08'],
      [ROUTES.adminScenarioNew, 'New scenario', 'SCR-09'],
      [adminScenarioEditPath(EDITED_SCENARIO.id), 'Edit scenario', 'SCR-09'],
      [ROUTES.adminStats, 'Statistics', 'SCR-10'],
    ])('shows %s to an admin as "%s" (%s)', async (route, title, screenId) => {
      mockApi(ADMIN, {
        // The edit form reads its scenario; without it the screen would leave for SCR-08.
        [`GET /admin/scenarios/${EDITED_SCENARIO.id}`]: () => jsonResponse(EDITED_SCENARIO),
      });

      const { container } = renderWithProviders(<App />, { route, signedIn: true });

      expect(await screen.findByRole('heading', { level: 1, name: title })).toBeInTheDocument();
      expect(container.querySelector(`[data-screen="${screenId}"]`)).not.toBeNull();
      expect(screen.getByRole('main')).toHaveAttribute('id', 'main');
    });

    it('shows "not found" for an unknown address and keeps the page header', async () => {
      mockApi(LEARNER);

      renderWithProviders(<App />, { route: '/no-such-page', signedIn: true });

      const title = await screen.findByRole('heading', {
        level: 1,
        name: 'We could not find that page',
      });
      await waitFor(() => expect(title).toHaveFocus());
      expect(screen.getByRole('navigation', { name: 'Main' })).toBeInTheDocument();
    });

    it('shows "forbidden" to a learner who opens an admin address', async () => {
      mockApi(LEARNER);

      renderWithProviders(<App />, { route: ROUTES.adminStats, signedIn: true });

      expect(
        await screen.findByRole('heading', {
          level: 1,
          name: 'You are not allowed to open this page',
        }),
      ).toBeInTheDocument();
      expect(screen.queryByRole('heading', { name: 'Statistics' })).not.toBeInTheDocument();
    });
  });

  describe('page header', () => {
    it('gives a learner the learner navigation only', async () => {
      mockApi(LEARNER);

      renderWithProviders(<App />, { route: ROUTES.home, signedIn: true });

      await screen.findByRole('navigation', { name: 'Main' });
      expect(navLinkNames()).toEqual(['Home', 'History']);
      expect(screen.getByText('Learner')).toBeInTheDocument();
      expect(screen.getByText('selin.kaya', { selector: 'span' })).toBeInTheDocument();
    });

    it('adds the administration entries for an admin', async () => {
      mockApi(ADMIN);

      renderWithProviders(<App />, { route: ROUTES.home, signedIn: true });

      await screen.findByRole('navigation', { name: 'Main' });
      expect(navLinkNames()).toEqual(['Home', 'History', 'Scenarios', 'Statistics']);
      expect(screen.getByText('Admin')).toBeInTheDocument();
    });

    it('starts every page with a skip link to the main region', async () => {
      mockApi(LEARNER);

      renderWithProviders(<App />, { route: ROUTES.home, signedIn: true });

      await screen.findByRole('navigation', { name: 'Main' });
      const firstLink = screen.getAllByRole('link')[0];
      expect(firstLink).toHaveTextContent('Skip to main content');
      expect(firstLink).toHaveAttribute('href', '#main');
    });

    it('navigates between screens and marks the current entry', async () => {
      mockApi(ADMIN);
      renderWithProviders(<App />, { route: ROUTES.home, signedIn: true });
      const nav = await screen.findByRole('navigation', { name: 'Main' });
      expect(within(nav).getByRole('link', { name: 'Home' })).toHaveAttribute(
        'aria-current',
        'page',
      );

      fireEvent.click(within(nav).getByRole('link', { name: 'History' }));

      expect(screen.getByRole('heading', { level: 1, name: 'Score history' })).toBeInTheDocument();
      expect(within(nav).getByRole('link', { name: 'History' })).toHaveAttribute(
        'aria-current',
        'page',
      );
      expect(within(nav).getByRole('link', { name: 'Home' })).not.toHaveAttribute('aria-current');

      fireEvent.click(within(nav).getByRole('link', { name: 'Scenarios' }));

      expect(screen.getByRole('heading', { level: 1, name: 'Scenarios' })).toBeInTheDocument();
    });

    it('keeps "Scenarios" marked on the scenario form', async () => {
      mockApi(ADMIN);

      renderWithProviders(<App />, { route: ROUTES.adminScenarioNew, signedIn: true });

      const nav = await screen.findByRole('navigation', { name: 'Main' });
      expect(within(nav).getByRole('link', { name: 'Scenarios' })).toHaveAttribute(
        'aria-current',
        'page',
      );
    });

    it('logs out to the login screen', async () => {
      mockApi(LEARNER);
      renderWithProviders(<App />, { route: ROUTES.history, signedIn: true });

      fireEvent.click(await screen.findByRole('button', { name: 'Log out' }));

      expect(screen.getByRole('heading', { level: 1, name: 'Log in' })).toBeInTheDocument();
      expect(screen.queryByRole('navigation')).not.toBeInTheDocument();
    });
  });
});
