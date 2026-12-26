import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { defineConfig, devices } from '@playwright/test';
import { BASE_URL, LAPTOP, PHONE } from './support/env.js';

// The administrator credentials come from the same .env that starts the stack.
// Variables that are already set in the shell win over the file.
const envFile = fileURLToPath(new URL('../.env', import.meta.url));
if (existsSync(envFile)) process.loadEnvFile(envFile);

// Only for machines where Playwright's own Chromium cannot be downloaded.
const launchOptions = { executablePath: process.env.E2E_CHROMIUM_PATH };

/**
 * The tests run against an already running system, by default the Compose stack:
 *   docker compose up --build -d
 *   npm run e2e
 */
export default defineConfig({
  testDir: './tests',
  // One database is shared by all tests, so they run one after the other.
  workers: 1,
  timeout: 90_000,
  expect: { timeout: 10_000 },
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: BASE_URL,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    {
      name: 'chromium',
      testIgnore: /mobile-training\.spec\.ts/,
      use: { ...devices['Desktop Chrome'], viewport: LAPTOP, launchOptions },
    },
    {
      // The phone flow and the screen checks at phone size (NFR-35, D-10).
      name: 'mobile',
      testMatch: /(mobile-training|layout|accessibility)\.spec\.ts/,
      use: {
        ...devices['Desktop Chrome'],
        viewport: PHONE,
        deviceScaleFactor: 2,
        isMobile: true,
        hasTouch: true,
        launchOptions,
      },
    },
    // Opt-in (NFR-35): the learner journey in the other two browsers. Needs
    // `npx playwright install firefox` and an installed Microsoft Edge.
    ...(process.env.E2E_ALL_BROWSERS
      ? [
          {
            name: 'firefox',
            testMatch: /learner-journey\.spec\.ts/,
            use: { ...devices['Desktop Firefox'], viewport: LAPTOP },
          },
          {
            name: 'msedge',
            testMatch: /learner-journey\.spec\.ts/,
            use: { ...devices['Desktop Edge'], channel: 'msedge', viewport: LAPTOP },
          },
        ]
      : []),
  ],
});
