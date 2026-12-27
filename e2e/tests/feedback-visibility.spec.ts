import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { expect, test } from '@playwright/test';
import {
  answerScenario,
  boxOf,
  feedbackPanel,
  leaveFeedback,
  logIn,
  registerViaApi,
  saveScreenshot,
  SCREEN,
  startSession,
} from '../support/app.js';
import { BASE_URL, LAPTOP, REPORTS_DIR, ROOT_DIR } from '../support/env.js';

interface FeedbackMeasurement {
  subject: string;
  panelTop: number;
  panelBottom: number;
  /** The panel lies inside the window (QM-09). */
  insideWindow: boolean;
  pageScrollY: number;
  /** Pixels of the panel's content that can only be reached by scrolling inside the panel. */
  hiddenInsidePanel: number;
  /** Pixels of the explanation (the last part of the feedback) below the visible panel. */
  explanationCutOff: number;
  /** Pixels of the *Next scenario* button below the visible panel. */
  buttonCutOff: number;
}

/**
 * NFR-09 / QM-09 – after a verdict the feedback (result, correct verdict, indicators and
 * explanation) is completely visible without scrolling at 1366×768, for every seed scenario.
 * Runs in the `chromium` project only, whose viewport is 1366×768.
 *
 * A session holds at most 20 of the 30 seed scenarios, drawn at random. One learner
 * therefore answers sessions of 20 until the feedback of every seed scenario has been
 * measured once (three to five sessions, twelve at most). The subjects of the seed
 * scenarios are read from `api/prisma/seed/scenarios.json`, the file the stack was seeded
 * from. The measurements are written to `e2e/reports/nfr-09.json`.
 *
 * Three checks:
 * 1. QM-09: the panel lies inside the window and the page is not scrolled;
 * 2. NFR-09: the feedback down to the last line of the explanation is visible without
 *    scrolling inside the panel;
 * 3. the button that leads on (*Next scenario*) is visible without scrolling inside the panel.
 * Check 3 was the defect E2E-D01 (E2E report, section 8). The layout was fixed in T-25, so
 * the check is a normal test again and fails if the button is cut off for any seed scenario.
 */
test.describe('NFR-09 the feedback is visible without scrolling at 1366×768', () => {
  test.describe.configure({ mode: 'serial' });

  const SESSION_SIZE = 20;
  const MAX_SESSIONS = 12;
  const seedSubjects = (
    JSON.parse(
      readFileSync(path.join(ROOT_DIR, 'api', 'prisma', 'seed', 'scenarios.json'), 'utf8'),
    ) as { subject: string }[]
  ).map((scenario) => scenario.subject);
  const measured = new Map<string, FeedbackMeasurement>();

  test.beforeAll(async ({ browser }, testInfo) => {
    test.setTimeout(300_000);

    const context = await browser.newContext({ viewport: LAPTOP, baseURL: BASE_URL });
    const page = await context.newPage();
    const learner = await registerViaApi(context.request, 'nfr09');
    await logIn(page, learner);

    const allMeasured = () => seedSubjects.every((subject) => measured.has(subject));
    const cutOff = (bottom: number, visibleBottom: number) =>
      Math.max(0, Math.round(bottom - visibleBottom));
    let sessions = 0;
    let worstButtonCutOff = 0;

    while (sessions < MAX_SESSIONS && !allMeasured()) {
      sessions += 1;
      await startSession(page, SESSION_SIZE);
      for (let number = 1; number <= SESSION_SIZE; number += 1) {
        await expect(
          page.getByText(`Scenario ${number} of ${SESSION_SIZE}`, { exact: true }),
        ).toBeVisible();
        const subject = (
          await page
            .locator(`${SCREEN.training} article`)
            .getByRole('heading', { level: 1 })
            .innerText()
        ).trim();

        // The panel lists every red flag of the message, whatever the learner ticked.
        await answerScenario(page, 'Phishing');
        const panel = feedbackPanel(page);
        const box = await boxOf(panel);
        const explanation = await boxOf(
          panel.getByRole('heading', { name: 'Why' }).locator('xpath=following-sibling::p[1]'),
        );
        const button = await boxOf(panel.getByRole('button'));
        const entry: FeedbackMeasurement = {
          subject,
          panelTop: Math.round(box.top),
          panelBottom: Math.round(box.bottom),
          insideWindow:
            box.top >= 0 &&
            box.bottom <= LAPTOP.height &&
            box.left >= 0 &&
            box.right <= LAPTOP.width,
          pageScrollY: await page.evaluate(() => window.scrollY),
          hiddenInsidePanel: await panel.evaluate(
            (element) => element.scrollHeight - element.clientHeight,
          ),
          explanationCutOff: cutOff(explanation.bottom, box.bottom),
          buttonCutOff: cutOff(button.bottom, box.bottom),
        };
        measured.set(subject, entry);
        // Evidence for E2E-D01: the scenario whose button is cut off most.
        if (entry.buttonCutOff > worstButtonCutOff) {
          worstButtonCutOff = entry.buttonCutOff;
          await saveScreenshot(page, testInfo, 'E2E-D01 next button below the panel');
        }
        await leaveFeedback(page, number === SESSION_SIZE);
      }
      await expect(page.getByRole('heading', { level: 1, name: 'Session complete' })).toBeVisible();
      await page.getByRole('link', { name: 'Start another session' }).click();
    }
    await context.close();

    const seeds = seedSubjects.flatMap((subject) => measured.get(subject) ?? []);
    const result = {
      viewport: LAPTOP,
      sessionsAnswered: sessions,
      seedScenarios: seedSubjects.length,
      seedScenariosMeasured: seeds.length,
      panelOutsideWindow: seeds.filter((entry) => !entry.insideWindow).length,
      explanationCutOff: seeds.filter((entry) => entry.explanationCutOff > 0).length,
      buttonCutOff: seeds.filter((entry) => entry.buttonCutOff > 0).length,
      measurements: seeds,
    };
    const json = JSON.stringify(result, null, 2);
    mkdirSync(REPORTS_DIR, { recursive: true });
    writeFileSync(path.join(REPORTS_DIR, 'nfr-09.json'), json, 'utf8');
    await testInfo.attach('NFR-09 measurements', { body: json, contentType: 'application/json' });
  });

  /** Seed scenarios for which `problem` holds, as readable lines; a missing one counts. */
  const failing = (problem: (entry: FeedbackMeasurement) => string | null): string[] =>
    seedSubjects.flatMap((subject) => {
      const entry = measured.get(subject);
      if (entry === undefined) return [`${subject}: not measured`];
      const found = problem(entry);
      return found === null ? [] : [`${subject}: ${found}`];
    });

  test('the feedback of every seed scenario was measured', () => {
    expect(seedSubjects.filter((subject) => !measured.has(subject))).toEqual([]);
  });

  test('QM-09 the feedback panel lies inside the window and the page is not scrolled', () => {
    expect(
      failing((entry) => {
        if (!entry.insideWindow) return `panel at ${entry.panelTop}–${entry.panelBottom} px`;
        return entry.pageScrollY === 0 ? null : `page scrolled by ${entry.pageScrollY} px`;
      }),
    ).toEqual([]);
  });

  test('NFR-09 the feedback is visible down to the end of the explanation', () => {
    expect(
      failing((entry) =>
        entry.explanationCutOff === 0 ? null : `${entry.explanationCutOff} px cut off`,
      ),
    ).toEqual([]);
  });

  test('the Next scenario button is visible without scrolling inside the panel', () => {
    expect(
      failing((entry) => (entry.buttonCutOff === 0 ? null : `${entry.buttonCutOff} px cut off`)),
    ).toEqual([]);
  });
});
