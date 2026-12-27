import { expect, test, type Page, type TestInfo } from '@playwright/test';
import { horizontalOverflow, saveScreenshot } from '../support/app.js';
import { tourAdminScreens, tourLearnerScreens, tourVisitorScreens } from '../support/tour.js';

/**
 * NFR-36 / AC-09.3 / TC-34 – no screen scrolls sideways at 390×844 or 1366×768.
 *
 * Every stop of the screen tour is measured in the `chromium` project (1366×768) and in the
 * `mobile` project (390×844). A screenshot of each stop is written to
 * `e2e/reports/screenshots/<project>/`; the E2E report uses a selection of them.
 */
test.describe('no horizontal scrolling on any screen (NFR-36)', () => {
  const measure = (page: Page, testInfo: TestInfo) => async (screen: string) => {
    expect.soft(await horizontalOverflow(page), `horizontal overflow on "${screen}"`).toBe(0);
    await saveScreenshot(page, testInfo, screen);
  };

  test('visitor screens', async ({ page }, testInfo) => {
    await tourVisitorScreens(page, measure(page, testInfo));
  });

  test('learner screens', async ({ page, request }, testInfo) => {
    await tourLearnerScreens(page, request, measure(page, testInfo));
  });

  test('admin screens', async ({ page }, testInfo) => {
    await tourAdminScreens(page, measure(page, testInfo));
  });
});
