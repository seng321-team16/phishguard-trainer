import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { defineConfig, devices } from '@playwright/test';

// The administrator credentials come from the same .env that starts the stack.
// Variables that are already set in the shell win over the file.
const envFile = fileURLToPath(new URL('../.env', import.meta.url));
if (existsSync(envFile)) process.loadEnvFile(envFile);

/**
 * The tests run against an already running system, by default the Compose stack:
 *   docker compose up --build -d
 *   npm run e2e
 */
export default defineConfig({
  testDir: './tests',
  // One database is shared by all tests, so they run one after the other.
  workers: 1,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: process.env.E2E_BASE_URL ?? 'http://localhost:8080',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    {
      name: 'chromium',
      use: {
        ...devices['Desktop Chrome'],
        // Only for machines where Playwright's own Chromium cannot be downloaded.
        launchOptions: { executablePath: process.env.E2E_CHROMIUM_PATH },
      },
    },
  ],
});
