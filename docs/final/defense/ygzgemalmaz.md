# Personal defence notes: Erol Yağız Gemalmaz

QA / Test Automation, Team 16. [Contribution record](../../../CONTRIBUTIONS.md#erol-yağız-gemalmaz) and [final verification](../QA-Verification.md).

## Presentation and demo

**Slide 10, 65 seconds.** I turned acceptance criteria into checks at the layer where a failure is observable. For example, a learner must not see the answer before submitting a verdict. I checked the entire session response because a hidden field would still be visible in the browser. For the final verification I ran the API suite locally against PostgreSQL 16 and compared it with CI. Of 1,337 passing API tests, 648 were integration tests. One registration rate-limit case remained todo. The web suite had 342 passes.

**Slide 11, 45 seconds.** Ali implemented the CI and SonarQube setup. I verified the results. Vitest measured 98.82% API and 98.31% web line coverage. SonarQube measured 96.4% coverage and 1.3% duplication. The gate passed. I checked the SHA-1 finding in the seed code and compared it with the team's classification.

**Demo block 6, 50 seconds.** With the demo stack running and Chromium installed, run this from the repository root:

```sh
npm run e2e -w @phishguard/e2e -- --headed --project=chromium learner-journey
```

Show the verdict, feedback and history. If time runs out, open the [Playwright log](https://github.com/seng321-team16/phishguard-trainer/actions/runs/52101941297/job/161104812131). Distinguish that recorded run from today's demo. The team outline and demo script are in [T-83](https://github.com/seng321-team16/phishguard-trainer/pull/201).

## Task walkthrough

Paths below start at the repository root. In VS Code use Ctrl+P with the file and line, then F12 on a helper to inspect its definition.

### T-64: Test plan

I reviewed the acceptance criteria and OpenAPI errors in Sprint 1 and updated the tooling and verification matrix in Sprint 2 ([#31](https://github.com/seng321-team16/phishguard-trainer/pull/31), [#63](https://github.com/seng321-team16/phishguard-trainer/pull/63)).
The [test plan](../../qa/Test-Plan.md) connects requirements to test cases and evidence.
**How does the pyramid work?** Vitest isolates business rules, Supertest exercises the API with PostgreSQL, and Playwright checks complete browser journeys.
**How do we automate a security requirement?** TC-30 searches the session response for answer fields before the learner answers.

### How the story tests isolate data

The database suites use a disposable PostgreSQL service and separate schemas to prevent parallel files from clearing each other's records. See `api/test/integration/answers.test.ts:120` and `.github/workflows/ci.yml:40`. Without `TEST_DATABASE_URL`, database-dependent suites skip. Check skipped counts before interpreting a green run. Pure scoring and DOM tests need no database.

### T-04: Registration (PR #127)

**Which US-01 criteria?** TC-01 to TC-05 check a valid profile, duplicates, invalid input, Argon2id storage and absence of password data in responses.
Open `api/test/integration/register.test.ts:316` and compare it with line 340.
Checking storage and the HTTP response separately catches a correct hash that the API accidentally returns.

### T-07: Authentication (PR #129)

**Which US-02 criteria?** TC-06 to TC-09 check successful login, generic failures, invalid tokens and access to the caller's profile.
Open `api/test/integration/auth.test.ts:214`.
An unknown username and a wrong password must give the same 401 response so the error does not reveal which accounts exist.

### T-09: Roles and ownership (PR #141)

**Which US-03 criteria?** TC-11 to TC-14 cover admin restrictions, role claims, session ownership and private history.
Open `api/test/integration/authorization.test.ts:555`. Anna sends a verdict for Boris's session.
I check 403, unchanged session data and zero saved answers. A status check alone could miss a write before rejection.

### T-11: Login rate limiting (PR #131)

**Which US-04 criteria?** Five failures return 401. The sixth request in the window returns 429 with Retry-After.
Open `api/test/integration/rateLimit.test.ts:163`. A fixed clock makes the expected wait exactly 60 seconds.
The separate registration-limit case is a todo. I excluded it from passing totals.

### T-14: Input validation and XSS (PR #151)

**Which US-05 criteria?** Invalid input gets a structured error, internal details stay private and the browser displays scenario markup as text.
Open `api/test/integration/safety.test.ts:753` and `web/test/xss.test.tsx:152`.
I check that the content remains readable and that the DOM has no injected elements. Checking an alert alone would miss silent changes.

### T-21: Answer-key leakage (PR #133)

**Which US-08 criterion?** AC-08.4 forbids disclosure of the answer key when a session starts.
Open `api/test/integration/sessionStart.test.ts:234`. I require a nonempty session before scanning the whole response recursively.
An empty response could otherwise pass. The field allow-list also catches new properties outside the contract.

### T-26: Duplicate answers (PR #135)

**Which US-10 behaviour?** A second verdict must leave the original answer intact.
Open `api/test/integration/answers.test.ts:463`. The first submission succeeds, the repeat returns 409 and the stored answers match the snapshot.
This checks sequential retries. Simultaneous requests would need a separate concurrency test.

### T-28: Scoring (PR #139)

**Which US-11 criteria?** The tests cover the correct count, half-up rounding and unanswered items that block completion.
Open `api/src/services/scoringService.test.ts:38`. One correct answer out of eight gives 12.5%, rounded to 13.
The expected values come from a table independent of the calculation. A wrong answer counts as an answer.

### T-34: Admin scenarios (PR #137)

**Which US-14 criteria?** TC-54 to TC-60 check creation, reading, replacement, deletion, validation and audit events.
Open `api/test/integration/adminScenarios.test.ts:439`. Compare a successful change with a rejected request.
Each successful mutation must add one audit event. Rejected writes must leave the audit history unchanged.

### T-70: Sprint 3 coverage (PR #153)

**Which area was weakest?** The [Sprint 3 report](../../sprint-3/Unit-Test-and-Coverage-Report.md) measured API route files at 69% to 81% line coverage. Tests often supplied services directly, bypassing default database wiring.
At that time CI reported 93.70% API and 98.11% web line coverage.
The test job skipped 438 database-dependent tests then. The final workflow supplies PostgreSQL. I keep results tied to their code revision.

### T-74: Integration verification

**How do we check API operation coverage?** `api/test/integration/operationCoverage.test.ts` compares OpenAPI operation IDs with test tags and documented statuses. The [test report](../Integration-and-E2E-Test-Report.md) lists two known status gaps.
I reproduced the API totals locally with PostgreSQL and checked the 16 integration files against CI.
Ali added the CI integration work in #190. My verification is in [#206](https://github.com/seng321-team16/phishguard-trainer/pull/206).

### T-47: Browser verification

**What does E2E-01 prove?** In `e2e/tests/learner-journey.spec.ts:29` the learner registers, signs in and answers ten scenarios. Line 137 checks the history row and its score.
I verified 36 passing Chromium tests in CI. The team's separate multi-browser run passed 38.
Ali implemented the browser suite in #186 and #194. I checked the run evidence and reported the scope.

### T-50: Static analysis

**What did the quality gate check?** Sonar way judged new code. I also checked overall findings because a passing gate alone cannot explain an existing warning.
Ali configured analysis. I repeated the scan with both LCOV inputs and checked S4790 at `api/prisma/seed.ts:52`.
The seed uses SHA-1 for repeatable UUID v5 identifiers. The team classified that use as a false positive. See [Static analysis](../Static-Analysis.md) for the technical-debt assessment.

### T-43: Clean start

**How can we demonstrate a single-command start?** Follow the [deployment guide](../Deployment-Guide.md), configure the environment and run `docker compose up --build` on a fresh checkout.
Check database health, successful migration, API and web health, then test the learner flow.
Ali handled the clean-machine evidence. I distinguish my existing local setup from an independent clean-machine measurement.

### T-82: Optional difficulty filter

**How does the filter affect 422?** The API counts eligible scenarios after filtering. A request above the available count returns 422. An exact fit can return 201.
See `api/test/integration/sessionStart.test.ts` and [FR-84 and FR-85](../Requirements-Traceability.md).
The API supports filtering. The release UI has no difficulty selector. I make no implementation claim for this optional feature.

### T-88: Personal defence and contribution history

I linked my QA decisions to test files and separated team implementation from my own verification.
The [contribution log](../../../CONTRIBUTIONS.md) records Sprint 2, Sprint 3 and Final updates, including T-68-F in #206.
For a live question I show the input, the expected result and the failure the assertion would catch.

## Questions I may get

1. **Why use a real database?** A mock cannot prove that a rejected answer leaves PostgreSQL unchanged. See the ownership test in T-09.
2. **What does Chromium mean here?** Chromium is the browser. Playwright drives it. The E2E job in `.github/workflows/ci.yml` installs Chromium.
3. **Does high coverage guarantee correctness?** A test can execute a calculation without checking its result. The rounding table in T-28 supplies independent expected values.
4. **Why do coverage percentages differ?** Vitest reports lines separately for API and web. SonarQube uses its own scope and includes conditions in coverage. See `sonar-project.properties` and the QA verification note.
5. **What would I test next?** I would turn the registration-limit todo into a database-backed test once the team implements the requirement. The login limit already has a separate suite in T-11.
