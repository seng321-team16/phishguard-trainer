import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { expect, test, type Locator, type Page, type TestInfo } from '@playwright/test';
import { feedbackPanel, navLink, registerViaApi, SCREEN, uniqueId } from '../support/app.js';
import { adminCredentials, REPORTS_DIR, type Credentials } from '../support/env.js';

/**
 * NFR-11 – the main learner journey and the admin create / edit / delete are completed with
 * the keyboard alone: only Tab, Shift+Tab, Enter, Space and the arrow keys, plus typing
 * into text fields. No pointer action is used after the page has been opened.
 *
 * NFR-13 – every control the Tab key stops on shows a focus indicator: `tabTo` checks the
 * outline of each stop on the way and counts the stops without one (must be 0).
 *
 * Reaching every target with Tab also shows that there is no keyboard trap (WCAG 2.1.2);
 * the one place that holds the focus on purpose, the delete dialog, is checked explicitly.
 */

interface Stop {
  name: string;
  ring: boolean;
}

class Keyboard {
  readonly stops: Stop[] = [];

  constructor(private readonly page: Page) {}

  /** Presses Tab until `target` has the focus; checks the focus indicator of every stop. */
  async tabTo(target: Locator, description: string): Promise<void> {
    for (let presses = 0; presses < 90; presses += 1) {
      await this.page.keyboard.press('Tab');
      const stop = await this.page.evaluate(() => {
        const element = document.activeElement;
        if (element === null || element === document.body) return null;
        const style = getComputedStyle(element);
        const label = element instanceof HTMLInputElement ? element.labels?.[0]?.textContent : null;
        return {
          name: (element.getAttribute('aria-label') ?? label ?? element.textContent ?? '')
            .trim()
            .replace(/\s+/g, ' ')
            .slice(0, 60),
          // The focus ring of the design tokens: a solid outline of 3 px.
          ring: style.outlineStyle !== 'none' && Number.parseFloat(style.outlineWidth) >= 2,
        };
      });
      // Between the last and the first stop the focus rests on the window itself.
      if (stop === null) continue;
      this.stops.push(stop);
      expect.soft(stop.ring, `visible focus indicator on "${stop.name}"`).toBe(true);
      if (await target.evaluate((element) => element === document.activeElement)) return;
    }
    throw new Error(`The Tab key did not reach: ${description}`);
  }

  async type(text: string): Promise<void> {
    await this.page.keyboard.type(text);
  }

  async press(key: 'Enter' | 'Space' | 'Tab' | 'Shift+Tab' | `Arrow${string}`): Promise<void> {
    await this.page.keyboard.press(key);
  }

  /** SCR-01 with the keyboard: Tab to the fields, type, Enter. */
  async logIn(credentials: Credentials): Promise<void> {
    await this.page.goto('/login');
    await this.tabTo(this.page.getByLabel('Username', { exact: true }), 'Username');
    await this.type(credentials.username);
    await this.tabTo(this.page.getByLabel('Password', { exact: true }), 'Password');
    await this.type(credentials.password);
    await this.press('Enter');
    await expect(this.page.locator(SCREEN.home)).toBeVisible();
  }

  /** Writes the stops of the test to `e2e/reports/keyboard-<name>.json` and attaches them. */
  async report(testInfo: TestInfo, name: string): Promise<void> {
    const result = {
      journey: name,
      tabStopsChecked: this.stops.length,
      stopsWithoutFocusIndicator: this.stops.filter((stop) => !stop.ring).map((stop) => stop.name),
    };
    const json = JSON.stringify(result, null, 2);
    mkdirSync(REPORTS_DIR, { recursive: true });
    writeFileSync(path.join(REPORTS_DIR, `keyboard-${name}.json`), json, 'utf8');
    await testInfo.attach(`keyboard – ${name}`, { body: json, contentType: 'application/json' });
    expect(result.stopsWithoutFocusIndicator, 'NFR-13').toEqual([]);
  }
}

test('NFR-11 the learner journey is completed with the keyboard alone', async ({
  page,
  request,
}, testInfo) => {
  const learner = await registerViaApi(request, 'keys');
  const keys = new Keyboard(page);

  await keys.logIn(learner);

  // SCR-03: ten scenarios are preselected; eight times "arrow up" makes it two.
  const count = page.getByLabel('Number of scenarios');
  await keys.tabTo(count, 'Number of scenarios');
  for (let step = 0; step < 8; step += 1) await keys.press('ArrowUp');
  await expect(count).toHaveValue('2');
  await keys.tabTo(page.getByRole('button', { name: 'Start session' }), 'Start session');
  await keys.press('Enter');
  await expect(page.locator(SCREEN.training)).toBeVisible();

  for (let number = 1; number <= 2; number += 1) {
    await expect(page.getByText(`Scenario ${number} of 2`, { exact: true })).toBeVisible();
    const card = page.locator('[data-panel="verdict"]');
    const phishing = card.getByRole('radio', { name: /^Phishing/ });
    const legitimate = card.getByRole('radio', { name: /^Legitimate/ });

    // The radio group is one Tab stop; Space chooses, the arrow keys change the choice.
    await keys.tabTo(phishing, 'verdict radio group');
    await keys.press('Space');
    await expect(phishing).toBeChecked();
    await keys.press('ArrowRight');
    await expect(legitimate).toBeChecked();
    await keys.press('ArrowLeft');
    await expect(phishing).toBeChecked();

    // Space ticks a red flag; Enter submits the form.
    const firstFlag = card.getByRole('checkbox', { name: 'Sender address does not match' });
    await keys.tabTo(firstFlag, 'first red flag');
    await keys.press('Space');
    await expect(firstFlag).toBeChecked();
    await keys.press('Enter');

    // The feedback opens with the focus on it; the next Tab stop is its button.
    const panel = feedbackPanel(page);
    await expect(panel).toBeFocused();
    const next = panel.getByRole('button', {
      name: number === 2 ? 'See results' : 'Next scenario',
    });
    await keys.tabTo(next, 'button of the feedback panel');
    await keys.press('Enter');
  }

  await expect(page.getByRole('heading', { level: 1, name: 'Session complete' })).toBeVisible();
  await keys.tabTo(page.getByRole('link', { name: 'View history' }), 'View history');
  await keys.press('Enter');
  await expect(
    page.locator(SCREEN.history).getByRole('region', { name: 'Completed sessions' }),
  ).toBeVisible();

  await keys.tabTo(page.getByRole('button', { name: 'Log out' }), 'Log out');
  await keys.press('Enter');
  await expect(page.locator(SCREEN.login)).toBeVisible();

  await keys.report(testInfo, 'learner');
});

test('NFR-11 an admin creates, edits and deletes a scenario with the keyboard alone', async ({
  page,
}, testInfo) => {
  const subject = `E2E keyboard ${uniqueId()}`;
  const editedSubject = `${subject} edited`;
  const keys = new Keyboard(page);
  const field = (label: string) => page.getByLabel(label, { exact: true });
  const toast = (text: string) => page.getByRole('status').filter({ hasText: text });

  await keys.logIn(adminCredentials());
  await keys.tabTo(navLink(page, 'Scenarios'), 'Scenarios');
  await keys.press('Enter');
  await expect(page.getByRole('region', { name: 'All scenarios' })).toBeVisible();

  // Create.
  await keys.tabTo(page.getByRole('link', { name: 'New scenario' }), 'New scenario');
  await keys.press('Enter');
  await expect(page.getByRole('heading', { level: 1, name: 'New scenario' })).toBeVisible();
  await keys.tabTo(field('Subject'), 'Subject');
  await keys.type(subject);
  await keys.tabTo(field('Sender name'), 'Sender name');
  await keys.type('Facilities Team');
  await keys.tabTo(field('Sender address'), 'Sender address');
  await keys.type('facilities@example.com');
  await keys.tabTo(field('Body'), 'Body');
  await keys.type('The lift in building B is out of service on Friday.');
  const verdicts = page.getByRole('group', { name: 'Correct verdict' });
  await keys.tabTo(verdicts.getByRole('radio', { name: 'Phishing' }), 'Correct verdict');
  await keys.press('ArrowRight');
  await expect(verdicts.getByRole('radio', { name: 'Legitimate' })).toBeChecked();
  await keys.tabTo(field('Explanation'), 'Explanation');
  await keys.type('An ordinary notice from a known sender with no link and no request.');
  await keys.tabTo(page.getByRole('button', { name: 'Save scenario' }), 'Save scenario');
  await keys.press('Enter');
  await expect(toast('Scenario saved.')).toBeVisible();

  // Edit: find the row with the search box, open it, add a word to the subject.
  const search = page.getByLabel('Search scenarios');
  await keys.tabTo(search, 'Search scenarios');
  await keys.type(subject);
  await keys.tabTo(page.getByRole('link', { name: `Edit: ${subject}`, exact: true }), 'Edit');
  await keys.press('Enter');
  await expect(page.getByRole('heading', { level: 1, name: 'Edit scenario' })).toBeVisible();
  await expect(field('Subject')).toHaveValue(subject);
  await keys.tabTo(field('Subject'), 'Subject');
  // Tab selects the text of the field; "arrow right" puts the cursor at its end.
  await keys.press('ArrowRight');
  await keys.type(' edited');
  await expect(field('Subject')).toHaveValue(editedSubject);
  await keys.tabTo(page.getByRole('button', { name: 'Save scenario' }), 'Save scenario');
  await keys.press('Enter');
  await expect(toast('Scenario saved.')).toBeVisible();

  // Delete: the dialog takes the focus, keeps it, and gives it back.
  await keys.tabTo(search, 'Search scenarios');
  await keys.type(editedSubject);
  const remove = page.getByRole('button', { name: `Delete: ${editedSubject}`, exact: true });
  await keys.tabTo(remove, 'Delete');
  await keys.press('Enter');
  const dialog = page.getByRole('alertdialog', { name: 'Delete this scenario?' });
  const cancel = dialog.getByRole('button', { name: 'Cancel' });
  const confirm = dialog.getByRole('button', { name: 'Delete scenario' });
  // Focus starts on the safe choice and cannot leave the dialog.
  await expect(cancel).toBeFocused();
  await keys.press('Shift+Tab');
  await expect(confirm).toBeFocused();
  await keys.press('Tab');
  await expect(cancel).toBeFocused();
  // Cancel with Enter: the dialog closes, nothing is deleted, focus is back on the row.
  await keys.press('Enter');
  await expect(dialog).toHaveCount(0);
  await expect(remove).toBeFocused();

  await keys.press('Enter');
  await expect(cancel).toBeFocused();
  await keys.tabTo(confirm, 'Delete scenario');
  await keys.press('Enter');
  await expect(toast('Scenario deleted.')).toBeVisible();
  await expect(
    page.getByRole('heading', { name: 'No scenario matches your search' }),
  ).toBeVisible();
  // The row that had the focus is gone: focus moves to the title instead of being lost.
  await expect(page.getByRole('heading', { level: 1, name: 'Scenarios' })).toBeFocused();

  await keys.report(testInfo, 'admin');
});
