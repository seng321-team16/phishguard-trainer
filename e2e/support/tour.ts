import { expect, type APIRequestContext, type Page } from '@playwright/test';
import {
  answerScenario,
  clientNavigate,
  FORBIDDEN_TITLE,
  leaveFeedback,
  logIn,
  navLink,
  NOT_FOUND_TITLE,
  registerViaApi,
  SCREEN,
  startSession,
  submitLogin,
  uniqueId,
} from './app.js';
import { adminCredentials } from './env.js';

/**
 * Walks through every screen and state of the app (SCR-01 … SCR-11 of the user-flow
 * document) and calls `visit` on each one. The accessibility spec scans each stop with
 * axe; the layout spec measures it and takes a screenshot. One tour, so both specs are
 * guaranteed to look at the same set of screens.
 */
export type Visit = (screen: string) => Promise<void>;

/** SCR-01, SCR-02 and the "not found" state, as a visitor. */
export async function tourVisitorScreens(page: Page, visit: Visit): Promise<void> {
  await page.goto('/login');
  await expect(page.locator(SCREEN.login)).toBeVisible();
  await visit('SCR-01 Login');

  await page.getByRole('button', { name: 'Log in' }).click();
  await expect(page.getByText('Enter your username.')).toBeVisible();
  await visit('SCR-01 Login – field messages');

  // One failed login of a name that does not exist: far below the rate limit.
  await submitLogin(page, { username: `e2e-nobody-${uniqueId()}`, password: 'not-the-password' });
  await expect(page.getByText('Username or password is wrong.')).toBeVisible();
  await visit('SCR-01 Login – wrong credentials');

  await page.getByRole('link', { name: 'Create account' }).click();
  await expect(page.locator(SCREEN.register)).toBeVisible();
  await visit('SCR-02 Register');

  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page.getByText('Enter a username.')).toBeVisible();
  await visit('SCR-02 Register – field messages');

  await page.goto('/no-such-page');
  await expect(page.getByRole('heading', { level: 1, name: NOT_FOUND_TITLE })).toBeVisible();
  await visit('SCR-11 Not found (visitor)');
}

/** SCR-03 … SCR-07 and the states "empty", "forbidden" and "not found", as a new learner. */
export async function tourLearnerScreens(
  page: Page,
  request: APIRequestContext,
  visit: Visit,
): Promise<void> {
  const learner = await registerViaApi(request, 'tour');
  await logIn(page, learner);
  await visit('SCR-03 Home (learner)');

  await navLink(page, 'History').click();
  await expect(
    page.getByRole('heading', { name: 'You have not completed a session yet' }),
  ).toBeVisible();
  await visit('SCR-07 Score history – empty');

  await navLink(page, 'Home').click();
  await startSession(page, 2);
  await visit('SCR-04 Inbox scenario view');

  await page.getByText('What do the red flags mean?').click();
  await visit('SCR-04 Inbox scenario view – red-flag help open');

  await answerScenario(page, 'Phishing', ['Suspicious link']);
  await visit('SCR-05 Feedback panel');

  await leaveFeedback(page, false);
  await answerScenario(page, 'Legitimate');
  await leaveFeedback(page, true);
  await expect(page.getByRole('heading', { level: 1, name: 'Session complete' })).toBeVisible();
  await visit('SCR-06 Session summary');

  await page.getByRole('link', { name: 'View history' }).click();
  await expect(page.getByRole('region', { name: 'Completed sessions' })).toBeVisible();
  await visit('SCR-07 Score history');

  await clientNavigate(page, '/admin/scenarios');
  await expect(page.getByRole('heading', { level: 1, name: FORBIDDEN_TITLE })).toBeVisible();
  await visit('SCR-11 Forbidden');

  await clientNavigate(page, '/no-such-page');
  await expect(page.getByRole('heading', { level: 1, name: NOT_FOUND_TITLE })).toBeVisible();
  await visit('SCR-11 Not found');
}

/** SCR-03 as an admin and SCR-08 … SCR-10 with their dialogs and messages. */
export async function tourAdminScreens(page: Page, visit: Visit): Promise<void> {
  await logIn(page, adminCredentials());
  await expect(page.getByRole('heading', { name: 'Administration' })).toBeVisible();
  await visit('SCR-03 Home (admin)');

  await navLink(page, 'Scenarios').click();
  const table = page.getByRole('region', { name: 'All scenarios' });
  await expect(table).toBeVisible();
  await visit('SCR-08 Admin scenario list');

  const search = page.getByLabel('Search scenarios');
  await search.fill('no scenario has this text zzz');
  await expect(
    page.getByRole('heading', { name: 'No scenario matches your search' }),
  ).toBeVisible();
  await visit('SCR-08 Admin scenario list – no search match');
  await page.getByRole('button', { name: 'Clear search' }).click();
  await expect(table).toBeVisible();

  await table
    .getByRole('button', { name: /^Delete: / })
    .first()
    .click();
  const dialog = page.getByRole('alertdialog', { name: 'Delete this scenario?' });
  await expect(dialog).toBeVisible();
  await visit('SCR-08 Delete confirmation dialog');
  await dialog.getByRole('button', { name: 'Cancel' }).click();
  await expect(dialog).toHaveCount(0);

  await page.getByRole('link', { name: 'New scenario' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'New scenario' })).toBeVisible();
  await visit('SCR-09 Admin scenario form (new)');

  await page.getByRole('button', { name: 'Add link' }).click();
  await page.getByRole('button', { name: 'Save scenario' }).click();
  await expect(page.getByRole('alert').filter({ hasText: 'need your attention' })).toBeVisible();
  await visit('SCR-09 Admin scenario form – field messages');
  await page.getByRole('link', { name: 'Cancel' }).click();

  await expect(table).toBeVisible();
  await table
    .getByRole('link', { name: /^Edit: / })
    .first()
    .click();
  await expect(page.getByRole('heading', { level: 1, name: 'Edit scenario' })).toBeVisible();
  await expect(page.getByLabel('Subject', { exact: true })).not.toHaveValue('');
  await visit('SCR-09 Admin scenario form (edit)');
  await page.getByRole('link', { name: 'Cancel' }).click();

  await navLink(page, 'Statistics').click();
  await expect(page.locator(SCREEN.adminStats).getByText('Completed sessions')).toBeVisible();
  await visit('SCR-10 Admin statistics');
}
