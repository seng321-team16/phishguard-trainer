import { expect, test } from '@playwright/test';
import { login, newAccount, openInApp, register } from './helpers.js';

test('a learner gets neither the admin screen nor the admin API', async ({ page, request }) => {
  const account = newAccount();
  await register(page, account);
  await login(page, account.username, account.password);

  await expect(page.getByRole('link', { name: 'Scenarios' })).toHaveCount(0);
  await openInApp(page, '/admin/scenarios');
  await expect(
    page.getByRole('heading', { name: 'You are not allowed to open this page' }),
  ).toBeVisible();

  // The screen guard is only cosmetic; the server has to refuse on its own.
  const loggedIn = await request.post('/api/v1/auth/login', {
    data: { username: account.username, password: account.password },
  });
  expect(loggedIn.status()).toBe(200);
  const { accessToken } = (await loggedIn.json()) as { accessToken: string };

  const asLearner = await request.get('/api/v1/admin/scenarios', {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  expect(asLearner.status()).toBe(403);
});

test('the admin API refuses a request without a token', async ({ request }) => {
  const response = await request.get('/api/v1/admin/scenarios');

  expect(response.status()).toBe(401);
});
