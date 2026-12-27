import { randomUUID } from 'node:crypto';
import { expect, type Page } from '@playwright/test';

export interface Account {
  username: string;
  email: string;
  password: string;
}

/** A new learner per test, so that tests do not depend on each other or on earlier runs. */
export function newAccount(): Account {
  const id = randomUUID().slice(0, 8);
  return {
    username: `e2e_${id}`,
    email: `e2e_${id}@example.com`,
    password: `E2e-pass-${randomUUID()}`,
  };
}

export async function register(page: Page, account: Account): Promise<void> {
  await page.goto('/register');
  await page.getByLabel('Username').fill(account.username);
  await page.getByLabel('Email address').fill(account.email);
  await page.getByLabel('Password').fill(account.password);
  await page.getByRole('button', { name: 'Create account' }).click();
}

/** Logs in through the login screen that is open. The token lives in memory only, so no reload after this. */
export async function login(page: Page, username: string, password: string): Promise<void> {
  // After a registration the app changes screens on its own; wait, or the register form is filled.
  await expect(page.getByRole('heading', { name: 'Log in' })).toBeVisible();
  await page.getByLabel('Username').fill(username);
  await page.getByLabel('Password').fill(password);
  await page.getByRole('button', { name: 'Log in' }).click();
  await expect(page.getByRole('heading', { name: `Welcome back, ${username}` })).toBeVisible();
}

/** Changes the route inside the running app, like a link would, without losing the session. */
export async function openInApp(page: Page, path: string): Promise<void> {
  await page.evaluate((target) => {
    window.history.pushState({}, '', target);
    window.dispatchEvent(new PopStateEvent('popstate'));
  }, path);
}
