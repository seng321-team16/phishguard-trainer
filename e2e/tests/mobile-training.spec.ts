import { expect, test } from '@playwright/test';
import {
  answerScenario,
  boxOf,
  feedbackPanel,
  horizontalOverflow,
  leaveFeedback,
  newAccount,
  registerInUi,
  SCREEN,
  startSession,
  submitLogin,
} from '../support/app.js';
import { PHONE } from '../support/env.js';

/**
 * E2E-05 – the training flow on a phone, 390×844 (D-10, AC-09.3, NFR-36).
 *
 * The same journey as E2E-01 with three scenarios, in the `mobile` project (touch input,
 * phone viewport). On every screen the page must not scroll sideways; on the scenario
 * screen the verdict card is stacked below the message at the same width, and after the
 * verdict the feedback panel is brought into view.
 */
test('E2E-05 the training flow works at 390×844 without horizontal scrolling', async ({ page }) => {
  expect(page.viewportSize()).toEqual({ ...PHONE });
  const account = newAccount('phone');
  const SESSION_SIZE = 3;

  const noSidewaysScroll = async (screen: string) => {
    expect(await horizontalOverflow(page), `horizontal overflow on ${screen}`).toBe(0);
  };

  await page.goto('/login');
  await noSidewaysScroll('SCR-01');
  await page.getByRole('link', { name: 'Create account' }).click();
  await expect(page.locator(SCREEN.register)).toBeVisible();
  await noSidewaysScroll('SCR-02');
  await registerInUi(page, account);
  await expect(page.locator(SCREEN.login)).toBeVisible();

  await submitLogin(page, account);
  await expect(page.locator(SCREEN.home)).toBeVisible();
  await noSidewaysScroll('SCR-03');

  await startSession(page, SESSION_SIZE);
  let correctCount = 0;
  for (let number = 1; number <= SESSION_SIZE; number += 1) {
    await expect(
      page.getByText(`Scenario ${number} of ${SESSION_SIZE}`, { exact: true }),
    ).toBeVisible();
    await noSidewaysScroll('SCR-04');

    // Stacked: the verdict card starts below the message and is as wide as the message.
    const message = await boxOf(page.locator(`${SCREEN.training} article`));
    const card = await boxOf(page.locator('[data-panel="verdict"]'));
    expect(card.top).toBeGreaterThanOrEqual(message.bottom);
    expect(card.width).toBe(message.width);
    expect(message.left).toBeGreaterThanOrEqual(0);
    expect(message.right).toBeLessThanOrEqual(PHONE.width);

    if (await answerScenario(page, number === 2 ? 'Legitimate' : 'Phishing')) correctCount += 1;

    // The start of the feedback is on the screen without the learner scrolling to it.
    const panel = feedbackPanel(page);
    await expect(panel).toBeInViewport();
    const feedback = await boxOf(panel);
    // Scrolling stops on a device pixel, so the edge may sit a fraction of a pixel above 0.
    expect(feedback.top).toBeGreaterThanOrEqual(-1);
    expect(feedback.top).toBeLessThan(PHONE.height);
    expect(feedback.right).toBeLessThanOrEqual(PHONE.width);
    await noSidewaysScroll('SCR-05');

    await leaveFeedback(page, number === SESSION_SIZE);
  }

  const summary = page.locator(SCREEN.summary);
  await expect(page.getByRole('heading', { level: 1, name: 'Session complete' })).toBeVisible();
  await expect(summary).toContainText(`${correctCount} of ${SESSION_SIZE} correct`);
  await noSidewaysScroll('SCR-06');

  await page.getByRole('link', { name: 'View history' }).click();
  const history = page.locator(SCREEN.history);
  await expect(history.getByRole('region', { name: 'Completed sessions' })).toBeVisible();
  await expect(history).toContainText(`${correctCount} of ${SESSION_SIZE}`);
  await noSidewaysScroll('SCR-07');
});
