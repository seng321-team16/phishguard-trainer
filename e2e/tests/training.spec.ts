import { expect, test } from '@playwright/test';
import { login, newAccount, register } from './helpers.js';

test('a learner finishes a session and finds it in the history', async ({ page }) => {
  const account = newAccount();
  await register(page, account);
  await login(page, account.username, account.password);

  await page.getByLabel('Number of scenarios').selectOption('2');
  await page.getByRole('button', { name: 'Start session' }).click();

  for (const next of ['Next scenario', 'See results']) {
    await page.getByRole('radio', { name: /^Phishing/ }).check();
    await page.getByRole('button', { name: 'Submit verdict' }).click();
    // The answer key appears only after the verdict was sent.
    await expect(page.getByRole('heading', { name: /^(Correct|Not correct)$/ })).toBeVisible();
    await page.getByRole('button', { name: next }).click();
  }

  await expect(page.getByRole('heading', { name: 'Session complete' })).toBeVisible();
  await expect(page.getByText(/[0-2] of 2 correct/)).toBeVisible();

  await page.getByRole('link', { name: 'View history' }).click();
  const table = page.getByRole('region', { name: 'Completed sessions' }).getByRole('table');
  // Header row plus the one session of this new account.
  await expect(table.getByRole('row')).toHaveCount(2);
});
