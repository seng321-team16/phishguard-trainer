import { expect, test } from '@playwright/test';
import {
  API,
  bearer,
  clientNavigate,
  FORBIDDEN_TITLE,
  logIn,
  navLink,
  registerViaApi,
  SCREEN,
} from '../support/app.js';

const ADMIN_ROUTES = ['/admin/scenarios', '/admin/scenarios/new', '/admin/stats'] as const;

/**
 * E2E-03 – a learner cannot open an admin route (FLOW-07 step 2, US-03, AC-15.4, FR-61).
 *
 * Three layers are checked, because hiding a screen is only a convenience:
 * 1. the navigation offers a learner no administration entry;
 * 2. an administration address opened by a learner shows "forbidden" and the screen calls
 *    no admin operation;
 * 3. the server refuses the learner's token on the admin operations with 403.
 */
test('E2E-03 a learner sees no admin entry, gets "forbidden" on admin routes and 403 from the API', async ({
  page,
  request,
}) => {
  const learner = await registerViaApi(request, 'access');

  const adminCalls: string[] = [];
  page.on('request', (sent) => {
    if (new URL(sent.url()).pathname.startsWith(`${API}/admin`)) adminCalls.push(sent.url());
  });

  const token = await logIn(page, learner);

  await expect(navLink(page, 'Scenarios')).toHaveCount(0);
  await expect(navLink(page, 'Statistics')).toHaveCount(0);
  await expect(page.getByRole('link', { name: 'Manage scenarios' })).toHaveCount(0);

  for (const route of ADMIN_ROUTES) {
    await clientNavigate(page, route);
    await expect(page.getByRole('heading', { level: 1, name: FORBIDDEN_TITLE })).toBeVisible();
    // None of the admin screens is rendered.
    await expect(page.locator(SCREEN.adminScenarios)).toHaveCount(0);
    await expect(page.locator(SCREEN.adminScenarioForm)).toHaveCount(0);
    await expect(page.locator(SCREEN.adminStats)).toHaveCount(0);
  }
  // FLOW-07 step 2: "No admin operation is called."
  expect(adminCalls).toEqual([]);

  // The way back works and the learner is still logged in.
  await page.getByRole('link', { name: 'Back to home' }).click();
  await expect(page.locator(SCREEN.home)).toBeVisible();

  // The decision that counts is the server's (FR-12): the learner's own token is refused.
  for (const operation of ['/admin/scenarios', '/admin/stats']) {
    const response = await request.get(`${API}${operation}`, { headers: bearer(token) });
    expect(response.status(), operation).toBe(403);
    expect(response.headers()['content-type']).toContain('application/problem+json');
  }
  const created = await request.post(`${API}/admin/scenarios`, {
    headers: bearer(token),
    data: {
      subject: 'E2E must not be stored',
      senderName: 'Nobody',
      senderAddress: 'nobody@example.com',
      body: 'This request must be refused.',
      isPhishing: false,
      difficulty: 'easy',
      explanation: 'A learner cannot create a scenario.',
    },
  });
  expect(created.status()).toBe(403);
});

test('E2E-03 a visitor who opens an admin address is sent to the login screen', async ({
  page,
}) => {
  for (const route of ADMIN_ROUTES) {
    await page.goto(route);
    await expect(page).toHaveURL(/\/login$/);
    await expect(page.locator(SCREEN.login)).toBeVisible();
  }
});
