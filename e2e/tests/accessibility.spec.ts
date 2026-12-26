import { test } from '@playwright/test';
import { scanScreen } from '../support/axe.js';
import { tourAdminScreens, tourLearnerScreens, tourVisitorScreens } from '../support/tour.js';

/**
 * Accessibility scan of every screen (NFR-14; also NFR-10 colour contrast and NFR-12
 * accessible names, which are axe rules of the same tags).
 *
 * axe runs on each stop of the screen tour (support/tour.ts): SCR-01 … SCR-11 with their
 * error, empty and dialog states, at 1366×768 (`chromium`) and at 390×844 (`mobile`).
 * A violation of impact *serious* or *critical* fails the test; every scan is written to
 * `e2e/reports/axe/` and attached to the HTML report.
 *
 * An automated scan finds only part of the WCAG problems. The keyboard spec and the
 * usability evaluation (T-80) complement it (test plan, section 16).
 */
test.describe('axe: no serious or critical violation on any screen (NFR-14)', () => {
  test('visitor screens: SCR-01, SCR-02, SCR-11', async ({ page }, testInfo) => {
    await tourVisitorScreens(page, async (screen) => {
      await scanScreen(page, testInfo, screen);
    });
  });

  test('learner screens: SCR-03 … SCR-07, SCR-11', async ({ page, request }, testInfo) => {
    await tourLearnerScreens(page, request, async (screen) => {
      await scanScreen(page, testInfo, screen);
    });
  });

  test('admin screens: SCR-03, SCR-08 … SCR-10', async ({ page }, testInfo) => {
    await tourAdminScreens(page, async (screen) => {
      await scanScreen(page, testInfo, screen);
    });
  });
});
