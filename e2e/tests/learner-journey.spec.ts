import { expect, test } from '@playwright/test';
import {
  answerScenario,
  clientNavigate,
  feedbackPanel,
  leaveFeedback,
  logOut,
  navLink,
  newAccount,
  registerInUi,
  SCREEN,
  submitLogin,
  type VerdictName,
} from '../support/app.js';

/**
 * E2E-01 – the main learner journey (FLOW-01, FLOW-02, FLOW-03, FLOW-04):
 * register → log in → session of ten scenarios → summary → history → log out.
 *
 * Runs in Chromium, Firefox and Microsoft Edge (NFR-35, AC-09.4). It proves on the real
 * stack – browser, nginx, API, PostgreSQL, seed data – that a new visitor can finish a
 * first session without help, and that the numbers the screens show agree with each other:
 * the correct answers counted on the ten feedback panels are the "x of 10 correct" of the
 * summary, the score is that count as a percentage (D-03), and the same result is the one
 * row of the history, still there after logging out and in again.
 *
 * Test cases of the test plan: TC-10, TC-35, TC-41, TC-47, TC-71.
 */
test('E2E-01 register, log in, answer ten scenarios, see the summary and the history', async ({
  page,
}) => {
  const account = newAccount('journey');
  const SESSION_SIZE = 10;

  await test.step('FLOW-01: a visitor is sent to the login screen and registers', async () => {
    await page.goto('/');
    await expect(page).toHaveURL(/\/login$/);
    await page.getByRole('link', { name: 'Create account' }).click();
    await registerInUi(page, account);

    // AC-01.1 / FLOW-01 step 4: not logged in automatically; the login screen confirms.
    await expect(page.locator(SCREEN.login)).toBeVisible();
    await expect(page.getByRole('status').filter({ hasText: 'Account created.' })).toBeVisible();
    await expect(page.getByLabel('Username', { exact: true })).toHaveValue(account.username);
    await expect(page.getByLabel('Password', { exact: true })).toHaveValue('');
  });

  await test.step('FLOW-02: the new learner logs in and sees the learner home', async () => {
    await submitLogin(page, account);
    await expect(page.locator(SCREEN.home)).toBeVisible();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(
      `Welcome back, ${account.username}`,
    );
    // FR-61: a learner gets no administration entry.
    await expect(navLink(page, 'Home')).toBeVisible();
    await expect(navLink(page, 'History')).toBeVisible();
    await expect(navLink(page, 'Scenarios')).toHaveCount(0);
    await expect(navLink(page, 'Statistics')).toHaveCount(0);
    await expect(page.getByRole('heading', { name: 'Administration' })).toHaveCount(0);
  });

  let correctCount = 0;
  const wrongSubjects: string[] = [];

  await test.step('FLOW-03: a session of ten scenarios, feedback after each verdict', async () => {
    // AC-08.1: ten scenarios unless the learner changes the number.
    await expect(page.getByLabel('Number of scenarios')).toHaveValue(String(SESSION_SIZE));
    await page.getByRole('button', { name: 'Start session' }).click();
    await expect(page.locator(SCREEN.training)).toBeVisible();

    const seenSubjects = new Set<string>();
    for (let number = 1; number <= SESSION_SIZE; number += 1) {
      await expect(
        page.getByText(`Scenario ${number} of ${SESSION_SIZE}`, { exact: true }),
      ).toBeVisible();

      // AC-09.1: the scenario looks like a message – subject, sender, text.
      const message = page.locator(`${SCREEN.training} article`);
      const subject = (await message.getByRole('heading', { level: 1 }).innerText()).trim();
      expect(subject).not.toBe('');
      seenSubjects.add(subject);
      await expect(message.getByText('From', { exact: true })).toBeVisible();
      await expect(message.getByRole('group', { name: 'Message text' })).not.toBeEmpty();
      // AC-09.2 / D-10: nothing in the message can be opened.
      await expect(message.getByRole('link')).toHaveCount(0);
      // AC-08.4: before the verdict the screen shows no feedback.
      await expect(feedbackPanel(page)).toHaveCount(0);

      // The learner does not know the answers: verdicts alternate, some will be wrong.
      const verdict: VerdictName = number % 2 === 1 ? 'Phishing' : 'Legitimate';
      const correct = await answerScenario(page, verdict);
      if (correct) correctCount += 1;
      else wrongSubjects.push(subject);

      // AC-10.6: the feedback is on the same screen, next to the message.
      const panel = feedbackPanel(page);
      await expect(message).toBeVisible();
      await expect(panel.getByText('Your verdict')).toBeVisible();
      await expect(panel.getByText('Correct verdict')).toBeVisible();
      await expect(panel.getByRole('heading', { name: 'Why' })).toBeVisible();
      await expect(
        panel.getByRole('heading', { name: /^Red flags in this message/ }),
      ).toBeVisible();
      // The verdict card is gone, so the answer cannot be sent twice.
      await expect(page.locator('[data-panel="verdict"]')).toHaveCount(0);
      await expect(
        page.getByText(`Scenario ${number} of ${SESSION_SIZE} – answered`, { exact: true }),
      ).toBeVisible();

      await leaveFeedback(page, number === SESSION_SIZE);
    }
    // AC-08.1: ten different scenarios.
    expect(seenSubjects.size).toBe(SESSION_SIZE);
  });

  await test.step('SCR-06: the summary agrees with the ten feedback panels', async () => {
    const summary = page.locator(SCREEN.summary);
    await expect(page.getByRole('heading', { level: 1, name: 'Session complete' })).toBeVisible();
    // AC-12.1: score, "x of N correct", and the wrongly answered scenarios.
    await expect(summary).toContainText(`${correctCount} of ${SESSION_SIZE} correct`);
    // D-03: ten scenarios, so the score is the number of correct answers times ten.
    await expect(summary).toContainText(`${correctCount * 10} / 100`);
    await expect(summary.getByRole('listitem')).toHaveCount(wrongSubjects.length);
    for (const subject of wrongSubjects) {
      await expect(summary.getByText(subject, { exact: true })).toBeVisible();
    }
    if (wrongSubjects.length === 0) {
      await expect(summary).toContainText('Nothing was missed.');
    }
  });

  await test.step('FLOW-04: the history lists the session', async () => {
    await page.getByRole('link', { name: 'View history' }).click();
    const history = page.locator(SCREEN.history);
    await expect(history).toBeVisible();
    const rows = history.getByRole('row').filter({ has: page.getByRole('cell') });
    await expect(rows).toHaveCount(1);
    await expect(rows.first()).toContainText(`${correctCount * 10}`);
    await expect(rows.first()).toContainText(`${correctCount} of ${SESSION_SIZE}`);
    await expect(history).toContainText('Showing 1–1 of 1 session');
  });

  await test.step('FLOW-02 step 5: log out; a protected screen leads back to login', async () => {
    await logOut(page);
    await clientNavigate(page, '/history');
    await expect(page).toHaveURL(/\/login$/);
    await expect(page.locator(SCREEN.login)).toBeVisible();
  });

  await test.step('the result is stored: it is still listed after a new login', async () => {
    await submitLogin(page, account);
    await expect(page.locator(SCREEN.home)).toBeVisible();
    await navLink(page, 'History').click();
    const rows = page
      .locator(SCREEN.history)
      .getByRole('row')
      .filter({ has: page.getByRole('cell') });
    await expect(rows).toHaveCount(1);
    await expect(rows.first()).toContainText(`${correctCount} of ${SESSION_SIZE}`);
  });
});
