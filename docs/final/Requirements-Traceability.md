# Requirements Traceability Matrix – As Built

| Field | Value |
|---|---|
| Project | PhishGuard Trainer – a phishing-awareness simulator |
| Version | 1.1 |
| Date | 2026-11-16 |
| Owner | Duhan Kaan Şenol (`ThatsKafiBRO`) – Requirements & UX Engineer |
| Team | SENG 321 – Team 16 |
| Related tasks | T-79 (this document and `scripts/trace-check.mjs`), T-53 (SRS), T-56 (non-functional requirements), T-58 (refined backlog), T-64 (test plan), T-71 (MVP acceptance walkthrough), T-74 (integration test report), T-47 (end-to-end test report), T-43 (clean-machine check), T-50 and T-75 (static analysis), T-76 (security review), T-78 (as-built architecture), T-80 (usability evaluation, still to come) |
| Related stories | US-01 … US-25 (every story of the backlog; the task itself is a process task) |
| Code state | Branch `develop`, state of 16 November 2026 |

---

## 1 Summary

This document follows every requirement from the specification to the code and to its proof. It answers one question for each requirement: **where is it built, how do we know it works, and is it met?**

| Question | Answer |
|---|---|
| How many requirements are traced? | **85 functional requirements** (FR-01 … FR-85 of the SRS, version 1.1) and **37 non-functional requirements** (NFR-01 … NFR-37). |
| How many Must FRs are met? | **66 of 68.** 63 have at least one automated test that passes. 3 are met by inspection or demonstration, as the SRS itself asks (FR-64, FR-68, FR-73). |
| Which Must FRs are not fully met? | **2, both partly met:** FR-72 (the four CI checks exist, but that they are *required* checks is a GitHub setting nobody could confirm yet) and FR-76 (the test plan exists, but its security-case table still names planned file names). Nothing is missing in the product code. Section 5. |
| Should and Could FRs? | Should: 11 of 12 met; FR-16 (registration rate limit) is not built – an accepted decision. Could: 1 of 5 met and 1 partly met – the difficulty filter works and is tested in the API (FR-84, FR-85), but the web application has no control for it (FR-84). 3 are not built (history chart, password reset). |
| Non-functional requirements? | **30 of 37 met.** Not met: NFR-01 (97 % instead of 100 % of Must FRs, because of FR-72 and FR-76) and NFR-03 (response time under load was never measured). Partly met: NFR-16, NFR-37. Open until a later task: NFR-07, NFR-08 (usability evaluation, T-80) and NFR-17 (defect query on the release day). Section 4. |
| Is the trace checked by a tool? | **Yes.** `node scripts/trace-check.mjs` reads the SRS, this matrix and all 82 test files. It fails when a Must FR has no test and is not recorded here as verified without a test or as not met. Result on this version: **passed**, 0 problems (section 6). |
| Do the tests pass? | **Yes.** All suites were run again for this document on 16 November 2026: 1 645 unit, component and integration tests passed, 0 failed; the end-to-end suite was run again on 18 November 2026, after the fix of defect E2E-D01: 30 tests, 30 passed, 0 expected failures (section 2.4). |

---

## 2 Method

### 2.1 Sources

| What | File |
|---|---|
| Functional requirements, priorities, verification methods, story → FR matrix | [`01-Software-Requirements-Specification.md`](../sprint-2/01-Software-Requirements-Specification.md), sections 4 and 8 |
| Non-functional requirements, targets and measures | [`02-Non-Functional-Requirements-and-Quality-Measures.md`](../sprint-2/02-Non-Functional-Requirements-and-Quality-Measures.md), sections 2 and 3 |
| Acceptance criteria `AC-xx.y` of each story | [`03-Refined-Product-Backlog.md`](../sprint-2/03-Refined-Product-Backlog.md), section 4 |
| Planned tests and the naming rule for tests | [`Test-Plan.md`](../qa/Test-Plan.md), sections 5, 10 and 11 |
| Code | `api/src/`, `api/prisma/`, `web/src/`, `docker-compose.yml`, `.github/workflows/ci.yml` |
| Tests | `api/src/**/*.test.ts` (unit), `web/src/**/*.test.tsx` (component), `api/test/integration/` (integration), `e2e/tests/` (end-to-end) |
| Reports used as evidence | The documents in `docs/final/` and `docs/sprint-3/`, linked in sections 3 and 4 |

Every code and test path in section 3 was checked against the repository by the script of section 6. A path that does not exist fails the check.

### 2.2 How a requirement is linked to its tests

The test plan (section 5.2) says that a test carries the identifier of the acceptance criterion it verifies in its name, for example `AC-11.3 completing with unanswered scenarios returns 409`. Most tests follow this rule. Some also name the requirement itself (`FR-31`), and some older tests carry no identifier at all. This matrix therefore uses three kinds of link, from the strongest to the weakest:

| Kind | How it is written in the *Tests* column | How the script checks it |
|---|---|---|
| Direct tag | "tag FR-xx" | The text `FR-xx` is in at least one test file. |
| Criterion tag | `AC-xx.y` | The row lists the criteria that belong to the requirement; the text `AC-xx.y` must be in at least one test file. |
| Test named by title | folder, file › "part of the test title" | The file must contain that title. Used where a test has no tag. |

The mapping from criterion to requirement is the one of the refined backlog: a criterion belongs to the story it is written under, and it is listed here under the requirement of that story whose *shall* it shows.

**Suggestion for later test work:** 13 of the 85 requirements have a direct `FR-xx` tag today. Adding the FR identifier to the `describe` text of the untagged tests would make the third kind of link unnecessary. This is a change in test files of other owners and is not part of this task.

### 2.3 Columns and status values

- **Code** – the main file or files that implement the requirement. Long paths are written in two parts, folder and file name, so that they can wrap; it is one path.
- **Tests** – the criteria and test files. **U** = unit test (API), **C** = component test (web), **I** = integration test on a real PostgreSQL, **E** = end-to-end test in a browser. Other evidence (a report, a configuration file) is named in the same column.
- **Status:**

| Status | Meaning |
|---|---|
| Met | Built, and at least one automated test passes. |
| Met (inspection) | Built or present, verified by reading a file. Used where the SRS gives *Inspection* as the verification method. The evidence file is named. |
| Met (demonstration) | Shown on the running system. Used where the SRS gives *Demonstration*. The report of the demonstration is named. |
| Partly met | The main part is there; a named part is missing or could not be confirmed. Listed in section 5. |
| Not met | Planned for the release but not built or not shown. Listed in section 5. |
| Not built | A Could requirement that was not started. Listed in section 5. |

### 2.4 Test runs behind the word "passes"

All runs were made for this document on 16 November 2026, on the code of that day, on Windows 11 Pro with Docker 29.9.3 and Node.js 24.16.0.

| Run | Command | Result |
|---|---|---|
| Unit and integration tests of the API | `npm test` with `TEST_DATABASE_URL` set to the disposable database `db-test` | 52 test files, **1 306 passed**, 0 failed, 1 skipped by its own condition, 1 `todo` (the registration rate limit, FR-16) |
| Component tests of the web application | same command | 18 test files, **339 passed**, 0 failed |
| Coverage (the command of the CI job `test`) | `npm run test:coverage` with the database | Lines: `api` 98.77 % (643 of 651), `web` 98.32 % (939 of 955), together **98.51 %**; gate 50 % |
| End-to-end tests | `node e2e/scripts/stack.mjs up`, then `npm run e2e -w @phishguard/e2e` | **30 tests**: 30 passed, 0 expected failures, 0 failed; Chromium, Firefox, Edge and the phone viewport. Run again on 18 November 2026 on commit `66237c9`: in the run of 16 November 28 of 29 tests passed and 1 was the expected failure for defect E2E-D01, which is fixed since; one test for NFR-23 was added by the security review (T-76) |
| Contract lint | `npm run lint:api` | 0 errors |
| Mock smoke call | `npm run mock`, then one valid call for each operation | **14 of 14** operations answered with their success status; `GET /me` without a token answered 401 |
| Lint, type check | `npx eslint .` on the tracked files, `npm run typecheck` | 0 errors |
| Dependency audit | `npm run audit:prod` | 0 high, 0 critical (2 moderate, accepted in the security review) |
| Trace check | `node scripts/trace-check.mjs` | Passed, 0 problems |

The coverage value above includes the integration tests, as the CI job does. The value of the unit tests alone, which NFR-29 names, is lower for the API (93.24 % in the Integration Test Report) and also far above the gate.

---

## 3 Functional requirements: FR → story → code → tests → status

One table per story. Priority is Must unless the requirement text starts with **Should** or **Could**. The verification method of the SRS is *Test* unless the status says otherwise.

### 3.1 F1.1 Account registration and login

#### US-01 Register an account

| FR | Requirement (short) | Code | Tests | Status |
|---|---|---|---|---|
| FR-01 | Register with username, email, password (12–128 characters) | `api/src/routes/` `auth.ts`, `api/src/services/` `authService.ts`, `web/src/features/auth/` `RegisterPage.tsx` | AC-01.1, AC-01.3<br>I: `api/test/integration/` `register.test.ts`<br>C: `web/src/features/auth/` `RegisterPage.test.tsx` › "201: sends the three fields, opens the login screen and confirms with a toast"<br>E: `e2e/tests/` `learner-journey.spec.ts` | Met |
| FR-02 | Valid registration → 201, role `learner`, profile | `api/src/services/` `authService.ts`, `api/src/repositories/` `userRepository.ts` | AC-01.1<br>I: `api/test/integration/` `register.test.ts` | Met |
| FR-03 | Username or email in use → 409, no account | `api/src/services/` `authService.ts` | AC-01.2<br>I: `api/test/integration/` `register.test.ts` | Met |
| FR-04 | Invalid field → 400 with `errors[]` (D-12) | `api/src/middleware/` `validation.ts`, `api/src/errors/` `error-handler.ts` | AC-01.3<br>I: `api/test/integration/` `register.test.ts` | Met |
| FR-05 | Password only as a salted memory-hard hash; never returned or logged | `api/src/services/` `authService.ts`, `api/src/logger.ts` | AC-01.4, AC-01.5<br>I: `api/test/integration/` `register.test.ts`<br>U: `api/src/` `logger.test.ts` | Met |

#### US-02 Log in and out

| FR | Requirement (short) | Code | Tests | Status |
|---|---|---|---|---|
| FR-06 | Login → 200 with token, type and lifetime 3600 s (D-01) | `api/src/services/` `authService.ts`, `api/src/services/` `tokenService.ts` | AC-02.1<br>I: `api/test/integration/` `auth.test.ts` | Met |
| FR-07 | Wrong credentials → 401, same answer for unknown user and wrong password | `api/src/services/` `authService.ts` | AC-02.2<br>I: `api/test/integration/` `auth.test.ts` | Met |
| FR-08 | No, invalid or expired token → 401 | `api/src/middleware/` `requireAuth.ts` | AC-02.3<br>I: `api/test/integration/` `auth.test.ts`<br>U: `api/src/middleware/` `requireAuth.test.ts` › "answers 401 for an expired token" | Met |
| FR-09 | Profile of the logged-in user | `api/src/routes/` `me.ts` | AC-02.4<br>I: `api/test/integration/` `auth.test.ts`<br>U: `api/src/routes/` `me.test.ts` › "answers 200 with the profile of the token user, without the hash" | Met |
| FR-10 | Logout discards the token in the user interface (D-01) | `web/src/auth/` `AuthContext.tsx`, `web/src/layout/` `Header.tsx` | AC-02.5<br>I: `api/test/integration/` `auth.test.ts`<br>C: `web/src/features/auth/` `LoginPage.test.tsx` › "discards the token without a request and shows an empty login form"<br>E: `e2e/tests/` `learner-journey.spec.ts` | Met |

### 3.2 F1.2 Access control and abuse protection

#### US-03 Role-based access control

| FR | Requirement (short) | Code | Tests | Status |
|---|---|---|---|---|
| FR-11 | Administration operations only for admins; learner → 403 | `api/src/middleware/` `requireRole.ts`, `api/src/routes/` `admin.ts` | AC-03.1<br>I: `api/test/integration/` `authorization.test.ts`<br>U: `api/src/routes/admin/` `scenarios.test.ts` | Met |
| FR-12 | Role checked on the server, never taken from the client | `api/src/middleware/` `requireRole.ts`, `api/src/services/` `tokenService.ts` | tag FR-12, AC-03.2<br>I: `api/test/integration/` `authorization.test.ts`<br>U: `api/src/middleware/` `requireRole.test.ts` › "takes the role only from req.user, not from a header, the query or the body"<br>E: `e2e/tests/` `access-control.spec.ts` | Met |
| FR-13 | No access to another user's session or result | `api/src/services/` `ownership.ts`, `api/src/services/` `trainingService.ts` | AC-03.3, AC-03.4<br>I: `api/test/integration/` `authorization.test.ts`<br>U: `api/src/services/` `ownership.test.ts` › "throws a 403 for another user" | Met |

#### US-04 Rate limiting on auth endpoints

| FR | Requirement (short) | Code | Tests | Status |
|---|---|---|---|---|
| FR-14 | 6th login after 5 failures in 60 s → 429 with `Retry-After` (D-02) | `api/src/middleware/` `loginRateLimit.ts` | AC-04.1, AC-04.2, AC-04.3<br>I: `api/test/integration/` `rateLimit.test.ts`<br>U: `api/src/middleware/` `loginRateLimit.test.ts`<br>E: `e2e/tests/` `login-rate-limit.spec.ts` | Met |
| FR-15 | Limit comes from the configuration (default 5) | `api/src/config.ts`, `.env.example` | AC-04.4<br>I: `api/test/integration/` `rateLimit.test.ts` | Met |
| FR-16 | **Should.** Registration requests are rate-limited too | – (not built; `api/src/routes/` `auth.ts` limits the login route only) | tag FR-16, AC-04.5: the case is only a *todo* entry in `api/test/integration/` `rateLimit.test.ts` | Not met |

#### US-05 Request validation and safe errors

| FR | Requirement (short) | Code | Tests | Status |
|---|---|---|---|---|
| FR-17 | Every request checked against the contract; wrong type, unknown field, over-length → 400 | `api/src/middleware/` `validation.ts`, `api/openapi.yaml` | AC-05.1<br>I: `api/test/integration/` `safety.test.ts`<br>I: `api/test/integration/` `validation.test.ts` › "rejects an unknown property with 400 and names it" | Met |
| FR-18 | Every error is problem details with title and status | `api/src/errors/` `error-handler.ts`, `api/src/errors/` `problem.ts` | AC-05.2<br>I: `api/test/integration/` `safety.test.ts`<br>U: `api/src/errors/` `error-handler.test.ts` | Met |
| FR-19 | No stack trace or internal detail in a response | `api/src/errors/` `error-handler.ts` | tag FR-19, AC-05.2<br>I: `api/test/integration/` `safety.test.ts`, `api/test/integration/` `securityHeaders.test.ts` | Met |
| FR-20 | Scenario text shown as plain text; markup never executed | `web/src/features/training/` `ScenarioMessage.tsx` | tag FR-20, AC-05.3<br>C: `web/test/` `xss.test.tsx`, `web/src/features/training/` `TrainingPage.test.tsx`<br>I: `api/test/integration/` `safety.test.ts` | Met |

### 3.3 F2.1 Scenario content

#### US-06 Seed scenario library

| FR | Requirement (short) | Code | Tests | Status |
|---|---|---|---|---|
| FR-21 | Seed library: exactly 30 scenarios, 18 phishing, 12 legitimate, ≥ 8 per difficulty (D-09) | `api/prisma/seed/` `scenarios.json` | U: `api/prisma/seed/` `scenarios.schema.test.ts` › "has exactly 30 scenarios"<br>U: `api/prisma/seed/` `scenarios.schema.test.ts` › "has 18 phishing and 12 legitimate scenarios"<br>U: `api/prisma/seed/` `scenarios.schema.test.ts` › "has at least 8 scenarios of each difficulty" | Met |
| FR-22 | Each scenario has all required fields and its indicators | `api/prisma/seed/` `scenarios.json`, `api/prisma/` `schema.prisma` | U: `api/prisma/seed/` `scenarios.schema.test.ts` › "accepts every scenario as a ScenarioInput of api/openapi.yaml" | Met |
| FR-23 | Only fictional brands and reserved domains; no logo, no working link | `api/prisma/seed/` `scenarios.json` | AC-06.3<br>U: `api/prisma/seed/` `scenarios.schema.test.ts`<br>Review of T-17; walkthrough `docs/sprint-3/` `MVP-Acceptance-Walkthrough.md`, section 4.2 | Met |
| FR-24 | Seed runs as part of the one-command start, without manual steps | `api/prisma/` `seed.ts`, `api/scripts/` `migrate.sh` | AC-06.4<br>I: `api/test/integration/` `seed.test.ts`<br>Clean start: `docs/final/` `Clean-Machine-Verification.md`, sections 4.3 and 4.4 | Met |

#### US-07 Indicator vocabulary (Should)

| FR | Requirement (short) | Code | Tests | Status |
|---|---|---|---|---|
| FR-25 | **Should.** One fixed list of nine indicator codes; the contract list is canonical (D-13) | `api/src/domain/` `indicators.ts`, `web/src/features/training/` `indicators.ts` | AC-07.1<br>U: `api/src/domain/` `indicators.test.ts` | Met |
| FR-26 | **Should.** Name and description for every indicator, non-empty and unique | `api/src/domain/` `indicators.ts`, `web/src/features/training/` `FeedbackPanel.tsx` | tag FR-26, AC-07.2, AC-07.3<br>U: `api/src/domain/` `indicators.test.ts`<br>C: `web/src/features/training/` `indicators.test.ts` | Met |
| FR-27 | **Should.** Unknown indicator code → 400 | `api/src/middleware/` `validation.ts` | AC-14.5<br>I: `api/test/integration/` `adminScenarios.test.ts`<br>I: `api/test/integration/` `answers.test.ts` › "an unknown indicator" | Met |

### 3.4 F3.1 Training session lifecycle

#### US-08 Start a session

| FR | Requirement (short) | Code | Tests | Status |
|---|---|---|---|---|
| FR-28 | Start a session → 201 with 10 scenarios by default | `api/src/routes/` `sessions.ts`, `api/src/services/` `trainingService.ts` | AC-08.1<br>I: `api/test/integration/` `sessionStart.test.ts`<br>U: `api/src/routes/` `sessions.test.ts`<br>E: `e2e/tests/` `learner-journey.spec.ts` | Met |
| FR-29 | Number of scenarios 1–20; anything else → 400 | `api/openapi.yaml`, `api/src/middleware/` `validation.ts` | AC-08.2<br>I: `api/test/integration/` `sessionStart.test.ts` | Met |
| FR-30 | Random selection without repeats; random source is an input (D-14) | `api/src/services/` `scenarioSelector.ts` | AC-08.3<br>U: `api/src/services/` `scenarioSelector.test.ts` | Met |
| FR-31 | Answer key not revealed before the verdict | `api/src/mappers/` `sessionMapper.ts`, `api/src/mappers/` `scenarioMapper.ts` | tag FR-31, AC-08.4<br>U: `api/src/mappers/` `sessionMapper.test.ts`, `api/src/routes/` `sessions.test.ts`<br>I: `api/test/integration/` `sessionStart.test.ts`<br>E: `e2e/tests/` `learner-journey.spec.ts` | Met |
| FR-32 | Pool smaller than requested → 422, no session (D-14) | `api/src/services/` `scenarioSelector.ts`, `api/src/services/` `trainingService.ts` | AC-08.5<br>I: `api/test/integration/` `sessionStart.test.ts`<br>C: `web/src/features/training/` `HomePage.test.tsx` › "422: says that fewer scenarios are available and stays on the screen" | Met |

#### US-10 Submit a verdict and get feedback

| FR | Requirement (short) | Code | Tests | Status |
|---|---|---|---|---|
| FR-33 | Owner submits one verdict per scenario, optionally with indicators | `api/src/routes/` `sessions.ts`, `api/src/services/` `trainingService.ts` | AC-10.1<br>I: `api/test/integration/` `answers.test.ts`<br>U: `api/src/services/` `trainingService.test.ts` | Met |
| FR-34 | Feedback: correct or not, correct verdict, indicators, missed indicators, explanation, points | `api/src/services/` `answerEvaluator.ts` | tag FR-34, AC-10.1<br>U: `api/src/services/` `answerEvaluator.test.ts`<br>I: `api/test/integration/` `answers.test.ts`<br>C: `web/src/features/training/` `FeedbackPanel.test.tsx` | Met |
| FR-35 | Second verdict for the same scenario → 409, first stays | `api/src/services/` `trainingService.ts`, `api/src/repositories/` `sessionRepository.ts` | AC-10.2<br>I: `api/test/integration/` `answers.test.ts` | Met |
| FR-36 | Verdict on another user's session → 403 | `api/src/services/` `ownership.ts` | AC-10.3<br>I: `api/test/integration/` `answers.test.ts` | Met |
| FR-37 | Unknown session, or scenario not in the session → 404 | `api/src/services/` `trainingService.ts` | AC-10.4<br>I: `api/test/integration/` `answers.test.ts` | Met |
| FR-38 | Verdict on a completed session → 409 | `api/src/services/` `trainingService.ts` | AC-10.5<br>I: `api/test/integration/` `answers.test.ts` | Met |
| FR-43 | Two verdict choices, optional indicator checklist, feedback shown at once (SRS: demonstration) | `web/src/features/training/` `VerdictControls.tsx`, `web/src/features/training/` `FeedbackPanel.tsx` | AC-10.6<br>C: `web/src/features/training/` `VerdictControls.test.tsx`, `web/src/features/training/` `TrainingPage.test.tsx`<br>E: `e2e/tests/` `learner-journey.spec.ts` | Met |

#### US-11 Scoring and session result

| FR | Requirement (short) | Code | Tests | Status |
|---|---|---|---|---|
| FR-39 | Score = correct ÷ total × 100, rounded half up (D-03) | `api/src/services/` `scoringService.ts` | AC-11.2<br>U: `api/src/services/` `scoringService.test.ts`<br>I: `api/test/integration/` `complete.test.ts` | Met |
| FR-40 | Complete a session and store the result; unanswered scenarios → 409, session stays open (D-04) | `api/src/services/` `trainingService.ts`, `api/src/repositories/` `sessionRepository.ts` | AC-11.1, AC-11.3<br>I: `api/test/integration/` `complete.test.ts`<br>U: `api/src/services/` `trainingService.test.ts` | Met |
| FR-41 | Second completion → 409 | `api/src/services/` `trainingService.ts` | AC-11.4<br>I: `api/test/integration/` `complete.test.ts` | Met |
| FR-42 | Completion of another user's session → 403; unknown session → 404 | `api/src/services/` `ownership.ts` | AC-11.5<br>I: `api/test/integration/` `complete.test.ts` | Met |

### 3.5 F3.2 Learner interface

#### US-09 View a scenario in the UI

| FR | Requirement (short) | Code | Tests | Status |
|---|---|---|---|---|
| FR-44 | Scenario shown like an inbox message (SRS: demonstration) | `web/src/features/training/` `ScenarioMessage.tsx`, `web/src/features/training/` `TrainingPage.tsx` | AC-09.1<br>C: `web/src/features/training/` `TrainingPage.test.tsx`<br>E: `e2e/tests/` `learner-journey.spec.ts` | Met |
| FR-45 | Links shown as label and real target in text; nothing clickable (D-10) | `web/src/features/training/` `ScenarioMessage.tsx` | tag FR-45, AC-09.2<br>C: `web/src/features/training/` `TrainingPage.test.tsx`, `web/src/features/admin/` `ScenarioFormPage.test.tsx`<br>E: `e2e/tests/` `learner-journey.spec.ts` | Met |
| FR-46 | No horizontal scrolling at 1366×768 and 390×844, in three browsers (SRS: demonstration) | `web/src/features/training/` `TrainingPage.module.css`, `web/src/styles/` `tokens.css` | AC-09.3, AC-09.4<br>E: `e2e/tests/` `layout.spec.ts`, `e2e/tests/` `mobile-training.spec.ts`, `e2e/tests/` `learner-journey.spec.ts` | Met |

#### US-12 Session summary screen

| FR | Requirement (short) | Code | Tests | Status |
|---|---|---|---|---|
| FR-47 | Summary: score, correct out of total, wrongly answered scenarios (SRS: demonstration) | `web/src/features/training/` `SummaryPage.tsx` | AC-12.1, AC-12.2<br>C: `web/src/features/training/` `SummaryPage.test.tsx`<br>E: `e2e/tests/` `learner-journey.spec.ts` | Met |

### 3.6 F4.1 Score history

#### US-13 Score history

| FR | Requirement (short) | Code | Tests | Status |
|---|---|---|---|---|
| FR-48 | Own completed sessions, newest first, with date and score, paged | `api/src/routes/` `me.ts`, `api/src/services/` `resultsService.ts`, `web/src/features/history/` `HistoryPage.tsx` | U: `api/src/routes/` `me.results.test.ts` › "answers 200 with the own completed sessions, newest first"<br>C: `web/src/features/history/` `HistoryPage.test.tsx` › "pages through the history with Next and Previous"<br>E: `e2e/tests/` `learner-journey.spec.ts` | Met |
| FR-49 | Only the caller's own sessions | `api/src/services/` `resultsService.ts`, `api/src/repositories/` `sessionRepository.ts` | AC-13.2, AC-03.4<br>I: `api/test/integration/` `authorization.test.ts`<br>U: `api/src/routes/` `me.results.test.ts` | Met |
| FR-50 | Trend improving / flat / declining; none for the first session (D-05; SRS: demonstration) | `api/src/services/` `resultsService.ts`, `web/src/features/history/` `TrendBadge.tsx` | AC-13.3<br>U: `api/src/services/` `resultsService.test.ts`<br>C: `web/src/features/history/` `HistoryPage.test.tsx` › "shows the trend badge of each session as an arrow with a word" | Met |
| FR-51 | **Could.** Chart of the score over time | – (not built) | – | Not built |

### 3.7 F5.1 Scenario management

#### US-14 Scenario data model and CRUD API

| FR | Requirement (short) | Code | Tests | Status |
|---|---|---|---|---|
| FR-52 | Admin creates a scenario → 201 with id, time and creating admin | `api/src/routes/admin/` `scenarios.ts`, `api/src/services/` `scenarioService.ts` | AC-14.1<br>I: `api/test/integration/` `adminScenarios.test.ts`<br>U: `api/src/services/` `scenarioService.test.ts` | Met |
| FR-53 | Admin lists (paged) and reads scenarios with the answer key | `api/src/services/` `scenarioService.ts`, `api/src/repositories/` `scenarioRepository.ts` | AC-14.2<br>I: `api/test/integration/` `adminScenarios.test.ts`<br>E: `e2e/tests/` `admin-scenarios.spec.ts` | Met |
| FR-54 | Admin replaces a scenario; unknown → 404 | `api/src/services/` `scenarioService.ts` | AC-14.3<br>I: `api/test/integration/` `adminScenarios.test.ts` | Met |
| FR-55 | Admin deletes → 204; never offered again; unknown → 404 | `api/src/services/` `scenarioService.ts`, `api/src/repositories/` `scenarioRepository.ts` | AC-14.4<br>I: `api/test/integration/` `adminScenarios.test.ts` | Met |
| FR-56 | Scenario that breaks the contract → 400, nothing stored | `api/src/middleware/` `validation.ts` | AC-14.5<br>I: `api/test/integration/` `adminScenarios.test.ts`<br>U: `api/src/routes/admin/` `scenarios.test.ts` | Met |
| FR-57 | One audit event per create, change, delete; none for a rejected request (D-06) | `api/src/services/` `auditService.ts`, `api/src/repositories/` `auditEventRepository.ts` | tag FR-57, AC-14.6, AC-14.7<br>I: `api/test/integration/` `adminScenarios.test.ts`<br>U: `api/src/services/` `scenarioService.test.ts`, `api/src/services/` `auditService.test.ts` | Met |

#### US-15 Admin scenario management UI

| FR | Requirement (short) | Code | Tests | Status |
|---|---|---|---|---|
| FR-58 | Table of all scenarios (SRS: demonstration) | `web/src/features/admin/` `ScenarioListPage.tsx` | C: `web/src/features/admin/` `ScenarioListPage.test.tsx` › "renders the scenarios of the API as a table"<br>C: `web/src/features/admin/` `ScenarioListPage.test.tsx` › "pages through the library 20 scenarios at a time" | Met |
| FR-59 | Add and edit form with a validation message per invalid field (SRS: demonstration) | `web/src/features/admin/` `ScenarioFormPage.tsx`, `web/src/features/admin/` `scenarioForm.ts` | AC-15.2<br>C: `web/src/features/admin/` `ScenarioFormPage.test.tsx` › "puts each message of errors[] under its field and keeps the values"<br>E: `e2e/tests/` `admin-scenarios.spec.ts` | Met |
| FR-60 | Confirmation before a delete (SRS: demonstration) | `web/src/features/admin/` `DeleteScenarioDialog.tsx` | tag FR-60<br>C: `web/src/features/admin/` `DeleteScenarioDialog.test.tsx`<br>E: `e2e/tests/` `admin-scenarios.spec.ts` | Met |
| FR-61 | Administration screens and entries never shown to a learner | `web/src/auth/` `guards.tsx`, `web/src/layout/` `Header.tsx` | tag FR-61, AC-15.4<br>C: `web/src/auth/` `guards.test.tsx` › "shows the forbidden state to a learner and calls no admin operation"<br>E: `e2e/tests/` `access-control.spec.ts` | Met |

#### US-17 Bootstrap first admin

| FR | Requirement (short) | Code | Tests | Status |
|---|---|---|---|---|
| FR-62 | First admin created at start-up from the configuration, once | `api/src/bootstrap/` `admin.ts`, `api/src/` `server.ts` | AC-17.1, AC-17.2, AC-17.3<br>U: `api/src/bootstrap/` `admin.test.ts`<br>AC-18.2, E: `e2e/tests/` `admin-scenarios.spec.ts` (the bootstrap admin logs in) | Met |
| FR-63 | No default administrator password in code or build artefacts (SRS: inspection) | `api/src/bootstrap/` `admin.ts`, `.env.example` | U: `api/src/bootstrap/` `admin.test.ts` › "rejects the example password of .env.example with a clear message"<br>Inspection: `docs/sprint-3/` `MVP-Acceptance-Walkthrough.md`, section 4.5 (US-17, fourth criterion); `docs/final/` `Security-Review.md`, section 6 (O-05) | Met (inspection) |
| FR-64 | README describes how to set the first-admin values (SRS: inspection) | `README.md` (section *First administrator*) | Inspection: `docs/sprint-3/` `MVP-Acceptance-Walkthrough.md`, section 4.5 (US-17, fifth criterion); read again for this document | Met (inspection) |

### 3.8 F5.2 Administrator statistics (Should)

#### US-16 Admin statistics

| FR | Requirement (short) | Code | Tests | Status |
|---|---|---|---|---|
| FR-65 | **Should.** Totals, average score, at most five hardest scenarios (D-11) | `api/src/services/` `statsService.ts`, `api/src/repositories/` `statsRepository.ts`, `api/src/routes/admin/` `stats.ts` | AC-16.1, AC-16.2, AC-16.3<br>I: `api/test/integration/` `stats.test.ts`<br>U: `api/src/services/` `statsService.test.ts` | Met |
| FR-66 | **Should.** Aggregate figures only; no data of a single user | `api/src/services/` `statsService.ts` | tag FR-66, AC-16.4<br>I: `api/test/integration/` `stats.test.ts`<br>C: `web/src/features/admin/` `StatsPage.test.tsx` | Met |
| FR-67 | **Should.** Statistics screen for admins (SRS: demonstration) | `web/src/features/admin/` `StatsPage.tsx` | AC-16.5<br>C: `web/src/features/admin/` `StatsPage.test.tsx` › "shows the three figures and the hardest scenarios with their correct rates"<br>E: `e2e/tests/` `admin-scenarios.spec.ts` | Met |

### 3.9 F6.1 Deployment and delivery pipeline

#### US-18 One-command deployment

| FR | Requirement (short) | Code | Tests | Status |
|---|---|---|---|---|
| FR-68 | Whole system starts with one command; healthy within 180 s (D-15; SRS: demonstration) | `docker-compose.yml`, `api/scripts/` `migrate.sh`, `deploy/` `nginx.conf` | Demonstration: `docs/final/` `Clean-Machine-Verification.md`, section 4.3 – 20.0 s in three timed starts on a clean machine. Also: every end-to-end run starts the stack with one command and waits for the health check. | Met (demonstration) |
| FR-69 | Reachable at `http://localhost:8080` (SRS: demonstration) | `docker-compose.yml`, `deploy/` `nginx.conf` | AC-18.2<br>E: `e2e/tests/` `admin-scenarios.spec.ts` (all 30 end-to-end tests use this address) | Met |
| FR-70 | Secrets only from a configuration file outside the repository; example file without real values (SRS: inspection) | `api/src/config.ts`, `.env.example`, `.gitignore` | U: `api/src/` `config.test.ts` › "refuses to start without a signing key and names the variable"<br>Inspection: `docs/final/` `Security-Review.md`, section 6 (O-05); no `.env` file is tracked by Git | Met (inspection) |
| FR-71 | Liveness check without login | `api/src/controllers/` `health.controller.ts`, `api/src/routes/` `health.routes.ts` | U: `api/src/` `app.test.ts` › "without authentication"<br>I: `api/test/integration/` `operations.test.ts` | Met |

#### US-19 CI pipeline

| FR | Requirement (short) | Code | Tests | Status |
|---|---|---|---|---|
| FR-72 | CI runs `lint`, `test`, `build`, `docker` on every pull request as required checks (D-07; SRS: inspection) | `.github/workflows/` `ci.yml` | Inspection: the workflow defines the four jobs (and `audit`) for every pull request. **Not confirmed:** that the four jobs are *required* checks is a setting of the repository on GitHub and cannot be read from the code. | Partly met |
| FR-73 | CI reports coverage and fails below 50 % lines (D-07; SRS: inspection) | `api/vitest.config.ts`, `web/vitest.config.ts`, `.github/workflows/` `ci.yml` | Inspection: thresholds of 50 % lines in both workspaces; the command of the `test` job gives 98.51 % (section 2.4). That the command fails below the threshold was shown in `docs/sprint-3/` `MVP-Acceptance-Walkthrough.md`, section 4.6 (US-19, third criterion). | Met (inspection) |

#### US-22 Dependency and licence scanning (Should)

| FR | Requirement (short) | Code | Tests | Status |
|---|---|---|---|---|
| FR-74 | **Should.** Automatic dependency-update checks; vulnerability audit in CI (SRS: inspection) | `.github/dependabot.yml`, `.github/workflows/` `ci.yml` (job `audit`) | Inspection: `docs/final/` `Security-Review.md` (item V14.2.1); `npm run audit:prod` on 16 November 2026: 0 high, 0 critical | Met (inspection) |
| FR-75 | **Should.** Generated list of dependency licences for the NOTICE file (SRS: inspection) | `package.json` (scripts `licences`, `licences:check`), `NOTICE` | Inspection: the CI job `audit` generates and uploads the list | Met (inspection) |

### 3.10 F6.2 Quality assurance

#### US-20 Test suite and test plan

| FR | Requirement (short) | Code | Tests | Status |
|---|---|---|---|---|
| FR-76 | Test plan with levels, scope, responsibilities, evidence and the trace of the security cases (D-16; SRS: inspection) | `docs/qa/` `Test-Plan.md` | Inspection: the plan has every required part. **Defect:** its table of the three security cases (section 9.2) still names planned files that do not exist (DEV-03, TD-14). The correct trace is the row of FR-78 below. | Partly met |
| FR-77 | Unit tests for scoring and validation; integration tests for authentication and the session flow (SRS: inspection) | `api/src/services/` `scoringService.test.ts`, `api/test/integration/` | AC-11.2 (scoring), AC-05.1 (validation), AC-02.1 (authentication), AC-08.1, AC-10.1, AC-11.1 (start, answer, complete)<br>I: `api/test/integration/` `validation.test.ts`, `api/test/integration/` `auth.test.ts`, `api/test/integration/` `sessionStart.test.ts`, `api/test/integration/` `answers.test.ts`, `api/test/integration/` `complete.test.ts` | Met |
| FR-78 | Security tests: wrong role → 403, login limit → 429, no answer-key leak (SRS: inspection) | `api/test/integration/` | tag FR-78, AC-03.1, AC-04.1, AC-08.4<br>I: `api/test/integration/` `authorization.test.ts` (wrong role), `api/test/integration/` `rateLimit.test.ts` (rate limit), `api/test/integration/` `sessionStart.test.ts` (answer key) | Met |

#### US-23 Static analysis report (Should)

| FR | Requirement (short) | Code | Tests | Status |
|---|---|---|---|---|
| FR-79 | **Should.** Static-analysis scan and technical-debt report; quality gate passes before the final release (D-08; SRS: inspection) | `sonar-project.properties`, `deploy/sonarqube/` `docker-compose.yml` | Inspection: `docs/final/` `SonarQube-Report.md` (first scan, gate failed) and `docs/final/` `Technical-Debt-Report.md` (after the fixes: gate passes, 0 blocker, 0 critical) | Met (inspection) |

### 3.11 F6.3 API tooling (Should)

#### US-21 API mock and contract check

| FR | Requirement (short) | Code | Tests | Status |
|---|---|---|---|---|
| FR-80 | **Should.** Mock server from the contract answers every operation (SRS: demonstration) | `package.json` (scripts `mock:spec`, `mock`), `api/openapi.yaml` | Demonstration for this document, 16 November 2026: 14 of 14 operations answered by the mock (section 2.4) | Met (demonstration) |
| FR-81 | **Should.** CI lints the contract and fails on an error (D-17; SRS: inspection) | `.spectral.yaml`, `.github/workflows/` `ci.yml` (job `lint`) | Inspection: `npm run lint:api` is a step of the job `lint`; run for this document: 0 errors | Met (inspection) |

### 3.12 F7.1 Optional enhancements (Could)

#### US-24 Forgot-password flow and US-25 Difficulty filter

| FR | Requirement (short) | Code | Tests | Status |
|---|---|---|---|---|
| FR-82 | **Could.** Password reset with a 30-minute, single-use token (D-18) | – (not built, task T-81) | – | Not built |
| FR-83 | **Could.** Reset message only to the local mailbox stub | – (not built, task T-81) | – | Not built |
| FR-84 | **Could.** Optional difficulty at session start (D-19) | `api/openapi.yaml` (`startSession`, property `difficulty`), `api/src/controllers/` `sessionController.ts`, `api/src/services/` `scenarioSelector.ts`, `api/src/repositories/` `scenarioRepository.ts`. No control in the web application: `web/src/features/training/` `useStartSession.ts` sends the number of scenarios only (task T-82) | U: `api/src/routes/` `sessions.test.ts` › "returns only scenarios of the requested difficulty"<br>U: `api/src/routes/` `sessions.test.ts` › "an unknown difficulty" (400)<br>U: `api/src/services/` `scenarioSelector.test.ts` › "passes the difficulty filter to the repository and picks only from that pool"<br>I: `api/test/integration/` `sessionStart.test.ts` › "a session with a difficulty" | Partly met |
| FR-85 | **Could.** 422 when the difficulty pool is too small | `api/src/services/` `scenarioSelector.ts`, `api/src/repositories/` `scenarioRepository.ts` | U: `api/src/services/` `scenarioSelector.test.ts` › "throws 422 instead of filling up a filtered pool that is too small (D-19)"<br>U: `api/src/routes/` `sessions.test.ts` › "answers 422 when the pool of the requested difficulty is too small (D-19)"<br>I: `api/test/integration/` `operations.test.ts` › "more scenarios than the pool holds is refused"<br>I: `api/test/integration/` `sessionStart.test.ts` › "leaves the sessions of other users as they are when a start is refused" | Met |

### 3.13 Result per story

| Story | Pri | FRs | Met | Not fully met |
|---|---|---|---|---|
| US-01 Register an account | M | FR-01 … FR-05 | 5 | – |
| US-02 Log in and out | M | FR-06 … FR-10 | 5 | – |
| US-03 Role-based access control | M | FR-11 … FR-13 | 3 | – |
| US-04 Rate limiting on auth endpoints | M | FR-14 … FR-16 | 2 | FR-16 (Should) not met |
| US-05 Request validation and safe errors | M | FR-17 … FR-20 | 4 | – |
| US-06 Seed scenario library | M | FR-21 … FR-24 | 4 | – |
| US-07 Indicator vocabulary | S | FR-25 … FR-27 | 3 | – |
| US-08 Start a session | M | FR-28 … FR-32 | 5 | – |
| US-09 View a scenario in the UI | M | FR-44 … FR-46 | 3 | – |
| US-10 Submit a verdict and get feedback | M | FR-33 … FR-38, FR-43 | 7 | – |
| US-11 Scoring and session result | M | FR-39 … FR-42 | 4 | – |
| US-12 Session summary screen | M | FR-47 | 1 | – |
| US-13 Score history | M | FR-48 … FR-51 | 3 | FR-51 (Could) not built |
| US-14 Scenario data model and CRUD API | M | FR-52 … FR-57 | 6 | – |
| US-15 Admin scenario management UI | M | FR-58 … FR-61 | 4 | – |
| US-16 Admin statistics | S | FR-65 … FR-67 | 3 | – |
| US-17 Bootstrap first admin | M | FR-62 … FR-64 | 3 | – |
| US-18 One-command deployment | M | FR-68 … FR-71 | 4 | – |
| US-19 CI pipeline | M | FR-72, FR-73 | 1 | FR-72 partly met |
| US-20 Test suite and test plan | M | FR-73, FR-76 … FR-78 | 3 | FR-76 partly met |
| US-21 API mock and contract check | S | FR-80, FR-81 | 2 | – |
| US-22 Dependency and licence scanning | S | FR-74, FR-75 | 2 | – |
| US-23 Static analysis report | S | FR-79 | 1 | – |
| US-24 Forgot-password flow | C | FR-82, FR-83 | 0 | not built |
| US-25 Difficulty filter at session start | C | FR-84, FR-85 | 1 | FR-84 partly met |

FR-73 belongs to two stories (US-19 and US-20) and is counted in both rows. Totals over the 85 requirements: **78 met** (66 Must, 11 Should, 1 Could), **3 partly met** (2 Must, 1 Could), **1 not met** (Should), **3 not built** (Could).

Every story has at least one requirement and every requirement has a story, as in the SRS (section 8.3). Every story with a built requirement has at least one passing test.

---

## 4 Non-functional requirements: NFR → evidence → status

*Result* is the value in the named report, or the value measured for this document on 16 November 2026 (section 2.4) where it says "this run". Status values: **Met**, **Partly met**, **Not met**, **Open** (not measured yet; a later task measures it).

### 4.1 Functional suitability, performance, compatibility

| NFR | Requirement (short) and target | Result | Evidence | Status |
|---|---|---|---|---|
| NFR-01 | Must FRs with passing evidence: 100 % | 66 of 68 = 97 %. FR-72 and FR-76 are partly met. | This document, sections 3 and 5 | Not met |
| NFR-02 | Responses that fail contract validation: 0 | 0; response validation is on in every integration test | [Integration Test Report](Integration-Test-Report.md), section 6; this run: 1 306 API tests passed | Met |
| NFR-03 | p95 of start, answer, complete ≤ 300 ms with 20 users | Not measured. The k6 script was never written (TD-15). | [Integration Test Report](Integration-Test-Report.md), section 9; [Technical-Debt Report](Technical-Debt-Report.md), TD-15 | Not met |
| NFR-04 | Login screen loads in ≤ 2 000 ms (median of 5) | 59 ms | [E2E Test Report](E2E-Test-Report.md), section 7; this run: `page-load.spec.ts` passed | Met |
| NFR-05 | Contract lint errors 0; mock answers 14 of 14 operations | 0 errors; 14 of 14 | This run (section 2.4); CI job `lint` in `.github/workflows/ci.yml` | Met |
| NFR-06 | Exactly one published host port (8080) | 1. Only `web` publishes a port; `db-test` has one more, but only with the profile `test`. | `docker-compose.yml`; [Architecture – As Built](Architecture-As-Built.md), section 3 | Met |

### 4.2 Usability and accessibility

| NFR | Requirement (short) and target | Result | Evidence | Status |
|---|---|---|---|---|
| NFR-07 | First session within 5 minutes without help (median; ≥ 80 % of ≥ 5 users) | Not measured yet | Usability evaluation, task T-80 (not done) | Open |
| NFR-08 | SUS score ≥ 70 from ≥ 5 participants | Not measured yet | Usability evaluation, task T-80 (not done) | Open |
| NFR-09 | Feedback visible without scrolling at 1366×768, every seed scenario | 30 of 30. The *Next* button below the feedback is visible for 30 of 30 too (defect E2E-D01, Low, fixed on 2026-11-17). | [E2E Test Report](E2E-Test-Report.md), sections 7 and 8; this run | Met |
| NFR-10 | Colour contrast ≥ 4.5:1; 0 contrast violations | 0 violations in 46 scans; lowest text pair of the tokens 5.62:1 | [E2E Test Report](E2E-Test-Report.md), section 7; [UI/UX Prototypes](../sprint-2/04-UI-UX-Prototypes.md), section 3.2 | Met |
| NFR-11 | Learner journey and admin create/edit/delete with the keyboard only | Yes, both | [E2E Test Report](E2E-Test-Report.md), section 7; this run: `keyboard.spec.ts` passed | Met |
| NFR-12 | Controls without an accessible name: 0 | 0 in 46 scans; component tests select controls by label | [E2E Test Report](E2E-Test-Report.md), section 7 | Met |
| NFR-13 | Controls without a visible focus indicator: 0 | 0 of 94 Tab stops | [E2E Test Report](E2E-Test-Report.md), section 7 | Met |
| NFR-14 | Serious or critical axe violations per screen: 0 | 0 on 23 screens and states at two viewports | [E2E Test Report](E2E-Test-Report.md), section 6; this run: `accessibility.spec.ts` passed | Met |

### 4.3 Reliability

| NFR | Requirement (short) and target | Result | Evidence | Status |
|---|---|---|---|---|
| NFR-15 | Clean start healthy within 180 s | 20.0 s (three timed starts) | [Clean-Machine Verification](Clean-Machine-Verification.md), section 4.3 | Met |
| NFR-16 | No record lost after a restart of the API and a stop and start of the stack | Stop and start: the seed library and the admin account survive, nothing is added twice. The scripted check of QM-16 (one account and one completed session read again after both restarts) is not recorded. | [Clean-Machine Verification](Clean-Machine-Verification.md), section 4.4; [MVP Acceptance Walkthrough](../sprint-3/MVP-Acceptance-Walkthrough.md), AC-17.2 | Partly met |
| NFR-17 | Open defects of severity Critical or High: 0 | No open Critical or High defect is known in the reports: DEV-01 (High) was fixed in the security review; E2E-D01 (Low) is fixed too. The query on GitHub is made on the release day. | [Security Review](Security-Review.md), section 3; submission document T-89 | Open |

### 4.4 Security

| NFR | Requirement (short) and target | Result | Evidence | Status |
|---|---|---|---|---|
| NFR-18 | Passwords only as Argon2id hashes; password in responses and logs: 0 | 100 %; 0 hits | `api/test/integration/register.test.ts` (this run); [Security Review](Security-Review.md), items V2.4.1 and V7.1.1 | Met |
| NFR-19 | Secrets in the repository: 0; `.env` not tracked | 0 found by inspection; `git ls-files .env` is empty (this run). Secret scanning on GitHub is a setting a person must confirm. | [Security Review](Security-Review.md), section 6 (O-05) and section 8 | Met |
| NFR-20 | Admin operations refused for a learner (403) and without a token (401): 6 of 6 | 6 of 6 | [Integration Test Report](Integration-Test-Report.md), section 6; `authorization.test.ts` (this run) | Met |
| NFR-21 | Cross-user requests that succeed: 0 | 0 | [Integration Test Report](Integration-Test-Report.md), section 6 | Met |
| NFR-22 | 6th failed login in 60 s → 429 with `Retry-After` 1–60; limit from the configuration | 429; in range; the limit follows the configured value | [Integration Test Report](Integration-Test-Report.md), section 6; `rateLimit.test.ts` (this run) | Met |
| NFR-23 | Internal details in error bodies: 0; errors as problem details: 100 % | 0; 100 % | [Integration Test Report](Integration-Test-Report.md), section 6; `safety.test.ts` (this run) | Met |
| NFR-24 | Injected elements or executed scripts: 0; raw HTML rendering in the web code: 0 | 0; 0 | `web/test/xss.test.tsx` (this run); the raw HTML count is measured by the source scan of this test file instead of the lint rule named in NFR-24 and QM-24 (`eslint.config.js` has no such rule); [Security Review](Security-Review.md), item V5.3.3 | Met |
| NFR-25 | Security headers 4 of 4 on API and web; no `X-Powered-By`; no foreign origin | 4 of 4 on both; absent; not allowed | [Integration Test Report](Integration-Test-Report.md), section 6 (API); [E2E Test Report](E2E-Test-Report.md), section 7 (web server) | Met |
| NFR-26 | High or critical advisories in production dependencies: 0 | 0 (2 moderate, accepted as O-02) | This run: `npm run audit:prod`; [Security Review](Security-Review.md), section 6 | Met |
| NFR-27 | Answer-key fields in the `startSession` response: 0 | 0 | [Integration Test Report](Integration-Test-Report.md), section 6; `sessionStart.test.ts` (this run) | Met |
| NFR-28 | Applicable ASVS Level 1 items that pass: 100 % | 38 of 38 | [Security Review](Security-Review.md), sections 1 and 4 | Met |

### 4.5 Maintainability and portability

| NFR | Requirement (short) and target | Result | Evidence | Status |
|---|---|---|---|---|
| NFR-29 | Unit-test line coverage of API and web ≥ 50 %; CI fails below | This run (with integration tests, as in CI): 98.51 %. Unit tests alone: API 93.24 %, web 98.3 %. | Section 2.4; [Integration Test Report](Integration-Test-Report.md), section 8; [Unit-Test and Coverage Report](../sprint-3/Unit-Test-and-Coverage-Report.md) | Met |
| NFR-30 | Open blocker and critical issues: 0 | 0 after the fixes (first scan: 1 blocker, 1 critical) | [Technical-Debt Report](Technical-Debt-Report.md), section 4; [SonarQube Report](SonarQube-Report.md) | Met |
| NFR-31 | Duplicated lines ≤ 3 % | 1.4 % | [Technical-Debt Report](Technical-Debt-Report.md), section 4 | Met |
| NFR-32 | Maintainability rating A | A | [Technical-Debt Report](Technical-Debt-Report.md), section 4 | Met |
| NFR-33 | Technical-debt ratio ≤ 5 % | 0.0 % | [Technical-Debt Report](Technical-Debt-Report.md), section 4 | Met |
| NFR-34 | Lint errors, format differences, type errors: 0 | 0 on the tracked files | This run (section 2.4); CI jobs `lint` and `build` | Met |
| NFR-35 | Main journey passes in Chrome, Firefox and Edge | 3 of 3: Chromium, Firefox, Edge. Chromium stands for Chrome, which is not installed on the test machine (E2E-O4). | [E2E Test Report](E2E-Test-Report.md), sections 5 and 8; this run | Met |
| NFR-36 | Screens with horizontal scrolling at 390×844 or 1366×768: 0 | 0 of 23 screens and states | [E2E Test Report](E2E-Test-Report.md), section 7; this run: `layout.spec.ts` passed | Met |
| NFR-37 | Clean start on Windows 11 and Ubuntu; no extra manual step | Passes on Windows 11 and on a clean Alpine Linux machine. Ubuntu is the CI runner; the `docker` job has not run on GitHub yet. | [Clean-Machine Verification](Clean-Machine-Verification.md), sections 2 and 6 | Partly met |

### 4.6 Result per quality characteristic

| Characteristic | NFRs | Met | Not fully met |
|---|---|---|---|
| Functional suitability | NFR-01, NFR-02 | 1 | NFR-01 not met |
| Performance efficiency | NFR-03, NFR-04 | 1 | NFR-03 not met |
| Compatibility | NFR-05, NFR-06 | 2 | – |
| Usability and accessibility | NFR-07 … NFR-14 | 6 | NFR-07, NFR-08 open |
| Reliability | NFR-15 … NFR-17 | 1 | NFR-16 partly met, NFR-17 open |
| Security | NFR-18 … NFR-28 | 11 | – |
| Maintainability | NFR-29 … NFR-34 | 6 | – |
| Portability | NFR-35 … NFR-37 | 2 | NFR-37 partly met |
| **Total** | **37** | **30** | **7** |

All eleven security requirements are met. No security requirement is accepted as a limitation, as the NFR document demands (section 3).

---

## 5 Requirements that are not met, and why

This section is the complete list. A requirement that is not here is met.

### 5.1 Functional requirements

| FR | Pri | Status | What is missing | Why | What happens next |
|---|---|---|---|---|---|
| FR-72 | M | Partly met | Proof that `lint`, `test`, `build` and `docker` are **required** status checks, and the first run of the workflow on GitHub | Branch protection is a setting of the repository on GitHub and cannot be read from the code. The workflow file itself is complete and its commands pass locally. | Ali Kaan Demiralp sets the required checks; the owner of this document then sets FR-72 to *Met (inspection)*. |
| FR-76 | M | Partly met | A correct table from the three security cases to their test files in the test plan | The plan was written before the tests (version 2.0, Sprint 2) and names planned files: `rbac-idor.test.ts`, `rate-limit.test.ts`, `session-start.test.ts`. The real files are `authorization.test.ts`, `rateLimit.test.ts` and `sessionStart.test.ts`. Known as DEV-03 and TD-14; the update was not in the file list of a later QA task. | Erol Yağız Gemalmaz updates the plan to the as-built names (TD-14). Until then the row of FR-78 in section 3.10 is the correct trace. |
| FR-16 | S | Not met | A rate limit for registration requests | Decision O-01 of the security review: accepted for the release. The password-guessing control that the security standard asks for is the login limit (FR-14), and it works. The contract still declares 429 for `registerUser` (TD-10). | Stays open as technical debt TD-10. One `it.todo` in `rateLimit.test.ts` keeps the case visible. |
| FR-51 | C | Not built | Chart of the score over time | Could requirement. Must and Should work came first; the history table with the trend (FR-48, FR-50) gives the same information. | Not planned for release 1 (DEV-05). |
| FR-82 | C | Not built | Password reset | Could story US-24 (task T-81, optional). It needs a contract change and a mail stub. | Not planned for release 1 unless T-81 is run. |
| FR-83 | C | Not built | Reset message to the local mailbox stub | Same as FR-82. | Same as FR-82. |
| FR-84 | C | Partly met | A control in the web application with which the learner chooses the difficulty | The API part was built and tested together with the session start: `POST /sessions` accepts `difficulty`, returns only scenarios of that difficulty and refuses any other value with 400. The choice on the start screen belongs to the Could story US-25 (task T-82, optional), which was not run. FR-85, the 422 for a too small pool of that difficulty, is met in the API. | Not planned for release 1 unless T-82 is run. Until then the filter can be used through the API only. |

If T-81 or T-82 is run later, its commit adds the tests (for T-82 the control in the web application) and the owner of this document changes the rows of section 3.12 and removes them here; `scripts/trace-check.mjs` fails until both places agree.

### 5.2 Non-functional requirements

| NFR | Status | What is missing | Why | What happens next |
|---|---|---|---|---|
| NFR-01 | Not met | 2 of 68 Must FRs are only partly met (FR-72, FR-76) | See 5.1. Both gaps are outside the product code. | Met as soon as FR-72 and FR-76 are closed. |
| NFR-03 | Not met | Any measurement of the response time under load | The test plan gave the k6 script to T-74, but it was not in the file list of T-74 or T-47, so it was never written (TD-15, limit L-07 of the as-built architecture). | Erol Yağız Gemalmaz, in a task of its own before the Final quality gate. If it is not measured, the submission document must name it as a known limitation (NFR document, section 3). |
| NFR-07 | Open | Timed first session with at least 5 first-time users | The usability evaluation is task T-80, which needs real participants and is not done yet. | Duhan Kaan Şenol, T-80. |
| NFR-08 | Open | SUS score | Same as NFR-07. | Duhan Kaan Şenol, T-80. |
| NFR-16 | Partly met | The record check of QM-16: one account and one completed session read again after `docker compose restart api` and after stop and start | The clean-machine check showed that the data volume survives (seed library, admin account), but did not record the check with a learner account and a session. | Erol Yağız Gemalmaz repeats the check as written in QM-16 before the release, or the Product Owner accepts the existing evidence. |
| NFR-17 | Open | The defect query on the release day | The query runs on the issues of the repository on GitHub on the day of the tag. | Furkan Berkay Öztürk, final submission document (T-89). |
| NFR-37 | Partly met | A clean start on Ubuntu | The clean machine of T-43 was Alpine Linux; Ubuntu is the CI runner, and the `docker` job had not run on GitHub on 16 November. | Confirmed by a green `docker` job on GitHub. |

### 5.3 Differences between the requirement text and what was built

These do not change a status, but a reader who compares the text with the product will meet them.

| ID | Requirement | Difference | Where it is recorded |
|---|---|---|---|
| DEV-02 | FR-68, AC-18.1 | The criterion says a plain copy of `.env.example` is enough. As built, the API refuses to start until the `change-me` values (first-admin password, signing key) are replaced. This is intended: FR-63 forbids a default password, and the security review added the same rule for the signing key. Read AC-18.1 as "`.env` copied from `.env.example` with the `change-me` values replaced". | Walkthrough DEV-02; ADR-0006; deployment guide, section 5 |
| DIFF-01 | FR-14 | Only failed logins are counted, and a successful login is not counted (D-02, ADR-0004). | As-built architecture, section 8 |
| E2E-O4 | FR-46, NFR-35 | "Chrome" is tested with Chromium, the same engine. | E2E test report, section 8 |

---

## 6 The trace check script

`scripts/trace-check.mjs` keeps this matrix honest. It has no dependencies and runs with Node.js 20 or newer:

```
node scripts/trace-check.mjs            # table of all 85 FRs and the verdict
node scripts/trace-check.mjs --quiet    # problems and the summary only
node scripts/trace-check.mjs --json     # machine-readable result
node scripts/trace-check.mjs --matrix <file>   # check another copy of this matrix
```

What it does:

1. Reads every FR of the SRS (section 4) with its priority and verification method.
2. Searches every test file under `api/`, `web/` and `e2e/` for the tags `FR-xx` and `AC-xx.y`.
3. Reads section 3 of this document: the criteria, the files and the status of each FR; and section 5: the list of requirements that are not fully met.
4. Applies eight rules. One broken rule ends the script with exit code 1.

| Rule | What must hold |
|---|---|
| R1 | Every FR of the SRS has exactly one row in section 3, and section 3 has no other FR. |
| R2 | Every file or folder named in a row exists. |
| R3 | Every `AC-xx.y` listed in a row is found in at least one test file. |
| R4 | Every test named by title is found in its file. |
| R5 | Every status is one of the values of section 2.3. |
| R6 | A Must FR with the status *Met* has at least one test. |
| R7 | A Must FR without a test is *Met (inspection)* or *Met (demonstration)* – only when the SRS gives that method, and with an evidence file – or it is *Partly met* or *Not met*. |
| R8 | Every FR that is not fully met is listed in section 5, and section 5 lists no FR that is met. |

The script proves that the tests exist and can be found from the requirement. That they pass is shown by the test runs of section 2.4.

**Result on this version** (16 November 2026):

```
FR     Pri  SRS method     Tests (unit/integration/E2E)  FR tag  Status
FR-01  M    Test            3 (1/1/1)                    -       Met
FR-16  S    Test            2 (0/2/0)                    yes     Not met
FR-31  M    Test            7 (4/2/1)                    yes     Met
FR-64  M    Inspection      0 (0/0/0)                    -       Met (inspection)
FR-72  M    Inspection      0 (0/0/0)                    -       Partly met
...   (85 lines, one per requirement)

Functional requirements in the SRS : 85
Test files searched                : 82
FRs with a direct FR-xx tag        : 13
Must FRs                           : 68
  with at least one test           : 63
  met by inspection/demonstration  : 3
  not fully met (matrix section 5) : 2

TRACE CHECK PASSED: every Must FR has a test or is recorded in the matrix.
```

The script was also tried against six broken copies of this matrix (option `--matrix`), to see that it really fails. Each time the exit code was 1:

| Change in the copy | Reported |
|---|---|
| Row of FR-31 removed | R1 – no row in section 3 |
| A code file name misspelled (FR-01) | R2 – the file does not exist |
| A criterion that tags no test (FR-03) | R3, and R6 because the requirement then has no test |
| A test title changed (FR-21) | R4 – no test with that title in the file |
| FR-64 set from *Met (inspection)* to *Met* | R6 – Must requirement with the status "Met" but no test was found |
| FR-16 removed from section 5 | R8 – not listed in section 5 |

**Limits of the script.** A tag in a test file says that the author meant the test for that requirement; the script cannot judge whether the assertions are strong enough. For this matrix the titles and descriptions of the tests were read when the rows of section 3 were written; the strength of the assertions is reviewed in the reports of T-70, T-74 and T-47.

---

## 7 One requirement followed from the SRS to the test (for the defence)

**FR-31 – the answer key is not revealed before the learner has answered.** This is the requirement that makes the product a training tool and not a cheat sheet.

| Step | Where | What it says |
|---|---|---|
| 1 Story | Refined backlog, US-08 *Start a session* (Must) | "As a learner I want to start a session of N scenarios so that I can practise in short rounds." |
| 2 Requirement | SRS, section 4.4, FR-31 (Must, verification: Test) | "The system shall not reveal the answer key (correct verdict, indicators, explanation) of a scenario to a learner before the learner has submitted a verdict for it." |
| 3 Criterion | Refined backlog, AC-08.4 | "Given a started session, when the response is inspected, then no scenario in it contains the answer key (`isPhishing`, `indicators`, `explanation`)." |
| 4 Quality target | NFR-27 | Answer-key fields in the `startSession` response: 0. |
| 5 Contract | `api/openapi.yaml`, operation `startSession` | The response uses the schema `ScenarioPublic`, which has no answer-key field. The admin operations use another schema that has them. |
| 6 Code | `api/src/mappers/scenarioMapper.ts`, function `toScenarioPublic`; `api/src/mappers/sessionMapper.ts`, function `toSessionDto` | The mapper builds the public scenario field by field. A new column in the database can therefore never leak by accident: a field that is not named is not sent. |
| 7 Unit test | `api/src/mappers/sessionMapper.test.ts`: "contains no answer-key field in any scenario (AC-08.4)"; `api/src/routes/sessions.test.ts`: "returns no answer-key field in any scenario (AC-08.4, FR-31)" | The mapper and the route are tested without a database. |
| 8 Integration test | `api/test/integration/sessionStart.test.ts`: "TC-30 startSession response contains no answer key at any depth (AC-08.4)" | A real request through the whole API with a real PostgreSQL; the test searches the response at every depth. This is one of the three security cases of FR-78. |
| 9 End-to-end test | `e2e/tests/learner-journey.spec.ts` | In the browser no feedback is visible before the verdict is submitted. |
| 10 Result | Section 2.4 | All of these tests passed on 16 November 2026. |
| 11 Check | `node scripts/trace-check.mjs` | The line of FR-31 shows tests at all three levels and "FR tag: yes". |

The same path works for every row of section 3: story → FR → criterion → code file → test file → test run.

---

## 8 Open points for people

Nothing in this list can be done in the code alone.

| # | What | Who | When |
|---|---|---|---|
| 1 | Set `lint`, `test`, `build` and `docker` as required checks in the repository settings on GitHub and watch the first run (closes FR-72, NFR-37 and with FR-76 also NFR-01) | Ali Kaan Demiralp | Before the final submission |
| 2 | Update the file names in the test plan, section 9.2 and sections 10 and 11 (closes FR-76, TD-14) | Erol Yağız Gemalmaz | Before the final submission |
| 3 | Measure NFR-03 with k6, or name it as a known limitation in the submission document | Erol Yağız Gemalmaz, Product Owner | Before the Final quality gate |
| 4 | Run the usability evaluation and enter NFR-07 and NFR-08 here | Duhan Kaan Şenol | T-80 |
| 5 | Repeat the restart check of QM-16 with a learner account and a session (NFR-16) | Erol Yağız Gemalmaz | Before the release |
| 6 | Run the defect query of the test plan, section 13.4 (NFR-17) | Furkan Berkay Öztürk | T-89, release day |
| 7 | After each of these points: change the status in sections 3 to 5, run `node scripts/trace-check.mjs`, regenerate the PDF, and commit with the subject prefix `fix:` and the trailer `Task: T-79` | Duhan Kaan Şenol | As the points are closed |

---

## Revision history

| Version | Date | Author | Change |
|---|---|---|---|
| 1.0 | 2026-11-16 | Duhan Kaan Şenol | First version (task T-79): as-built trace of FR-01 … FR-85 and NFR-01 … NFR-37 on the code of 16 November 2026, list of the requirements that are not met, trace check script. |
| 1.1 | 2026-12-26 | Duhan Kaan Şenol | Wording of the code state and of the open points FR-72 and NFR-37 brought up to date; no status changed. |
