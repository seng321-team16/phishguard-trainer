# Sprint 3 Unit-Test and Coverage Report

| Field | Value |
|---|---|
| Project | PhishGuard Trainer – a phishing-awareness simulator |
| Version | 1.0 |
| Date | 2026-12-14 |
| Owner | Erol Yağız Gemalmaz (`ygzgemalmaz`) – QA / Test Automation |
| Team | SENG 321 – Team 16 |
| Related tasks | T-70 (this report), T-64 (test plan), T-45 (coverage gate), T-44 (CI workflow), T-04, T-07, T-09, T-11, T-14, T-21, T-26, T-28, T-34 (test tasks), T-71 (acceptance walkthrough), T-72 (Sprint 3 submission), T-74 (integration test report) |
| Related stories | US-20 (this report); the results cover the Must stories US-01 … US-06, US-08 … US-15 and US-17 … US-20 |

---

## 1 Summary

| Question | Answer |
|---|---|
| Do all automated tests pass? | **Yes in the recorded runs.** The local database-backed run has 1 405 passing executed tests and 0 failures. The CI run for PR #153 has 886 passing executed tests, 438 database-dependent tests skipped, 1 declared `todo`, and 0 failures. |
| Is the coverage requirement met (D-07, NFR-29: line coverage ≥ 50 % over `api` + `web`)? | **Yes by measurement.** The recorded local unit run has **96.38 %** combined line coverage. The current CI run reports `api` 93.70 % and `web` 98.11 %. Enforcement is only partial: the API has an 80 % line gate, while the web workspace does not yet define a threshold. |
| Does every Must story have passing tests? | **Yes** for the 17 Must stories that have automated test cases at this stage. US-19 (CI pipeline) has no test file by design; its evidence is the gate itself and the CI run (section 6). |
| What is the weakest area? | The route files of the API (`api/src/routes/`, 69 % to 81 % lines). The lines that are not run are the ones that connect the routes to the real database in the running system (section 7). |
| What is still open? | A web coverage threshold, database-backed integration tests in CI, four end-to-end and smoke test cases that belong to the Final sprint, and ten test cases that are inspections (section 5.4). |

All numbers in this report come from two real runs of `npm run test:coverage` on the working copy at commit `f277a26` (section 2). Nothing is estimated.

---

## 2 How the numbers were produced

| Item | Value |
|---|---|
| Command | `npm run test:coverage` at the repository root (runs `vitest run --coverage` in `api` and in `web`) |
| Date | 2026-12-14 |
| Code state | Official branch `develop`, commit `b0166db`; the source measurement was recorded on the equivalent working-repository state `f277a26` |
| Runtime | Node.js 24.16.0 on Windows 11 Pro; Vitest 4.1.12 with `@vitest/coverage-v8` |
| Test database | `db-test` of `docker-compose.yml` (PostgreSQL 16, port 5433, in-memory storage), started with `docker compose --profile test up -d db-test` |
| Output | `coverage/api` and `coverage/web`: `lcov.info`, the HTML report `lcov-report/` and `coverage-summary.json`. The folder is not committed; CI uploads it as the artefact `coverage`. |

The command was run twice, because the integration tests skip themselves when `TEST_DATABASE_URL` is not set:

| Run | `TEST_DATABASE_URL` | What runs | Used in this report for |
|---|---|---|---|
| **A – unit run** | not set | Unit and component tests. The tests that need the database are skipped. | The coverage number of the gate. D-07 and the test plan (section 8) define the gate on the **unit tests**; the integration tests are not part of the 50 % number. |
| **B – full local run** | set to the `db-test` database | Unit, component and integration tests. | Pass/fail totals and the status of every test case (section 5). The current CI job does not set `TEST_DATABASE_URL`, so it does not reproduce this run. |

Both runs ended with exit code 0.

What is counted follows D-07: only product code under `api/src` and `web/src`. Not counted are the test files, type declaration files, configuration files, the generated contract types (`packages/contract`), and the two start-up files `api/src/server.ts` and `web/src/main.tsx`. No security, scoring or validation module is excluded.

---

## 3 Test totals

### 3.1 Full run (run B)

| Workspace | Test files | Tests | Passed | Failed | Skipped | Todo | Duration |
|---|---|---|---|---|---|---|---|
| `api` | 43 | 1 090 | 1 089 | 0 | 0 | 1 | 72.7 s |
| `web` | 17 | 316 | 316 | 0 | 0 | 0 | 7.8 s |
| **Total** | **60** | **1 406** | **1 405** | **0** | **0** | **1** | |

The one `todo` is `TC-19 registration limit (AC-04.5, Should part, FR-16)` in `api/test/integration/rateLimit.test.ts`. The registration limit is the Should part of US-04 and is not built, so the test is a named placeholder and not a failure.

### 3.2 By test level (run B)

| Level | Location | Test files | Tests | Passed |
|---|---|---|---|---|
| Unit (API) | `api/src/**/*.test.ts`, `api/prisma/seed/*.test.ts` | 32 | 614 | 614 |
| Integration/API (real PostgreSQL) | `api/test/integration/*.test.ts` | 11 | 476 | 475 (+ 1 todo) |
| Unit and UI/component (web) | `web/src/**/*.test.{ts,tsx}`, `web/test/xss.test.tsx` | 17 | 316 | 316 |
| **Total** | | **60** | **1 406** | **1 405** |

### 3.3 Unit run (run A)

| Workspace | Test files | Passed | Failed | Skipped (need the database) | Todo | Duration |
|---|---|---|---|---|---|---|
| `api` | 34 run, 9 skipped | 638 | 0 | 451 | 1 | 13.6 s |
| `web` | 17 | 316 | 0 | 0 | 0 | 8.0 s |
| **Total** | | **954** | **0** | **451** | **1** | |

Of the 476 tests in `api/test/integration/`, 24 need no database (the 22 tests of `validation.test.ts` and 2 of `seed.test.ts`) and therefore also run in run A: 614 + 24 = 638.

### 3.4 Results per test file (run B)

| Test file | Tests | Result |
|---|---|---|
| `api/prisma/seed/scenarios.schema.test.ts` | 20 | pass |
| `api/src/app.test.ts` | 3 | pass |
| `api/src/bootstrap/admin.test.ts` | 20 | pass |
| `api/src/config.test.ts` | 4 | pass |
| `api/src/domain/indicators.test.ts` | 10 | pass |
| `api/src/errors/error-handler.test.ts` | 25 | pass |
| `api/src/errors/http-error.test.ts` | 12 | pass |
| `api/src/mappers/scenarioMapper.test.ts` | 21 | pass |
| `api/src/mappers/sessionMapper.test.ts` | 5 | pass |
| `api/src/middleware/loginRateLimit.test.ts` | 29 | pass |
| `api/src/middleware/requireAuth.test.ts` | 12 | pass |
| `api/src/middleware/requireRole.test.ts` | 6 | pass |
| `api/src/repositories/auditEventRepository.test.ts` | 6 | pass |
| `api/src/repositories/scenarioRepository.test.ts` | 12 | pass |
| `api/src/repositories/sessionRepository.test.ts` | 11 | pass |
| `api/src/repositories/userRepository.test.ts` | 8 | pass |
| `api/src/routes/admin.test.ts` | 26 | pass |
| `api/src/routes/admin/scenarios.test.ts` | 33 | pass |
| `api/src/routes/me.results.test.ts` | 14 | pass |
| `api/src/routes/me.test.ts` | 10 | pass |
| `api/src/routes/sessions.test.ts` | 64 | pass |
| `api/src/services/answerEvaluator.test.ts` | 14 | pass |
| `api/src/services/auditService.test.ts` | 29 | pass |
| `api/src/services/authService.test.ts` | 14 | pass |
| `api/src/services/ownership.test.ts` | 11 | pass |
| `api/src/services/resultsService.test.ts` | 15 | pass |
| `api/src/services/scenarioSelector.test.ts` | 25 | pass |
| `api/src/services/scenarioService.test.ts` | 47 | pass |
| `api/src/services/scoringService.test.ts` | 54 | pass |
| `api/src/services/tokenService.test.ts` | 18 | pass |
| `api/src/services/trainingService.test.ts` | 34 | pass |
| `api/src/utils/async-handler.test.ts` | 2 | pass |
| `api/test/integration/adminScenarios.test.ts` | 119 | pass |
| `api/test/integration/answers.test.ts` | 31 | pass |
| `api/test/integration/auth.test.ts` | 33 | pass |
| `api/test/integration/authorization.test.ts` | 74 | pass |
| `api/test/integration/complete.test.ts` | 24 | pass |
| `api/test/integration/rateLimit.test.ts` | 28 | 27 pass, 1 todo |
| `api/test/integration/register.test.ts` | 24 | pass |
| `api/test/integration/safety.test.ts` | 81 | pass |
| `api/test/integration/seed.test.ts` | 8 | pass |
| `api/test/integration/sessionStart.test.ts` | 32 | pass |
| `api/test/integration/validation.test.ts` | 22 | pass |
| `web/src/App.test.tsx` | 16 | pass |
| `web/src/api/client.test.ts` | 16 | pass |
| `web/src/auth/guards.test.tsx` | 9 | pass |
| `web/src/components/components.test.tsx` | 17 | pass |
| `web/src/features/admin/DeleteScenarioDialog.test.tsx` | 10 | pass |
| `web/src/features/admin/ScenarioFormPage.test.tsx` | 35 | pass |
| `web/src/features/admin/ScenarioListPage.test.tsx` | 21 | pass |
| `web/src/features/auth/LoginPage.test.tsx` | 16 | pass |
| `web/src/features/auth/RegisterPage.test.tsx` | 17 | pass |
| `web/src/features/history/HistoryPage.test.tsx` | 12 | pass |
| `web/src/features/training/FeedbackPanel.test.tsx` | 9 | pass |
| `web/src/features/training/HomePage.test.tsx` | 8 | pass |
| `web/src/features/training/SummaryPage.test.tsx` | 12 | pass |
| `web/src/features/training/TrainingPage.test.tsx` | 22 | pass |
| `web/src/features/training/VerdictControls.test.tsx` | 8 | pass |
| `web/src/features/training/indicators.test.ts` | 2 | pass |
| `web/test/xss.test.tsx` | 86 | pass |

---

## 4 Coverage

### 4.1 The gate: unit tests only (run A)

This is the number of D-07 and NFR-29.

| Workspace | Lines | Statements | Branches | Functions | Line gate (≥ 50 %) |
|---|---|---|---|---|---|
| `api` | **93.43 %** (569/609) | 92.27 % (597/647) | 90.55 % (345/381) | 88.04 % (184/209) | pass |
| `web` | **98.29 %** (920/936) | 96.93 % (1 011/1 043) | 91.87 % (689/750) | 98.60 % (282/286) | pass |
| **`api` + `web`** | **96.38 %** (1 489/1 545) | 95.15 % (1 608/1 690) | 91.42 % (1 034/1 131) | 94.14 % (466/495) | **pass** |

The combined value is covered lines ÷ executable lines over both workspaces, the same calculation as in the coverage table of the CI job. Only the line value has a gate; statements, branches and functions are reported for information (D-07).

### 4.2 As the CI job counts it: unit and integration tests (run B)

The CI job `test` sets `TEST_DATABASE_URL`, so its coverage table also contains the lines that only the integration tests reach.

| Workspace | Lines | Statements | Branches | Functions |
|---|---|---|---|---|
| `api` | 93.92 % (572/609) | 92.74 % (600/647) | 90.81 % (346/381) | 89.47 % (187/209) |
| `web` | 98.29 % (920/936) | 96.93 % (1 011/1 043) | 91.87 % (689/750) | 98.60 % (282/286) |
| **`api` + `web`** | 96.57 % (1 492/1 545) | 95.33 % (1 611/1 690) | 91.51 % (1 035/1 131) | 94.75 % (469/495) |

The integration tests add only 3 lines (0.19 percentage points). The unit tests alone carry the coverage, so the gate does not depend on the database being present.

### 4.3 Coverage per folder (run A, unit tests only)

| Folder | Files | Lines | Branches | Functions |
|---|---|---|---|---|
| `api/src/` (app, config, logger) | 3 | 100.00 % (22/22) | 92.86 % (13/14) | 100.00 % (3/3) |
| `api/src/bootstrap/` | 1 | 89.13 % (41/46) | 96.88 % (31/32) | 62.50 % (5/8) |
| `api/src/controllers/` | 3 | 100.00 % (22/22) | 50.00 % (5/10) | 100.00 % (9/9) |
| `api/src/domain/` | 1 | 100.00 % (7/7) | 100.00 % (2/2) | 100.00 % (4/4) |
| `api/src/errors/` | 4 | 97.73 % (43/44) | 96.36 % (53/55) | 94.12 % (16/17) |
| `api/src/mappers/` | 2 | 100.00 % (15/15) | 100.00 % (13/13) | 100.00 % (5/5) |
| `api/src/middleware/` | 4 | 96.97 % (96/99) | 90.54 % (67/74) | 100.00 % (26/26) |
| `api/src/repositories/` | 4 | 97.67 % (42/43) | 100.00 % (10/10) | 96.55 % (28/29) |
| `api/src/routes/` | 6 | **75.81 %** (47/62) | 66.67 % (10/15) | 54.55 % (12/22) |
| `api/src/routes/admin/` | 1 | **69.44 %** (25/36) | 41.67 % (5/12) | 46.67 % (7/15) |
| `api/src/services/` | 10 | 98.10 % (207/211) | 94.44 % (136/144) | 97.10 % (67/69) |
| `api/src/utils/` | 1 | 100.00 % (2/2) | – | 100.00 % (2/2) |
| `web/src/` (App, routes) | 2 | 100.00 % (4/4) | – | 100.00 % (3/3) |
| `web/src/api/` | 3 | 98.04 % (50/51) | 94.92 % (56/59) | 100.00 % (14/14) |
| `web/src/auth/` | 2 | 98.00 % (49/50) | 80.00 % (8/10) | 100.00 % (15/15) |
| `web/src/components/` | 10 | 96.94 % (95/98) | 89.69 % (87/97) | 100.00 % (38/38) |
| `web/src/features/admin/` | 5 | 98.63 % (288/292) | 94.33 % (183/194) | 99.03 % (102/103) |
| `web/src/features/auth/` | 3 | 98.81 % (166/168) | 92.25 % (119/129) | 100.00 % (31/31) |
| `web/src/features/history/` | 3 | 100.00 % (45/45) | 97.78 % (44/45) | 100.00 % (14/14) |
| `web/src/features/training/` | 10 | 97.67 % (210/215) | 88.68 % (188/212) | 95.00 % (57/60) |
| `web/src/layout/` | 3 | 100.00 % (10/10) | 100.00 % (4/4) | 100.00 % (6/6) |
| `web/src/pages/` | 5 | 100.00 % (3/3) | – | 100.00 % (2/2) |

"–" means the folder has no branch to count. In run B three folders rise to 100 % lines or close to it: `api/src/errors/` (44/44), `api/src/repositories/` (43/43) and `api/src/services/` (208/211). All other folders have the same values in both runs.

86 product files are measured (40 in `api`, 46 in `web`). In run B, 64 of them have 100 % line coverage (32 and 32).

---

## 5 Test cases TC-01 … TC-80

The test-case catalogue is section 11 of the test plan (`docs/qa/Test-Plan.md`). The plan was written before the code and names **planned** files. This table gives the **real** file of each test case and its result in run B.

How to read the *Status* column:

| Status | Meaning |
|---|---|
| **Pass (n)** | *n* tests carry this identifier (`TC-xx`, or the `AC-xx.y` of the test case) in their name, and all *n* pass. |
| **Pass** | The tests of the file cover the test case and all pass, but their names do not carry the identifier. The tests were matched by reading the file. |
| **Not built** | The test case belongs to a Should or Could part that is not built. |
| **Final** | End-to-end or smoke test, planned for the Final sprint by the test plan. Shown by demonstration at the Sprint 3 review. |
| **Review** | Inspection or demonstration by a person, not a test file (test plan: *Auto* = No or Partly). |

### 5.1 E1 Accounts and security

| TC | Story | Criterion | Test file (real) | Status |
|---|---|---|---|---|
| TC-01 | US-01 | AC-01.1 | `api/test/integration/` `register.test.ts` | Pass (4) |
| TC-02 | US-01 | AC-01.2 | `api/test/integration/` `register.test.ts` | Pass (6) |
| TC-03 | US-01 | AC-01.3 | `api/test/integration/` `register.test.ts` | Pass (10) |
| TC-04 | US-01 | AC-01.4 | `api/test/integration/` `register.test.ts` | Pass (2) |
| TC-05 | US-01 | AC-01.5 | `api/test/integration/` `register.test.ts` | Pass (2) |
| TC-06 | US-02 | AC-02.1 | `api/test/integration/` `auth.test.ts` | Pass (5) |
| TC-07 | US-02 | AC-02.2 | `api/test/integration/` `auth.test.ts` | Pass (6) |
| TC-08 | US-02 | AC-02.3 | `api/test/integration/` `auth.test.ts` | Pass (17) |
| TC-09 | US-02 | AC-02.4 | `api/test/integration/` `auth.test.ts` | Pass (5) |
| TC-10 | US-02 | AC-02.5 | `web/src/features/auth/` `LoginPage.test.tsx` (group "log out (D-01)"), `web/src/auth/` `guards.test.tsx`, `web/src/` `App.test.tsx` | Pass |
| TC-11 | US-03 | AC-03.1 | `api/test/integration/` `authorization.test.ts` | Pass (22) |
| TC-12 | US-03 | AC-03.2 | `api/test/integration/` `authorization.test.ts` | Pass (31) |
| TC-13 | US-03 | AC-03.3 | `api/test/integration/` `authorization.test.ts` | Pass (12) |
| TC-14 | US-03 | AC-03.4 | `api/test/integration/` `authorization.test.ts` | Pass (9) |
| TC-15 | US-04 | AC-04.1 | `api/test/integration/` `rateLimit.test.ts` | Pass (11) |
| TC-16 | US-04 | AC-04.2 | `api/test/integration/` `rateLimit.test.ts` | Pass (5) |
| TC-17 | US-04 | AC-04.3 | `api/test/integration/` `rateLimit.test.ts` | Pass (6) |
| TC-18 | US-04 | AC-04.4 | `api/test/integration/` `rateLimit.test.ts` | Pass (5) |
| TC-19 | US-04 | AC-04.5 (Should part) | `api/test/integration/` `rateLimit.test.ts` (1 `todo`) | Not built |
| TC-20 | US-05 | AC-05.1 | `api/test/integration/` `safety.test.ts`; also `api/test/integration/` `validation.test.ts` (22 tests without the identifier) | Pass (44) |
| TC-21 | US-05 | AC-05.2 | `api/test/integration/` `safety.test.ts` | Pass (23) |
| TC-22 | US-05 | AC-05.3 | `web/test/` `xss.test.tsx` (86), `api/test/integration/` `safety.test.ts` (14) | Pass (100) |

### 5.2 E2 Scenario library and E3 Training session

| TC | Story | Criterion | Test file (real) | Status |
|---|---|---|---|---|
| TC-23 | US-06 | AC-06.1 | `api/prisma/seed/` `scenarios.schema.test.ts` (group "seed library mix (D-09)") | Pass |
| TC-24 | US-06 | AC-06.2 | `api/prisma/seed/` `scenarios.schema.test.ts` (groups "seed scenarios and the contract", "seed scenario answer keys") | Pass |
| TC-25 | US-06 | AC-06.3 | `api/prisma/seed/` `scenarios.schema.test.ts`; review part done in T-17 | Pass (6) |
| TC-26 | US-06 | AC-06.4 | `api/test/integration/` `seed.test.ts` (30 scenarios, second run still 30); the clean-start part is a smoke test of T-43 | Pass |
| TC-27 | US-08 | AC-08.1 | `api/test/integration/` `sessionStart.test.ts` | Pass (5) |
| TC-28 | US-08 | AC-08.2 | `api/test/integration/` `sessionStart.test.ts` | Pass (11) |
| TC-29 | US-08 | AC-08.3 | `api/src/services/` `scenarioSelector.test.ts` (seeded random source, 25 tests), `api/test/integration/` `sessionStart.test.ts` (1) | Pass (1) |
| TC-30 | US-08 | AC-08.4 | `api/test/integration/` `sessionStart.test.ts` | Pass (10) |
| TC-31 | US-08 | AC-08.5 | `api/test/integration/` `sessionStart.test.ts` | Pass (5) |
| TC-32 | US-09 | AC-09.1 | `web/src/features/training/` `TrainingPage.test.tsx` | Pass (3) |
| TC-33 | US-09 | AC-09.2 | `web/src/features/training/` `TrainingPage.test.tsx` | Pass (3) |
| TC-34 | US-09 | AC-09.3 | `e2e/tests/` `layout.spec.ts` (planned, T-47) | Final |
| TC-35 | US-09 | AC-09.4 | `e2e/tests/` `learner-journey.spec.ts` (planned, T-47) | Final |
| TC-36 | US-10 | AC-10.1 | `api/test/integration/` `answers.test.ts` | Pass (15) |
| TC-37 | US-10 | AC-10.2 | `api/test/integration/` `answers.test.ts` | Pass (4) |
| TC-38 | US-10 | AC-10.3 | `api/test/integration/` `answers.test.ts` | Pass (4) |
| TC-39 | US-10 | AC-10.4 | `api/test/integration/` `answers.test.ts` | Pass (5) |
| TC-40 | US-10 | AC-10.5 | `api/test/integration/` `answers.test.ts` | Pass (3) |
| TC-41 | US-10 | AC-10.6 | `web/src/features/training/` `VerdictControls.test.tsx` (8), `FeedbackPanel.test.tsx` (9), `TrainingPage.test.tsx` (9) | Pass (26) |
| TC-42 | US-11 | AC-11.1 | `api/test/integration/` `complete.test.ts` | Pass (5) |
| TC-43 | US-11 | AC-11.2 | `api/src/services/` `scoringService.test.ts` (49), `api/test/integration/` `complete.test.ts` (7) | Pass (56) |
| TC-44 | US-11 | AC-11.3 | `api/test/integration/` `complete.test.ts` (4), `api/src/services/` `scoringService.test.ts` (5) | Pass (9) |
| TC-45 | US-11 | AC-11.4 | `api/test/integration/` `complete.test.ts` | Pass (2) |
| TC-46 | US-11 | AC-11.5 | `api/test/integration/` `complete.test.ts` | Pass (6) |
| TC-47 | US-12 | AC-12.1 | `web/src/features/training/` `SummaryPage.test.tsx` | Pass (1) |
| TC-48 | US-12 | AC-12.2 | `web/src/features/training/` `SummaryPage.test.tsx` | Pass (1) |

### 5.3 E4 Progress and E5 Admin dashboard

| TC | Story | Criterion | Test file (real) | Status |
|---|---|---|---|---|
| TC-49 | US-13 | AC-13.1 | `api/src/routes/` `me.results.test.ts`, `api/src/services/` `resultsService.test.ts`; screen: `web/src/features/history/` `HistoryPage.test.tsx` | Pass (see note 1) |
| TC-50 | US-13 | AC-13.2 | `api/test/integration/` `authorization.test.ts` | Pass (9) |
| TC-51 | US-13 | AC-13.3 | `api/src/services/` `resultsService.test.ts` (group "calculateTrend (D-05)") | Pass |
| TC-52 | US-13 | AC-13.4 | `web/src/features/history/` `HistoryPage.test.tsx` | Pass |
| TC-53 | US-13 | AC-13.5 (Could part) | – (the chart, FR-51, is not built) | Not built |
| TC-54 | US-14 | AC-14.1 | `api/test/integration/` `adminScenarios.test.ts` | Pass (5) |
| TC-55 | US-14 | AC-14.2 | `api/test/integration/` `adminScenarios.test.ts` | Pass (12) |
| TC-56 | US-14 | AC-14.3 | `api/test/integration/` `adminScenarios.test.ts` | Pass (6) |
| TC-57 | US-14 | AC-14.4 | `api/test/integration/` `adminScenarios.test.ts` | Pass (8) |
| TC-58 | US-14 | AC-14.5 | `api/test/integration/` `adminScenarios.test.ts` | Pass (57) |
| TC-59 | US-14 | AC-14.6 | `api/test/integration/` `adminScenarios.test.ts` | Pass (17) |
| TC-60 | US-14 | AC-14.7 | `api/test/integration/` `adminScenarios.test.ts` | Pass (14) |
| TC-61 | US-15 | AC-15.1 | `web/src/features/admin/` `ScenarioListPage.test.tsx` | Pass |
| TC-62 | US-15 | AC-15.2 | `web/src/features/admin/` `ScenarioFormPage.test.tsx` | Pass |
| TC-63 | US-15 | AC-15.3 | `web/src/features/admin/` `DeleteScenarioDialog.test.tsx` | Pass |
| TC-64 | US-15 | AC-15.4 | `web/src/features/admin/` `ScenarioListPage.test.tsx`, `web/src/auth/` `guards.test.tsx`, `web/src/` `App.test.tsx` | Pass |
| TC-65 | US-17 | AC-17.1 | `api/src/bootstrap/` `admin.test.ts` | Pass (4) (see note 2) |
| TC-66 | US-17 | AC-17.2 | `api/src/bootstrap/` `admin.test.ts` | Pass (2) (see note 2) |
| TC-67 | US-17 | AC-17.3 | `api/src/bootstrap/` `admin.test.ts` | Pass (3) (see note 2) |
| TC-68 | US-17 | AC-17.4 | Walkthrough sheet (T-71), security review (T-76) | Review |
| TC-69 | US-17 | AC-17.5 | Walkthrough sheet (T-71) | Review |

**Note 1 (TC-49).** The test plan planned an integration file `results.test.ts`. It does not exist. Order, paging and trend of the history are tested at unit level with the repository replaced by a stand-in; on the real database the history is read only by the ownership tests (TC-14, TC-50). An integration test for order and paging on the real database is missing and belongs to T-74.

**Note 2 (TC-65 … TC-67).** The test plan planned an integration file `bootstrap-admin.test.ts`. It does not exist. The bootstrap rules are tested at unit level with an in-memory store; the login of the bootstrap admin is checked by verifying the stored Argon2id hash, not by a login request on the real database. The database part is shown by demonstration at the sprint review (TC-71) and belongs to T-74.

### 5.4 E6 Platform and quality

| TC | Story | Criterion | Evidence | Status |
|---|---|---|---|---|
| TC-70 | US-18 | AC-18.1 | `deploy/smoke/` `clean-start.sh` (planned, T-43) | Final |
| TC-71 | US-18 | AC-18.2 | `e2e/tests/` (planned, T-47); demonstration at the Sprint 3 review | Final |
| TC-72 | US-18 | AC-18.3 | `api/src/` `app.test.ts` | Pass |
| TC-73 | US-18 | AC-18.4 | GitHub secret scanning; inspection in T-76 | Review |
| TC-74 | US-19 | AC-19.1 | CI run of a pull request (section 9) | Review – link open |
| TC-75 | US-19 | AC-19.2 | Branch-protection settings of the official repository (T-71) | Review |
| TC-76 | US-19 | AC-19.3 | Automatic part checked in this report: the thresholds are in `api/vitest.config.ts` and `web/vitest.config.ts`, and `npm run test:coverage` ended with exit code 0 at 93.43 % and 98.29 %. The CI run is section 9. | Review – automatic part passes |
| TC-77 | US-20 | AC-20.1 | `docs/qa/Test-Plan.md`, sections 3, 4, 5, 14, 15 | Review |
| TC-78 | US-20 | AC-20.2 | Automatic part: TC-43 (scoring), TC-03 and TC-20 (validation), TC-06 … TC-09 (authentication), TC-27, TC-36, TC-42 (session flow) all pass in run B. The CI run is section 9. | Review – automatic part passes |
| TC-79 | US-20 | AC-20.3 | Section 6 of this report; TC-11, TC-15, TC-30 pass in run B. The CI run is section 9. | Review – automatic part passes |
| TC-80 | US-20 | AC-20.4 | This report and the lcov files in `coverage/`; the submission document (T-72) adds the CI artefact | Review |

### 5.5 Totals of the catalogue

| Status | Test cases | Count |
|---|---|---|
| Pass (automated, run B) | TC-01 … TC-18, TC-20 … TC-33, TC-36 … TC-52, TC-54 … TC-67, TC-72 | 64 |
| Not built (Should or Could part) | TC-19, TC-53 | 2 |
| Final (end-to-end, smoke) | TC-34, TC-35, TC-70, TC-71 | 4 |
| Review (inspection, demonstration) | TC-68, TC-69, TC-73 … TC-80 | 10 |
| **Total** | | **80** |
| Failed | – | 0 |

### 5.6 Must stories

| Story | Test cases with passing tests | Other test cases | Passing tests? |
|---|---|---|---|
| US-01 | TC-01 … TC-05 | – | Yes |
| US-02 | TC-06 … TC-10 | – | Yes |
| US-03 | TC-11 … TC-14 | – | Yes |
| US-04 | TC-15 … TC-18 | TC-19 not built (Should part) | Yes |
| US-05 | TC-20 … TC-22 | – | Yes |
| US-06 | TC-23 … TC-26 | – | Yes |
| US-08 | TC-27 … TC-31 | – | Yes |
| US-09 | TC-32, TC-33 | TC-34, TC-35 Final | Yes |
| US-10 | TC-36 … TC-41 | – | Yes |
| US-11 | TC-42 … TC-46 | – | Yes |
| US-12 | TC-47, TC-48 | – | Yes |
| US-13 | TC-49 … TC-52 | TC-53 not built (Could part) | Yes |
| US-14 | TC-54 … TC-60 | – | Yes |
| US-15 | TC-61 … TC-64 | – | Yes |
| US-17 | TC-65 … TC-67 | TC-68, TC-69 Review | Yes |
| US-18 | TC-72 | TC-70, TC-71 Final; TC-73 Review | Yes |
| US-19 | – | TC-74 … TC-76 Review | No test file by design. The story is the pipeline itself; the gate ran and passed locally (TC-76), the CI run is linked in section 9. |
| US-20 | Automatic parts of TC-78, TC-79 | TC-77, TC-80 Review | Yes |

---

## 6 The three security cases (D-16, AC-20.3)

The test plan (section 9.2) asks this report to repeat the trace with the result of the run.

| Security case | Requirement | Planned file (test plan) | Real file | Test cases | Result in run B | CI |
|---|---|---|---|---|---|---|
| A wrong role gets 403 | FR-78, NFR-20, AC-03.1 | `rbac-idor.test.ts` | `api/test/integration/` `authorization.test.ts` | TC-11, TC-12 | 53 of 53 pass | section 9 |
| The login rate limit gives 429 | FR-78, NFR-22, AC-04.1 | `rate-limit.test.ts` | `api/test/integration/` `rateLimit.test.ts` | TC-15 … TC-18 | 27 of 27 pass | section 9 |
| Starting a session does not leak the answer key | FR-78, NFR-27, AC-08.4 | `session-start.test.ts` | `api/test/integration/` `sessionStart.test.ts` | TC-30 | 10 of 10 pass | section 9 |

The three cases need the database, so they run in run B and in CI, not in run A. The rate limit and the role check are also tested without a database in `api/src/middleware/loginRateLimit.test.ts` (29 tests) and `api/src/middleware/requireRole.test.ts` (6 tests).

---

## 7 Uncovered areas and risk

### 7.1 Files below 100 % line coverage (run B)

| File | Lines | Lines not run | What these lines do | Risk |
|---|---|---|---|---|
| `api/src/routes/sessions.ts` | 61.11 % (11/18) | 53–60, 65–68 | Build the training service on the real database (`new PrismaClient()`) on the first request of the running API | Medium – see 7.2 |
| `api/src/routes/auth.ts` | 66.67 % (10/15) | 49–50, 55–57 | Build the authentication service on the real database | Medium – see 7.2 |
| `api/src/routes/admin/scenarios.ts` | 69.44 % (25/36) | 111–127, 132–137 | Build the scenario service on the real database, including the transaction that writes the scenario change and its audit event together (D-06) | Medium – see 7.2 |
| `api/src/routes/me.ts` | 81.25 % (13/16) | 23–26, 31 | Build the results service on the real database | Medium – see 7.2 |
| `api/src/bootstrap/admin.ts` | 89.13 % (41/46) | 87–95, 187 | Open the database connection for the first-admin bootstrap | Medium – see 7.2 |
| `api/src/services/tokenService.ts` | 89.66 % (26/29) | 115–117, 125 | Build the default token service from `JWT_SECRET` on first use; the `issue` wrapper of that default service | Low – same kind of wiring as 7.2; the token rules themselves (sign, verify, expiry, tampering) are covered by 18 unit tests and TC-08 |
| `api/src/middleware/validation.ts` | 90.32 % (28/31) | 60, 113, 116 | Fallback field name `request`; the answers 406 and 413 | Low – the contract has no operation that produces 406, and 413 needs a body above the size limit; both go through the same problem-details handler that TC-21 covers |
| `web/src/features/training/trainingSession.ts` | 80.00 % (4/5) | 53 | A query function that is never called by design (the value is only written, never fetched) | Low |
| `web/src/components/Toast.tsx`, `Modal.tsx` | 93.33 %, 93.55 % | 67; 73–74 | The guard "used outside its provider"; the focus trap of a dialog that has no focusable element | Low |
| `web/src/features/training/HomePage.tsx`, `TrainingPage.tsx`, `SummaryPage.tsx` | 95.24 %, 96.61 %, 97.62 % | 29; 37, 161; 37 | The message and notice for a network failure; the branch for a 403 answer | Low |
| `web/src/features/admin/ScenarioFormPage.tsx` | 96.55 % (112/116) | 156, 207–208, 224 | Clearing the link errors after a link row is removed; the messages for an unexpected error and for a network failure on save | Low |
| `web/src/api/client.ts`, `auth/AuthContext.tsx`, `features/auth/RegisterPage.tsx` | 96.67 %, 97.50 %, 98.00 % | 111; 113; 151–152 | Guards for programming mistakes (missing path parameter, hook used outside its provider); the message for an unexpected error | Low |

### 7.2 The weakest area: the wiring of the running system

Every route file has two parts:

1. a factory (for example `createAdminScenariosRouter(service)`) that takes the service as a parameter – this part is tested, by the unit tests with a stand-in and by the integration tests with a service on the test database;
2. a **default service** that is built on the first request with `new PrismaClient()` from `DATABASE_URL` – this part is used only by the running API, and no unit or integration test calls it.

The lines of part 2 are the uncovered lines of the five files at the top of 7.1. They hold no business rule, but a mistake in them (a repository wired to the wrong client, the audit event written outside the transaction) would not be seen by any automated test today. It would be seen only when the Docker Compose stack is used.

| Measure | When |
|---|---|
| The Sprint 3 demonstration and the acceptance walkthrough (T-71) run every Must flow on the Docker Compose stack, which uses exactly this wiring. | Sprint 3 |
| The end-to-end tests (T-47) run the learner and the admin journey against the Compose stack on every release candidate. | Final |
| The integration report (T-74) decides whether one integration test starts the API with its default services on the test database. | Final |

### 7.3 Other gaps

| Gap | Effect | Answer |
|---|---|---|
| Branch coverage of `api/src/controllers/` is 50 % (5/10) although its line coverage is 100 %. | The branches not run are defensive checks such as `if (!req.user)`, which cannot be reached while `requireAuth` is mounted before the controller. | Reported for information (no gate, D-07). No action planned. |
| History order and paging are not tested on the real database (note 1). | A wrong `ORDER BY` in the repository query could pass the unit tests. The repository tests check the query arguments, not the result of PostgreSQL. | Integration test in T-74. |
| The first-admin bootstrap is not tested on the real database (note 2). | Same kind of risk as 7.2. | Demonstration (TC-71); integration test in T-74. |
| Layout, three browsers, keyboard and accessibility are not automated in Sprint 3. | NFR-09 … NFR-14, NFR-35, NFR-36 have no automated evidence yet. | Planned for the Final sprint by the test plan (T-47); demonstrated by hand at the Sprint 3 review. |
| The web tests fake the API. | A screen could agree with its fake and not with the real API. | The fakes use the types generated from `api/openapi.yaml`; the real combination is tested end to end in T-47. |
| Planned file names in the test plan (sections 9.2, 10 and 11) differ from the real ones. | The trace from the plan to the files is broken for a reader of the plan alone. | This report gives the real names (sections 5 and 6). The plan itself is not changed by this task; its correction is a follow-up for the plan's owner (same person) in T-74. |
| The registration limit (FR-16, Should part of US-04) and the history chart (FR-51, Could part of US-13) are not built. | TC-19 and TC-53 have no test. | Accepted: both are outside the Must scope. |

### 7.4 Items that the test plan lists for this report but that were not measured

| Item | Test plan | State |
|---|---|---|
| NFR-03 response time under load (k6), first run for information | Section 10.6: "otherwise the Sprint 3 value is reported as *not measured*" | **Not measured.** The k6 script `e2e/perf/session-flow.k6.js` belongs to T-74 and does not exist yet. |
| SonarQube first scan, for information (NFR-30 … NFR-33) | Section 15 | **Not measured.** The scan set-up (`sonar-project.properties`) belongs to T-50 in the Final sprint. The lcov files that SonarQube will read exist (`coverage/api/lcov.info`, `coverage/web/lcov.info`). |

Both items are *reported*, not *required*, at Sprint 3 (NFR document, section 4.1), so they do not block the MVP.

---

## 8 Check against the Sprint 3 exit criteria

| Exit criterion (test plan 7.2, task T-70) | Result |
|---|---|
| Overall line coverage ≥ 50 %, reported from a real run | **Met** – 96.38 % (unit tests), 96.57 % (as CI counts it) |
| The gate is active | **Partly met** – the API enforces `thresholds: { lines: 80 }`; the web workspace is measured but currently has no threshold. A web threshold is required for complete enforcement of D-07. |
| Every Must story has passing tests | **Met** – section 5.6 (US-19 by its nature through the pipeline itself) |
| The three security cases pass and are linked to their files | **Met** locally – section 6; the CI link is open |
| All automated test cases planned for Sprint 3 pass | **Met** locally – 64 of 64; 0 failed |
| The same result in CI | **Partly met** – the unit/component run passes in CI, but 438 database-dependent tests are skipped because the workflow does not provide `TEST_DATABASE_URL` (section 9). |

---

## 9 CI run

The workflow `.github/workflows/ci.yml` runs `npm run test:coverage` in its `test` job. The run for PR #153 completed successfully, but the workflow does not currently provide PostgreSQL or `TEST_DATABASE_URL`; therefore the database-backed integration suites are skipped. The CI result validates the unit/component coverage, not the full local run B.

| Item | Link |
|---|---|
| CI run for T-70 (jobs `lint`, `test`, `build`, `docker`, `audit`) | https://github.com/seng321-team16/phishguard-trainer/actions/runs/49345104099 |
| Coverage output | API 93.70 % lines; web 98.11 % lines; printed in the `test` job log |
| Test outcome | API 633 pass, 438 skip, 1 todo; web 253 pass; all five jobs pass |

The difference between the local full run and CI is explicit evidence of the current pipeline gap: CI does not execute the database-backed integration suites. The submission should link this run and must not describe the skipped integration tests as executed in CI.

---

## 10 How to repeat the runs

```
npm ci
npm run db:generate --workspace @phishguard/api

# Run A – unit tests only (no database)
npm run test:coverage

# Run B – with the integration tests
docker compose --profile test up -d db-test
# set TEST_DATABASE_URL to the value in .env.example, then:
npm run test:coverage
```

The detailed HTML report is `coverage/api/lcov-report/index.html` and `coverage/web/lcov-report/index.html`.

---

## Revision history

| Version | Date | Author | Change |
|---|---|---|---|
| 1.0 | 2026-12-14 | Erol Yağız Gemalmaz | Sprint 3 report: local unit and database-backed results, status of TC-01 … TC-80, security-case trace, uncovered areas and risk, plus verified CI run #49345104099 and its database-test limitation. |
