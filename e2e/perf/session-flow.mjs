// NFR-03 / QM-03: response time of startSession, submitAnswer and completeSession with
// 20 simulated learners. Runs against the started stack, needs no extra tool:
//
//   docker compose up --build -d
//   node e2e/perf/session-flow.mjs            (2 minutes; DURATION_S, USERS and BASE_URL change it)
//
// Every learner registers, logs in and then repeats complete sessions of ten scenarios with
// a pause of 1 s between two requests. Exit code 1: p95 over 300 ms, or a failed request.

const BASE = (process.env.BASE_URL ?? 'http://localhost:8080') + '/api/v1';
const USERS = Number(process.env.USERS ?? 20);
const DURATION_MS = Number(process.env.DURATION_S ?? 120) * 1000;
const THINK_MS = 1000;
const LIMIT_MS = 300;

const samples = { startSession: [], submitAnswer: [], completeSession: [] };
let failures = 0;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function call(path, { token, body, operation, expected }) {
  const started = performance.now();
  const response = await fetch(BASE + path, {
    method: 'POST',
    headers: {
      ...(body && { 'Content-Type': 'application/json' }),
      ...(token && { Authorization: `Bearer ${token}` }),
    },
    body: body && JSON.stringify(body),
  });
  const json = await response.json();
  if (operation) samples[operation].push(performance.now() - started);
  if (response.status !== expected) {
    failures += 1;
    throw new Error(`${path}: expected ${expected}, got ${response.status}`);
  }
  return json;
}

async function learner(index, end) {
  const username = `perf-${Date.now().toString(36)}-${index}`;
  const password = `Perf-${crypto.randomUUID()}`;
  await call('/auth/register', {
    body: { username, email: `${username}@example.com`, password },
    expected: 201,
  });
  const { accessToken: token } = await call('/auth/login', {
    body: { username, password },
    expected: 200,
  });
  // Learners do not all click in the same millisecond.
  await sleep(Math.random() * THINK_MS);

  while (Date.now() < end) {
    const session = await call('/sessions', {
      token,
      body: { scenarioCount: 10 },
      operation: 'startSession',
      expected: 201,
    });
    for (const scenario of session.scenarios) {
      await sleep(THINK_MS);
      await call(`/sessions/${session.id}/answers`, {
        token,
        body: { scenarioId: scenario.id, verdict: 'phishing', flaggedIndicators: [] },
        operation: 'submitAnswer',
        expected: 200,
      });
    }
    await sleep(THINK_MS);
    await call(`/sessions/${session.id}/complete`, {
      token,
      operation: 'completeSession',
      expected: 200,
    });
  }
}

const percentile = (values, share) =>
  [...values].sort((a, b) => a - b)[Math.max(0, Math.ceil(values.length * share) - 1)];

const end = Date.now() + DURATION_MS;
const results = await Promise.allSettled(
  Array.from({ length: USERS }, (_, index) => learner(index, end)),
);
for (const result of results) {
  if (result.status === 'rejected') console.error(String(result.reason));
}

let passed = results.every((result) => result.status === 'fulfilled') && failures === 0;
console.log(`${USERS} learners, ${DURATION_MS / 1000} s, limit p95 <= ${LIMIT_MS} ms`);
for (const [operation, values] of Object.entries(samples)) {
  const p95 = percentile(values, 0.95) ?? Number.NaN;
  if (!(p95 <= LIMIT_MS)) passed = false;
  const median = percentile(values, 0.5) ?? Number.NaN;
  console.log(
    `${operation.padEnd(16)} n=${values.length}  median=${median.toFixed(0)} ms  p95=${p95.toFixed(0)} ms`,
  );
}
console.log(passed ? 'PASSED' : 'FAILED');
process.exit(passed ? 0 : 1);
