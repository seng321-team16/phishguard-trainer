// NFR-16 / QM-16: stored data survives a restart of the API and a stop and start of the
// whole stack. Run it in the repository root against the started stack:
//
//   node e2e/perf/restart-check.mjs
//
// It creates one learner with one completed session of ten answers, restarts, and reads the
// history again. It never deletes the database volume. Exit code 1: a record is missing.
import { execFileSync } from 'node:child_process';

const BASE = (process.env.BASE_URL ?? 'http://localhost:8080') + '/api/v1';

async function call(method, path, token, body) {
  const response = await fetch(BASE + path, {
    method,
    headers: {
      ...(body && { 'Content-Type': 'application/json' }),
      ...(token && { Authorization: `Bearer ${token}` }),
    },
    body: body && JSON.stringify(body),
  });
  if (!response.ok) throw new Error(`${method} ${path}: status ${response.status}`);
  return response.json();
}

function compose(...args) {
  console.log(`> docker compose ${args.join(' ')}`);
  execFileSync('docker', ['compose', ...args], { stdio: 'inherit' });
}

/** Waits until the API answers through nginx; gives up after the 180 s of NFR-15. */
async function healthy() {
  const deadline = Date.now() + 180_000;
  while (Date.now() < deadline) {
    try {
      await call('GET', '/health');
      return;
    } catch {
      await new Promise((resolve) => setTimeout(resolve, 1000));
    }
  }
  throw new Error('The stack was not healthy after 180 s.');
}

const username = `restart-${Date.now().toString(36)}`;
const password = `Restart-${crypto.randomUUID()}`;

/** Logs in again (the account must exist) and reads the stored results. */
async function history() {
  const { accessToken } = await call('POST', '/auth/login', undefined, { username, password });
  return JSON.stringify(await call('GET', '/me/results', accessToken));
}

await call('POST', '/auth/register', undefined, {
  username,
  email: `${username}@example.com`,
  password,
});
const { accessToken } = await call('POST', '/auth/login', undefined, { username, password });
const session = await call('POST', '/sessions', accessToken, { scenarioCount: 10 });
for (const scenario of session.scenarios) {
  await call('POST', `/sessions/${session.id}/answers`, accessToken, {
    scenarioId: scenario.id,
    verdict: 'phishing',
    flaggedIndicators: [],
  });
}
await call('POST', `/sessions/${session.id}/complete`, accessToken);
const before = await history();
if (!before.includes(session.id)) throw new Error('The completed session is not in the history.');

compose('restart', 'api');
await healthy();
const afterRestart = (await history()) === before;
console.log(`After the restart of the API: ${afterRestart ? 'nothing lost' : 'RECORDS MISSING'}`);

compose('down');
compose('up', '-d');
await healthy();
const afterStop = (await history()) === before;
console.log(`After stop and start of the stack: ${afterStop ? 'nothing lost' : 'RECORDS MISSING'}`);

const passed = afterRestart && afterStop;
console.log(passed ? 'PASSED' : 'FAILED');
process.exit(passed ? 0 : 1);
