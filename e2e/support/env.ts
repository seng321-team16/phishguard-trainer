import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));

/** The `e2e/` folder. */
export const E2E_DIR = path.resolve(here, '..');
/** The repository root. */
export const ROOT_DIR = path.resolve(E2E_DIR, '..');
/** Results of the last run that the report is written from (git-ignored). */
export const REPORTS_DIR = path.join(E2E_DIR, 'reports');

/** Address of the web container, the only published port of the stack (NFR-06). */
export const BASE_URL = process.env.E2E_BASE_URL ?? 'http://localhost:8080';

/** The two viewports of decision D-10. */
export const LAPTOP = { width: 1366, height: 768 } as const;
export const PHONE = { width: 390, height: 844 } as const;

export interface Credentials {
  username: string;
  password: string;
}

/**
 * The first administrator of the stack under test (US-17). playwright.config.ts loads the
 * root .env, the same file that starts the stack; variables set in the shell win over it.
 * The password is never written to a report: tests only type it into the login form.
 */
export function adminCredentials(): Credentials {
  const username = process.env.ADMIN_BOOTSTRAP_USERNAME;
  const password = process.env.ADMIN_BOOTSTRAP_PASSWORD;
  if (!username || !password) {
    throw new Error('Set ADMIN_BOOTSTRAP_USERNAME and ADMIN_BOOTSTRAP_PASSWORD (see .env).');
  }
  return { username, password };
}
