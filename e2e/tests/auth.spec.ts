import { expect, test } from '@playwright/test';
import { login, newAccount, register } from './helpers.js';

test('a visitor registers, logs in and logs out', async ({ page }) => {
  const account = newAccount();

  await register(page, account);
  await expect(page.getByText('Account created. Log in to start.')).toBeVisible();
  await login(page, account.username, account.password);

  await page.getByRole('button', { name: 'Log out' }).click();
  await expect(page.getByRole('heading', { name: 'Log in' })).toBeVisible();
});

test('a wrong password is refused with a neutral message', async ({ page }) => {
  const account = newAccount();
  await register(page, account);
  await expect(page.getByText('Account created. Log in to start.')).toBeVisible();

  await page.getByLabel('Password').fill('not-the-right-password');
  await page.getByRole('button', { name: 'Log in' }).click();

  await expect(page.getByText('Username or password is wrong.')).toBeVisible();
});

test('a username cannot be registered twice', async ({ page }) => {
  const account = newAccount();
  await register(page, account);
  await expect(page.getByText('Account created. Log in to start.')).toBeVisible();

  await register(page, account);

  await expect(page.getByText('This username or email address is already in use.')).toBeVisible();
});
