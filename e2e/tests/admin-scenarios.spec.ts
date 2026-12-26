import { expect, test, type APIRequestContext } from '@playwright/test';
import { API, bearer, logIn, navLink, SCREEN, uniqueId } from '../support/app.js';
import { adminCredentials } from '../support/env.js';

interface StartedSession {
  id: string;
  scenarios: { id: string }[];
}

/**
 * Gives the scenario one wrong answer, so that it has a rate of correct verdicts (0 %) and
 * is ranked by the statistics. Arranged through the API with the admin's own token: a
 * session draws its scenarios at random, so sessions of 20 are started until one contains
 * the scenario (20 of the 31 scenarios each time; twelve tries miss it once in 250 000 runs).
 */
async function answerWrongly(
  request: APIRequestContext,
  token: string,
  scenarioId: string,
): Promise<void> {
  for (let attempt = 0; attempt < 12; attempt += 1) {
    const started = await request.post(`${API}/sessions`, {
      headers: bearer(token),
      data: { scenarioCount: 20 },
    });
    expect(started.status(), 'startSession').toBe(201);
    const session = (await started.json()) as StartedSession;
    if (!session.scenarios.some((scenario) => scenario.id === scenarioId)) continue;

    const answered = await request.post(`${API}/sessions/${session.id}/answers`, {
      headers: bearer(token),
      // The scenario is phishing, so "legitimate" is the wrong verdict.
      data: { scenarioId, verdict: 'legitimate' },
    });
    expect(answered.status(), 'submitAnswer').toBe(200);
    expect(((await answered.json()) as { correct: boolean }).correct).toBe(false);
    return;
  }
  throw new Error('The new scenario was not drawn into a session in 12 tries');
}

/**
 * E2E-04 – the admin journey (FLOW-05, FLOW-06, US-14, US-15, US-16, US-17):
 * the first admin logs in, creates a scenario, edits it, sees it in the statistics and
 * deletes it after a confirmation.
 *
 * Test cases of the test plan: TC-63, TC-71. The subject starts with "A E2E", which sorts
 * before every seed subject: among scenarios with the same rate the statistics order by
 * title (D-11), so the scenario is certain to be among the five that are shown.
 */
test('E2E-04 an admin creates, edits and deletes a scenario and sees it in the statistics', async ({
  page,
  request,
}) => {
  const subject = `A E2E scenario ${uniqueId()}`;
  const editedSubject = `${subject} (edited)`;

  // AC-18.2 / UC-07 step 6: the bootstrap admin of the stack can log in.
  const token = await logIn(page, adminCredentials());
  await expect(page.getByRole('heading', { name: 'Administration' })).toBeVisible();

  const table = page.getByRole('region', { name: 'All scenarios' });
  const search = page.getByLabel('Search scenarios');
  const toast = (text: string) => page.getByRole('status').filter({ hasText: text });

  await test.step('FLOW-05 steps 1–4: create a scenario', async () => {
    await navLink(page, 'Scenarios').click();
    await expect(table).toBeVisible();
    await page.getByRole('link', { name: 'New scenario' }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'New scenario' })).toBeVisible();

    // AC-15.2: an invalid form is not sent; every field gets its message.
    await page.getByRole('button', { name: 'Save scenario' }).click();
    await expect(page.getByRole('alert').filter({ hasText: 'need your attention' })).toBeVisible();
    await expect(page.getByText('Enter a subject.').first()).toBeVisible();

    await page.getByLabel('Subject', { exact: true }).fill(subject);
    await page.getByLabel('Sender name', { exact: true }).fill('Northwind Parcel Service');
    await page
      .getByLabel('Sender address', { exact: true })
      .fill('delivery@northwind-parcel.example.org');
    await page
      .getByLabel('Body', { exact: true })
      .fill('Your parcel could not be delivered.\n\nConfirm your address within 24 hours.');
    await page.getByRole('button', { name: 'Add link' }).click();
    await page.getByLabel('Link 1 – text').fill('Track my parcel');
    await page.getByLabel('Link 1 – real target').fill('http://parcel-tracking.test/confirm');
    await page
      .getByRole('group', { name: 'Correct verdict' })
      .getByRole('radio', { name: 'Phishing' })
      .check();
    await page.getByRole('checkbox', { name: /^Suspicious link/ }).check();
    await page.getByRole('checkbox', { name: /^Urgent or threatening language/ }).check();
    await page.getByLabel('Difficulty').selectOption('medium');
    await page
      .getByLabel('Explanation', { exact: true })
      .fill(
        'The link goes to another domain than the sender, and the deadline is there to rush you.',
      );

    // The preview shows the message as a learner will see it, without the answer key.
    const preview = page.getByRole('region', { name: 'Preview' });
    await expect(preview.getByRole('heading', { name: subject })).toBeVisible();
    await expect(preview).toContainText('http://parcel-tracking.test/confirm');
    await expect(preview.getByRole('link')).toHaveCount(0);

    await page.getByRole('button', { name: 'Save scenario' }).click();
    await expect(toast('Scenario saved.')).toBeVisible();
    await expect(page.locator(SCREEN.adminScenarios)).toBeVisible();

    await search.fill(subject);
    const row = table.getByRole('row').filter({ hasText: subject });
    await expect(row).toHaveCount(1);
    await expect(row).toContainText('Phishing');
    await expect(row).toContainText('delivery@northwind-parcel.example.org');
  });

  let scenarioId = '';

  await test.step('FLOW-05 steps 5–6: edit the scenario', async () => {
    const edit = table.getByRole('link', { name: `Edit: ${subject}`, exact: true });
    const href = (await edit.getAttribute('href')) ?? '';
    scenarioId = /\/admin\/scenarios\/([^/]+)\/edit$/.exec(href)?.[1] ?? '';
    expect(scenarioId).not.toBe('');

    await edit.click();
    await expect(page.getByRole('heading', { level: 1, name: 'Edit scenario' })).toBeVisible();
    // The form opens filled in, with the answer key (AC-14.2).
    await expect(page.getByLabel('Subject', { exact: true })).toHaveValue(subject);
    await expect(
      page.getByRole('group', { name: 'Correct verdict' }).getByRole('radio', { name: 'Phishing' }),
    ).toBeChecked();
    await expect(page.getByRole('checkbox', { name: /^Suspicious link/ })).toBeChecked();
    await expect(page.getByLabel('Link 1 – text')).toHaveValue('Track my parcel');

    await page.getByLabel('Subject', { exact: true }).fill(editedSubject);
    await page.getByLabel('Difficulty').selectOption('hard');
    await page.getByRole('button', { name: 'Save scenario' }).click();
    await expect(toast('Scenario saved.')).toBeVisible();

    await search.fill(editedSubject);
    const row = table.getByRole('row').filter({ hasText: editedSubject });
    await expect(row).toHaveCount(1);
    await expect(row).toContainText('Hard');
  });

  await test.step('FLOW-06: the scenario appears in the statistics once it has an answer', async () => {
    await answerWrongly(request, token, scenarioId);

    await navLink(page, 'Statistics').click();
    const stats = page.locator(SCREEN.adminStats);
    await expect(stats.getByRole('region', { name: 'Users' })).toContainText(/\d+/);
    await expect(stats.getByRole('region', { name: 'Completed sessions' })).toContainText(/\d+/);
    await expect(stats.getByRole('region', { name: 'Average score' })).toContainText('/ 100');

    const hardest = stats.getByRole('table', { name: /Hardest scenarios/ });
    const row = hardest.getByRole('row').filter({ hasText: editedSubject });
    await expect(row).toHaveCount(1);
    await expect(row).toContainText('0 %');
    // FR-66: aggregates only – nothing on the screen leads to a person or an answer.
    await expect(stats.getByRole('link')).toHaveCount(0);
  });

  await test.step('FLOW-05 steps 7–8: delete asks for confirmation; cancel keeps the row', async () => {
    await navLink(page, 'Scenarios').click();
    await search.fill(editedSubject);
    const remove = table.getByRole('button', { name: `Delete: ${editedSubject}`, exact: true });
    const dialog = page.getByRole('alertdialog', { name: 'Delete this scenario?' });

    await remove.click();
    await expect(dialog).toContainText(editedSubject);
    await dialog.getByRole('button', { name: 'Cancel' }).click();
    await expect(dialog).toHaveCount(0);
    await expect(table.getByRole('row').filter({ hasText: editedSubject })).toHaveCount(1);

    await remove.click();
    await dialog.getByRole('button', { name: 'Delete scenario' }).click();
    await expect(toast('Scenario deleted.')).toBeVisible();
    await expect(dialog).toHaveCount(0);
    await expect(
      page.getByRole('heading', { name: 'No scenario matches your search' }),
    ).toBeVisible();
  });

  await test.step('a deleted scenario is gone from the statistics too', async () => {
    await navLink(page, 'Statistics').click();
    const stats = page.locator(SCREEN.adminStats);
    await expect(stats.getByRole('region', { name: 'Users' })).toBeVisible();
    await expect(stats.getByText(editedSubject)).toHaveCount(0);
  });
});
