import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { expect, test } from '@playwright/test';
import { SCREEN } from '../support/app.js';
import { LAPTOP, REPORTS_DIR } from '../support/env.js';

const RUNS = 5;
const LIMIT_MS = 2_000;

/**
 * NFR-04 – the login screen finishes its initial load within 2 seconds on localhost:
 * time from navigation start to the end of the load event (Navigation Timing), median of
 * five cold-cache runs against the production build, viewport 1366×768.
 *
 * "Cold" means a new browser context for every run: nothing is cached, no connection is
 * reused. The measured values are written to `e2e/reports/page-load.json`; a report that
 * quotes them must name the machine (test plan, section 6).
 */
test('NFR-04 the login screen loads within 2 s (median of 5 cold runs)', async ({
  browser,
}, testInfo) => {
  const loadTimes: number[] = [];
  const transferred: number[] = [];

  for (let run = 0; run < RUNS; run += 1) {
    const context = await browser.newContext({ viewport: LAPTOP });
    const page = await context.newPage();
    await page.goto('/login', { waitUntil: 'load' });
    // The screen is usable, not only loaded.
    await expect(page.locator(SCREEN.login)).toBeVisible();

    const timing = await page.evaluate(async () => {
      // loadEventEnd is filled in right after the load handlers have returned.
      const navigation = () =>
        performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined;
      for (let waited = 0; waited < 50; waited += 1) {
        if ((navigation()?.loadEventEnd ?? 0) > 0) break;
        await new Promise((resolve) => setTimeout(resolve, 20));
      }
      const entry = navigation();
      const bytes = performance
        .getEntriesByType('resource')
        .reduce((sum, resource) => sum + (resource as PerformanceResourceTiming).transferSize, 0);
      return {
        load: entry === undefined ? -1 : entry.loadEventEnd - entry.startTime,
        bytes: bytes + (entry === undefined ? 0 : entry.transferSize),
      };
    });
    expect(timing.load, `run ${run + 1}: load event measured`).toBeGreaterThan(0);
    loadTimes.push(Math.round(timing.load));
    transferred.push(timing.bytes);
    await context.close();
  }

  const sorted = [...loadTimes].sort((a, b) => a - b);
  const median = sorted[Math.floor(RUNS / 2)] ?? Number.NaN;
  const result = {
    runs: RUNS,
    loadTimesMs: loadTimes,
    medianMs: median,
    limitMs: LIMIT_MS,
    transferredBytes: transferred,
  };
  const json = JSON.stringify(result, null, 2);
  mkdirSync(REPORTS_DIR, { recursive: true });
  writeFileSync(path.join(REPORTS_DIR, 'page-load.json'), json, 'utf8');
  await testInfo.attach('NFR-04 load times', { body: json, contentType: 'application/json' });

  expect(median, `median of ${loadTimes.join(', ')} ms`).toBeLessThanOrEqual(LIMIT_MS);
});
