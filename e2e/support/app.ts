import { randomBytes } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import {
  expect,
  type APIRequestContext,
  type Locator,
  type Page,
  type TestInfo,
} from '@playwright/test';
import { REPORTS_DIR, type Credentials } from './env.js';

/*
 * Actions on the screens of PhishGuard Trainer, shared by the specs.
 *
 * Controls are found the way a user finds them: by role and visible name. The only
 * attributes used are `data-screen` (the screen identifier SCR-xx of the user-flow document)
 * and `data-panel` (verdict card / feedback panel), which the web app sets for this purpose.
 *
 * Important for every test: the access token lives in memory only (ADR-0003). `page.goto`
 * and `page.reload` load the app again and end the login, exactly as for a real user.
 * A logged-in test therefore moves with the navigation of the app, or with `clientNavigate`.
 */

export const API = '/api/v1';

export const SCREEN = {
  login: '[data-screen="SCR-01"]',
  register: '[data-screen="SCR-02"]',
  home: '[data-screen="SCR-03"]',
  training: '[data-screen="SCR-04"]',
  feedback: '[data-screen="SCR-05"]',
  summary: '[data-screen="SCR-06"]',
  history: '[data-screen="SCR-07"]',
  adminScenarios: '[data-screen="SCR-08"]',
  adminScenarioForm: '[data-screen="SCR-09"]',
  adminStats: '[data-screen="SCR-10"]',
} as const;

export const FORBIDDEN_TITLE = 'You are not allowed to open this page';
export const NOT_FOUND_TITLE = 'We could not find that page';

export interface Account extends Credentials {
  email: string;
}

/** A short random suffix, so that every run and every browser project has its own data. */
export function uniqueId(): string {
  return `${Date.now().toString(36)}${randomBytes(3).toString('hex')}`;
}

/**
 * An invented learner account. The username fits the contract (3–32 characters), the
 * address uses a reserved domain, and the password is random: it is no real credential.
 */
export function newAccount(label: string): Account {
  const username = `e2e-${label}-${uniqueId()}`.slice(0, 32);
  return {
    username,
    email: `${username}@example.com`,
    password: `E2e-${randomBytes(9).toString('hex')}`,
  };
}

/** Creates a learner through the API. For tests whose subject is not the registration form. */
export async function registerViaApi(request: APIRequestContext, label: string): Promise<Account> {
  const account = newAccount(label);
  const response = await request.post(`${API}/auth/register`, { data: account });
  expect(response.status(), 'registerUser').toBe(201);
  return account;
}

/** SCR-02: fills in the registration form and submits it. */
export async function registerInUi(page: Page, account: Account): Promise<void> {
  await expect(page.locator(SCREEN.register)).toBeVisible();
  await page.getByLabel('Username', { exact: true }).fill(account.username);
  await page.getByLabel('Email address', { exact: true }).fill(account.email);
  await page.getByLabel('Password', { exact: true }).fill(account.password);
  await page.getByRole('button', { name: 'Create account' }).click();
}

/** SCR-01: types the credentials and submits. Does not wait for the result. */
export async function submitLogin(page: Page, credentials: Credentials): Promise<void> {
  await page.getByLabel('Username', { exact: true }).fill(credentials.username);
  await page.getByLabel('Password', { exact: true }).fill(credentials.password);
  await page.getByRole('button', { name: 'Log in' }).click();
}

/**
 * Opens SCR-01, logs in and waits for SCR-03. Returns the access token of the `login`
 * answer, for tests that prepare data through the API with the same identity.
 */
export async function logIn(page: Page, credentials: Credentials): Promise<string> {
  await page.goto('/login');
  const answer = page.waitForResponse(
    (response) => response.url().endsWith(`${API}/auth/login`) && response.status() === 200,
  );
  await submitLogin(page, credentials);
  const body = (await (await answer).json()) as { accessToken: string };
  await expect(page.locator(SCREEN.home)).toBeVisible();
  return body.accessToken;
}

/** *Log out* in the page header; waits for SCR-01. */
export async function logOut(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'Log out' }).click();
  await expect(page.locator(SCREEN.login)).toBeVisible();
}

/** An entry of the main navigation in the page header. */
export function navLink(page: Page, name: string): Locator {
  return page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name, exact: true });
}

/**
 * Opens an address of the app without loading the page again, like a link of the app does:
 * the address changes and the router shows the screen, while the login stays. This is how
 * a logged-in user "types an address" in the tests (a real reload would end the login).
 */
export async function clientNavigate(page: Page, path: string): Promise<void> {
  await page.evaluate((target) => {
    window.history.pushState({}, '', target);
    window.dispatchEvent(new PopStateEvent('popstate'));
  }, path);
}

/** SCR-03: chooses the number of scenarios (10 when not given) and starts the session. */
export async function startSession(page: Page, scenarioCount?: number): Promise<void> {
  await expect(page.locator(SCREEN.home)).toBeVisible();
  if (scenarioCount !== undefined) {
    await page.getByLabel('Number of scenarios').selectOption(String(scenarioCount));
  }
  await page.getByRole('button', { name: 'Start session' }).click();
  await expect(page.locator(SCREEN.training)).toBeVisible();
}

export type VerdictName = 'Phishing' | 'Legitimate';

/** The feedback panel SCR-05 (it takes the place of the verdict card). */
export function feedbackPanel(page: Page): Locator {
  return page.locator('[data-panel="feedback"]');
}

/**
 * SCR-04: chooses a verdict, ticks red flags, submits and waits for the feedback panel.
 * Returns whether the API judged the verdict correct (the title of the result banner).
 */
export async function answerScenario(
  page: Page,
  verdict: VerdictName,
  redFlags: readonly string[] = [],
): Promise<boolean> {
  const card = page.locator('[data-panel="verdict"]');
  await card.getByRole('radio', { name: new RegExp(`^${verdict}`) }).check();
  for (const flag of redFlags) {
    await card.getByRole('checkbox', { name: flag, exact: true }).check();
  }
  await card.getByRole('button', { name: 'Submit verdict' }).click();

  const panel = feedbackPanel(page);
  await expect(panel).toBeVisible();
  const title = (await panel.getByRole('heading', { level: 2 }).innerText()).trim();
  expect(['Correct', 'Not correct'], 'title of the result banner').toContain(title);
  return title === 'Correct';
}

/** *Next scenario*, or *See results* on the last scenario. */
export async function leaveFeedback(page: Page, last: boolean): Promise<void> {
  await feedbackPanel(page)
    .getByRole('button', { name: last ? 'See results' : 'Next scenario' })
    .click();
}

/** How many pixels the page is wider than the window; 0 means no horizontal scrolling. */
export function horizontalOverflow(page: Page): Promise<number> {
  return page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
}

export interface Box {
  top: number;
  bottom: number;
  left: number;
  right: number;
  width: number;
  height: number;
}

export function boxOf(locator: Locator): Promise<Box> {
  return locator.evaluate((element) => {
    const { top, bottom, left, right, width, height } = element.getBoundingClientRect();
    return { top, bottom, left, right, width, height };
  });
}

/**
 * Saves a screenshot of the window to `e2e/reports/screenshots/<project>/<name>.png`
 * (git-ignored).
 */
export async function saveScreenshot(page: Page, testInfo: TestInfo, name: string): Promise<void> {
  const folder = path.join(REPORTS_DIR, 'screenshots', testInfo.project.name);
  mkdirSync(folder, { recursive: true });
  const file = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  await page.screenshot({ path: path.join(folder, `${file}.png`) });
}

/** Headers for an API call with the identity of a logged-in user. */
export function bearer(token: string): { Authorization: string } {
  return { Authorization: `Bearer ${token}` };
}
