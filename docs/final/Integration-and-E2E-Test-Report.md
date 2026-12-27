# Integration and end-to-end test report

Project: PhishGuard Trainer (SENG 321, Team 16). Date of the results: 26 December 2026. Code tested: release candidate of `v1.0.0` (pull request [#194](https://github.com/seng321-team16/phishguard-trainer/pull/194), commit `28cd51e`). [CI run](https://github.com/seng321-team16/phishguard-trainer/actions/runs/51986798427).

## 1 Summary

| Level | Tool | Scope | Result |
|---|---|---|---|
| Unit and seed data (api) | Vitest | 39 files | 689 passed |
| Integration (api) | Vitest, Supertest, PostgreSQL 16 | 16 files | 648 passed, 1 todo |
| Unit and component (web) | Vitest, Testing Library | 18 files | 342 passed |
| End-to-end | Playwright, axe, Chromium | 15 spec files, two viewports | 36 passed |
| End-to-end, all browsers | the same, plus the learner journey in Firefox and Microsoft Edge | 38 tests | 38 passed |

Line coverage: api 98.82 % (unit and integration together), web 98.31 %. Both gates require 80 %.

## 2 Environments

- **Integration and unit tests:** CI job `test`, Ubuntu, Node.js 24, PostgreSQL 16 as a service.
- **End-to-end tests:** the Docker Compose stack (`db`, `migrate`, `api`, `web`), in the CI job `e2e` on Ubuntu (36 tests) and on a Windows 11 machine with Docker Desktop (38 tests, all browsers).

## 3 Integration tests

Each file drives the real request pipeline (contract validator, routes, middleware, services, Prisma) against PostgreSQL. Response validation is on, so an answer that breaks the contract fails the test.

| File (`api/test/integration/`) | Area | Passed |
|---|---|---|
| `register.test.ts` | Registration | 24 |
| `auth.test.ts` | Login and tokens | 33 |
| `rateLimit.test.ts` | Login rate limit | 27 (1 todo) |
| `authorization.test.ts` | Roles and access to other users' data | 74 |
| `validation.test.ts` | Contract validation | 24 |
| `safety.test.ts` | Input safety and error answers | 81 |
| `asvs.test.ts` | OWASP ASVS checks (passwords, injection, tokens in logs) | 16 |
| `securityHeaders.test.ts` | Security headers and CORS | 26 |
| `sessionStart.test.ts` | Starting a session | 33 |
| `answers.test.ts` | Submitting verdicts | 31 |
| `complete.test.ts` | Scoring and completion | 24 |
| `adminScenarios.test.ts` | Scenario management and audit events | 119 |
| `stats.test.ts` | Admin statistics | 24 |
| `seed.test.ts` | Seed script | 8 |
| `operations.test.ts` | Every operation with its documented statuses | 59 |
| `operationCoverage.test.ts` | Check that no documented status is without a test (section 6) | 45 |

## 4 End-to-end tests

| File (`e2e/tests/`) | What it shows |
|---|---|
| `auth.spec.ts` | Register, log in, log out; wrong password; duplicate account |
| `training.spec.ts`, `learner-journey.spec.ts` | A session of two and of ten scenarios, summary and history |
| `mobile-training.spec.ts` | The training flow at 390×844 |
| `admin.spec.ts`, `admin-scenarios.spec.ts` | Administrator creates, edits and deletes a scenario and sees the statistics |
| `access.spec.ts`, `access-control.spec.ts` | A learner is refused on the admin screens and by the admin API; a request without a token is refused |
| `login-rate-limit.spec.ts` | The sixth failed login gets 429 and the screen shows the wait time |
| `security-headers.spec.ts` | Headers of the web server, error format, CORS |
| `accessibility.spec.ts` | axe scan of 23 screens and states at two viewports |
| `keyboard.spec.ts` | Learner and administrator journeys with the keyboard only |
| `layout.spec.ts`, `feedback-visibility.spec.ts` | No horizontal scrolling; feedback visible without scrolling for all 30 seed scenarios |
| `page-load.spec.ts` | Load time of the login screen |

## 5 Measured quality requirements

| Requirement | Target | Result |
|---|---|---|
| NFR-04 login screen loads (median of 5 cold runs) | ≤ 2,000 ms | 58 ms (production build behind nginx, Linux test machine) |
| NFR-09 feedback visible at 1366×768 | every seed scenario | 30 of 30 |
| NFR-11, NFR-13 keyboard only, visible focus | complete journeys | passed |
| NFR-14 serious or critical axe violations | 0 | 0 in 46 scans |
| NFR-36 screens with horizontal scrolling | 0 | 0 |
| NFR-03 response time with 20 learners for 2 minutes (p95, `npm run perf`) | ≤ 300 ms each | start 39 ms (220 requests), answer 31 ms (2,200), complete 31 ms (220); 0 failed |
| NFR-16 data after a restart of the API and a stop and start of the stack (`npm run restart-check`) | 0 records lost | 0 lost |
| NFR-35 learner journey in three browsers | 3 of 3 | Chromium, Firefox, Edge |

NFR-03, NFR-16 and NFR-35 were measured on the Docker Compose stack on Windows 11.

## 6 Documented answers that the API never sends

`operationCoverage.test.ts` compares the contract with the tests. Two documented statuses have no test, because they are not built: `429` of `registerUser` and of `startSession` (#181, [ADR-0004](../adr/0004-login-rate-limit-failed-attempts-only.md)). They are listed by name in the test, so a third gap would fail the build.

## 7 Limits

- CI runs the browser tests in Chromium only. Firefox and Microsoft Edge are an optional run on a developer machine (`E2E_ALL_BROWSERS=1`).
- The one `todo` in the integration suite is the registration rate limit (#181).
- No test with real users has been held ([usability evaluation](Usability-Evaluation.md)).

## 8 How to repeat

```bash
# unit and integration
docker compose --profile test up -d db-test
TEST_DATABASE_URL=postgres://phishguard_test:phishguard_test@localhost:5433/phishguard_test npm run test:coverage
# end to end
docker compose up --build -d
npm run e2e
npm run perf
npm run restart-check
```
