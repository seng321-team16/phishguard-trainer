import { expect, test } from '@playwright/test';
import { API, registerViaApi, saveScreenshot, SCREEN, submitLogin } from '../support/app.js';

/**
 * E2E-02 – the login rate limit as the user sees it (FLOW-02 steps 2 and 3, US-04, D-02).
 *
 * Five wrong passwords are answered with the neutral message; the sixth attempt gets 429
 * and the screen says how long to wait and locks the button. The limit belongs to one
 * username from one address: another account can still log in (AC-04.2).
 *
 * The integration suite tests the limiter in depth with a controlled clock (TC-15 … TC-18).
 * This test adds what only the full stack shows: the client address reaches the API
 * through nginx, `Retry-After` reaches the browser, and the screen uses it.
 */
test('E2E-02 six wrong passwords: 401 five times, then 429 and the wait message', async ({
  page,
  request,
}, testInfo) => {
  const account = await registerViaApi(request, 'limit');
  const other = await registerViaApi(request, 'limit2');
  const wrong = { username: account.username, password: 'not-the-right-password' };

  const loginAnswer = () =>
    page.waitForResponse((response) => response.url().endsWith(`${API}/auth/login`));

  await page.goto('/login');
  await expect(page.locator(SCREEN.login)).toBeVisible();

  for (let attempt = 1; attempt <= 5; attempt += 1) {
    const [response] = await Promise.all([loginAnswer(), submitLogin(page, wrong)]);
    expect(response.status(), `attempt ${attempt}`).toBe(401);
    await expect(page.getByText('Username or password is wrong.')).toBeVisible();
    // FLOW-02 step 2: the password never stays in the form.
    await expect(page.getByLabel('Password', { exact: true })).toHaveValue('');
    await expect(page.locator(SCREEN.login)).toBeVisible();
  }

  const [limited] = await Promise.all([loginAnswer(), submitLogin(page, wrong)]);
  expect(limited.status(), 'attempt 6').toBe(429);
  expect(limited.headers()['content-type']).toContain('application/problem+json');
  const retryAfter = Number(limited.headers()['retry-after']);
  expect(Number.isInteger(retryAfter)).toBe(true);
  expect(retryAfter).toBeGreaterThanOrEqual(1);
  expect(retryAfter).toBeLessThanOrEqual(60);

  // FLOW-02 step 3: the message names the seconds of Retry-After, the button is locked.
  await expect(
    page.getByText(
      new RegExp(`Too many failed attempts\\. Try again in ${retryAfter} seconds?\\.`),
    ),
  ).toBeVisible();
  const submit = page.getByRole('button', { name: /^Try again in \d+ s$/ });
  await expect(submit).toBeVisible();
  await expect(submit).toBeDisabled();
  // No technical text reaches the user (FR-19).
  await expect(page.getByText(/429|problem\+json|Too Many Requests/)).toHaveCount(0);
  await saveScreenshot(page, testInfo, 'E2E-02 login rate limited');

  // During the window the right password is refused too, before it is even checked.
  const rightPassword = await request.post(`${API}/auth/login`, {
    data: { username: account.username, password: account.password },
  });
  expect(rightPassword.status()).toBe(429);

  // AC-04.2: another username from the same address has its own counter.
  const otherLogin = await request.post(`${API}/auth/login`, {
    data: { username: other.username, password: other.password },
  });
  expect(otherLogin.status()).toBe(200);
});
