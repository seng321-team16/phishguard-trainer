# Integration and end-to-end test report

Project: PhishGuard Trainer (SENG 321, Team 16). Date of the results: 26 December 2026. Commit tested: `05d87fb` on `develop`.

## 1 Summary

| Level | Tool | Scope | Result |
|---|---|---|---|
| Unit (api) | Vitest | 33 files | 612 passed |
| Seed data (api) | Vitest | 1 file | 20 passed |
| Integration (api) | Vitest, Supertest, PostgreSQL 16 | 11 files | 469 passed, 1 todo |
| Unit (web) | Vitest, Testing Library | 17 files | 319 passed |
| End-to-end | Playwright, Chromium | 7 tests | 7 passed |

Line coverage: api 94.04 % (unit and integration together), web 98.27 %. Both gates require 80 %.

## 2 Environments

- **Integration and unit tests:** Linux, Node.js 22, a fresh PostgreSQL 16 database. In CI the job `test` provides the database as a service.
- **End-to-end tests:** the Docker Compose stack (`db`, `migrate`, `api`, `web`), run on the Windows development machine with `npm run e2e`; CI repeats them in the job `e2e` on every pull request.

## 3 Integration tests

Each file drives the real request pipeline (contract validator, routes, middleware, services, Prisma) against PostgreSQL.

| File (`api/test/integration/`) | Area | Passed |
|---|---|---|
| `register.test.ts` | Registration | 24 |
| `auth.test.ts` | Login and tokens | 33 |
| `rateLimit.test.ts` | Login rate limit | 27 (1 todo) |
| `authorization.test.ts` | Roles and access to other users' data | 67 |
| `validation.test.ts` | Contract validation | 23 |
| `safety.test.ts` | Safety rules | 81 |
| `sessionStart.test.ts` | Starting a session | 32 |
| `answers.test.ts` | Submitting verdicts | 31 |
| `complete.test.ts` | Scoring and completion | 24 |
| `adminScenarios.test.ts` | Scenario management | 119 |
| `seed.test.ts` | Seed script | 8 |

## 4 End-to-end tests

| File (`e2e/tests/`) | Flow |
|---|---|
| `auth.spec.ts` | Register, log in, log out; wrong password; duplicate account |
| `training.spec.ts` | Complete a two-scenario session and find it in the history |
| `admin.spec.ts` | Administrator creates, edits and deletes a scenario |
| `access.spec.ts` | Learner is refused on the admin screen and the admin API; request without a token is refused |

## 5 How to repeat

```bash
# unit and integration
docker compose --profile test up -d db-test
TEST_DATABASE_URL=postgres://phishguard_test:phishguard_test@localhost:5433/phishguard_test npm run test:coverage
# end to end
docker compose up --build -d
npm run e2e
```

## 6 Limits

- The end-to-end tests run in Chromium only and do not cover the score trend or paging of the admin list.
- The one `todo` in the integration suite is the registration rate limit, which is not built yet (#181).
- Open defects found earlier are tracked as GitHub issues (#179 to #182).
