import { spawn } from 'node:child_process';
import { createServer } from 'node:net';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

/**
 * The fail-closed start-up of `server.ts` (ADR-0006, TD-12): the entry point itself is
 * started as a child process, the way `npm run dev` starts it. `config.test.ts` tests
 * the check; these tests prove that the server uses it before anything else happens.
 */

const API_ROOT = fileURLToPath(new URL('..', import.meta.url));
const EXAMPLE_SECRET = 'change-me-to-a-long-random-value';

/** A port that is free right now, so a server that did start would not fail on the port. */
function freePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const probe = createServer();
    probe.once('error', reject);
    probe.listen(0, '127.0.0.1', () => {
      const address = probe.address();
      probe.close(() => {
        if (address === null || typeof address === 'string') {
          reject(new Error('no port'));
        } else {
          resolve(address.port);
        }
      });
    });
  });
}

interface StartResult {
  code: number | null;
  output: string;
}

/** Starts `src/server.ts` with the given JWT_SECRET (undefined: not set) and waits for its end. */
async function startServer(jwtSecret: string | undefined): Promise<StartResult> {
  const env: NodeJS.ProcessEnv = {
    ...process.env,
    // Not "test": the logger is silent there, and the log line is part of the check.
    NODE_ENV: 'production',
    PORT: String(await freePort()),
    // Nothing listens here. A start-up that got past the configuration check would
    // fail on the database, with another reason, or listen: both fail the tests.
    DATABASE_URL: 'postgres://nobody:nothing@127.0.0.1:1/none',
    // Set but empty would be another case; the key is removed below when undefined.
    JWT_SECRET: jwtSecret,
  };
  if (jwtSecret === undefined) {
    delete env.JWT_SECRET;
  }
  delete env.ADMIN_BOOTSTRAP_USERNAME;
  delete env.ADMIN_BOOTSTRAP_PASSWORD;

  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, ['--import', 'tsx', 'src/server.ts'], {
      cwd: API_ROOT,
      env,
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    let output = '';
    child.stdout.on('data', (chunk: Buffer) => (output += chunk.toString('utf8')));
    child.stderr.on('data', (chunk: Buffer) => (output += chunk.toString('utf8')));

    // A server that started would never end: stop it so the test fails on the exit code.
    const timer = setTimeout(() => child.kill(), 20_000);
    child.once('error', (error) => {
      clearTimeout(timer);
      reject(error);
    });
    child.once('close', (code) => {
      clearTimeout(timer);
      resolve({ code, output });
    });
  });
}

describe('server.ts start-up (ADR-0006, TD-12)', () => {
  it.each([
    { name: 'without JWT_SECRET', secret: undefined, reason: /JWT_SECRET: is not set/ },
    {
      name: 'with the example JWT_SECRET of .env.example',
      secret: EXAMPLE_SECRET,
      reason: /JWT_SECRET.*\.env\.example/,
    },
  ])(
    'exits with code 1 before the port is bound $name',
    async ({ secret, reason }) => {
      const { code, output } = await startServer(secret);

      expect(code).toBe(1);
      expect(output).toContain('API failed to start');
      // The reason is the configuration check, not a later step (database, bootstrap).
      expect(output).toMatch(reason);
      expect(output).not.toContain('API listening');
      // The log names the variable, never its value.
      expect(output).not.toContain('to-a-long-random-value');
    },
    30_000,
  );
});
