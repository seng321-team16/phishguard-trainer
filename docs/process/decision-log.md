# Decision Log

| Field | Value |
|---|---|
| Project | PhishGuard Trainer – a phishing-awareness simulator |
| Version | 1.0 |
| Date | 2026-11-15 |
| Owner | Murat Yatağan (`myatagan`) – Product Owner |
| Team | SENG 321 – Team 16 |
| Related tasks | T-57 (this document), T-53 (SRS, Appendix A open issues), T-56 (non-functional requirements), T-58 (refined backlog, applies the wording), T-64 (test plan update) |
| Related stories | Process; the decisions affect US-01, US-02, US-04, US-06 … US-09, US-11, US-13, US-14, US-16, US-18 … US-21, US-23 … US-25 |

---

## 1 Purpose and rules

The Acceptance Criteria Testability Review (`docs/qa/Acceptance-Criteria-Review.md`) found acceptance criteria that two people could read in two ways. The SRS lists them as open issues `OI-01 … OI-19` (`docs/sprint-2/01-Software-Requirements-Specification.md`, Appendix A). This log answers every one of them, so that code and tests are written against one agreed rule and not against an assumption.

**Who decides.** The Product Owner (PO) decides, because the PO is accountable for the backlog and for accepting or rejecting work (Sprint 1 RACI; test plan section 11: "Product Owner approves requirement clarifications and acceptance decisions"). The other roles are **consulted**: they give the technical facts and a proposal, and the PO chooses. One accountable person keeps decisions fast and avoids two "final" answers.

| Short | Role | Member |
|---|---|---|
| PO | Product Owner | Murat Yatağan |
| LA | Lead Architect, DevOps | Ali Kaan Demiralp |
| QA | QA / Test Automation | Erol Yağız Gemalmaz |
| RE | Requirements & UX Engineer | Duhan Kaan Şenol |
| SM | Scrum Master | Furkan Berkay Öztürk |

**What "consulted" means here.** The consulted role is the role whose written proposal was the input for the decision: the QA review (QA), the architecture decision records and the API contract (LA), and the SRS and the NFR document (RE).

**Rules of the log.**

- Each decision has an identifier `D-xx`. Identifiers are never reused or renumbered.
- A decision is changed only by a new decision that names the one it replaces. The old row stays and its status becomes *Superseded by D-xx*.
- This log does not change other documents. The SRS wording and the open-issue statuses are updated in task T-58; the API contract is changed only in a task owned by the Lead Architect (section 5).
- If a decision and another document disagree, the decision wins until that document is updated.

---

## 2 Decision register

All decisions below have the status **Accepted**. Section 3 gives the exact rule of each decision with examples for the tests.

| ID | Question | Options considered | Decision | Rationale | Decided by | Consulted | Date | Affected stories | Closes |
|---|---|---|---|---|---|---|---|---|---|
| D-01 | Is logout a client action or does the server invalidate the token? How long is a token valid? | (a) Client discards the token; (b) server-side deny list; (c) server session with a cookie | (a) Logout = the client discards the token. No logout operation. Token lifetime 60 minutes (`expiresIn` = 3600). | Same as ADR-0003. No contract change, the API stays stateless, and the exposure is limited by the short lifetime. | PO | LA, QA | 2026-11-15 | US-02 | OI-02 |
| D-02 | Which attempt triggers the login limit, which window, and how are address and account combined? | Window: fixed or rolling. Key: IP only, username only, two independent limits, or IP + username together | Fixed 60-second window, one counter per IP + username pair, only failed attempts count, the 6th failed attempt gets 429 with `Retry-After`. | A fixed window is simple to implement and to test with a controlled clock. The pair key slows guessing on one account without locking out every user behind a shared address. | PO | LA, QA | 2026-11-15 | US-04 | OI-03 |
| D-03 | Which rounding rule applies to the score? | Round half up; round half to even; round down | Round half up to a whole number. | It is the rule people expect, and it never lowers a learner's score at .5. | PO | LA, QA | 2026-11-15 | US-11 | OI-07 |
| D-04 | What happens when a session is completed while scenarios are unanswered? | (a) Refuse with 409; (b) refuse with 422; (c) accept and count unanswered as wrong | (a) 409. The session stays open and no result is stored. | A score must describe a finished session. 409 is already defined for `completeSession`, so the contract's status codes do not change. | PO | LA, QA | 2026-11-15 | US-11 | OI-08 |
| D-05 | What are the rules for improving / flat / declining, and what is shown for the first session? | Compare with the previous session; with the average of all earlier sessions; use a tolerance band (for example ± 5 points) | Compare with the previous completed session of the same user. Higher = improving, lower = declining, equal = flat. First session = no trend. | Simplest rule that matches the backlog words "vs. previous". No threshold to argue about; every case has one expected result. | PO | RE, QA | 2026-11-15 | US-13 | OI-10 |
| D-06 | Which audit events are recorded, with which fields? | (a) Only audit columns on the scenario; (b) one audit event per change; (c) event with old and new values | (b) One audit event per create, update and delete with: actor, timestamp, action, scenarioId, changed fields (names only). | Audit columns alone lose the history and say nothing after a delete. Storing old and new values is more than the story asks. | PO | LA, QA | 2026-11-15 | US-14 | OI-11 |
| D-07 | Which coverage metric is used for the 50 % gate, and which checks are required? | Metric: line, statement or branch. Scope: per workspace or api + web together | Line coverage ≥ 50 % across `api` + `web`. Required checks: `lint`, `test`, `build`, `docker`. | Line coverage is the QA recommendation, the metric of NFR-29 and the one SonarQube reads from lcov. One number for the product is what the course asks for. | PO | QA, LA | 2026-11-15 | US-19, US-20 | OI-14 |
| D-08 | Which values make the static-analysis gate, what is in the report, and does a failed gate block the final submission? | (a) Report only, no gate; (b) SonarQube default gate; (c) the gate of the NFR document | (c) The gate of NFR-30 … NFR-33. Required for the Final release, reported in Sprint 3. | A report can exist while the quality is poor. The NFR values are already agreed and measurable in SonarQube Community. | PO | QA, LA | 2026-11-15 | US-23 | OI-17 |
| D-09 | What are the exact counts of the seed library? | "About 60 %" as a range; exact counts | Exactly 30 scenarios: 18 phishing and 12 legitimate, at least 8 of each difficulty. | Exact counts can be checked by a test. Eight per difficulty leaves a usable pool for the difficulty filter (US-25). | PO | QA | 2026-11-15 | US-06 | OI-04 |
| D-10 | Which viewports and browsers stand for "laptop and phone widths", and how is "not clickable" checked? | Viewports: many device sizes or one phone and one laptop size | Test viewports 390×844 and 1366×768; latest Chrome, Firefox and Edge; a scenario link is rendered without any anchor or click action. | Two fixed sizes keep the tests small and repeatable. They are the values of NFR-35 and NFR-36. | PO | RE, QA | 2026-11-15 | US-09 | OI-09 |
| D-11 | How is the average rounded, how are ties among the hardest scenarios broken, and what if fewer than five scenarios have answers? | Precision: integer or one decimal. Tie-breaker: title, identifier or creation time | Average score rounded to one decimal. Ties broken by scenario title, ascending. Fewer than five → return all that have answers. | One decimal shows small changes between sprints. The title is visible to the admin, so the order can be checked by eye. | PO | LA, QA | 2026-11-15 | US-16 | OI-12 |
| D-12 | What is a "clear reason" in a validation error, and how is it verified that passwords never leak? | (a) Free text in `detail`; (b) a list of fields; (c) a catalogue of error codes | (b) 400 problem details with an `errors[]` list of `field` and `message`. Tests assert the field names. Password leak check as in NFR-18. | A field name is stable and machine-testable; a message text is not. A code catalogue is too much for the MVP. | PO | LA, QA | 2026-11-15 | US-01, US-05 | OI-01 |
| D-13 | Which source is the canonical list of indicator codes, and what must each code have? | Canonical source: the API contract, the vocabulary document, or the code constants | The `IndicatorCode` enum of `api/openapi.yaml` is canonical. Every code has a unique, non-empty name and description, the same in the user interface and the API. | The contract is the single source of truth (C-03). A test compares the constants with the contract, so they cannot drift. | PO | LA, RE | 2026-11-15 | US-07 | OI-05 |
| D-14 | How is random selection made repeatable for tests, and to which pool does the 422 rule apply? | (a) A fixed seed in configuration; (b) an injectable random source; (c) statistical tests only | (b) The selection takes an injectable random source; tests pass a seeded one. The 422 rule applies to the pool that is left after the difficulty filter. | Tests become deterministic without a test switch in the running product. One rule covers the filtered and the unfiltered case. | PO | LA, QA | 2026-11-15 | US-08, US-25 | OI-06 |
| D-15 | When does the system count as started, and what is the longest acceptable start-up time? | Limit of 1, 3 or 5 minutes; with or without the image build | Started = all three services healthy and `GET /api/v1/health` answers 200 through port 8080. Limit 180 seconds, image build not counted. | The value of NFR-15. Build time depends on the network of the machine, so it is reported but not gated. | PO | LA, QA | 2026-11-15 | US-18 | OI-13 |
| D-16 | Which test tools, scope and evidence are required? | Tools of ADR-0001; other frameworks | Tools of ADR-0001. Evidence: CI test report, coverage artefact, and a trace from each security case to its test. | The stack is already decided; a second set of tools would only add work. The three pieces of evidence can be shown at each submission. | PO | QA, LA | 2026-11-15 | US-20 | OI-15 |
| D-17 | Which contract linter is used, and what is the pass rule? | Zero errors; zero errors and zero warnings | Spectral with the ruleset `.spectral.yaml`. Pass = zero errors. A warning does not fail the check but is fixed or explained in the pull request. | Already set up in T-48 (`npm run lint:api`). Failing on warnings would block work on style points. | PO | LA | 2026-11-15 | US-21 | OI-16 |
| D-18 | How does the password reset work with the stub (delivery, expiry, single use, invalid token)? | Stub: log file or local mailbox. Expiry: 15, 30 or 60 minutes | Local mailbox stub, single-use token valid for 30 minutes, the same answer for known and unknown accounts, an invalid, expired or used token gets 400. Could-have only. | Follows the usual recovery rules (ASVS V2.5) and sends no real email (C-06). The same answer for every address hides which accounts exist. | PO | LA, QA | 2026-11-15 | US-24 | OI-18 |
| D-19 | How does the difficulty filter behave (matching, invalid value, small pool)? | Small pool: 422, or fill up with other difficulties | Every returned scenario has the requested difficulty; an invalid value gets 400; a pool that is too small gets 422 and no session. Could-have only. | Filling up would break what the learner asked for. Same behaviour as the unfiltered case (D-14). | PO | QA, LA | 2026-11-15 | US-25 | OI-19 |

---

## 3 Decision details

The register gives the short form. This section gives the exact rule, so that a developer and a tester reach the same result.

### D-01 Logout and token lifetime (US-02)

- The API has no logout operation and keeps no token list. Logout is done by the user interface: it discards the token from memory and shows the login screen. No request is sent.
- The access token is valid for 60 minutes. The login response reports `expiresIn` = 3600.
- A token stays technically valid until it expires, also after logout. This is the accepted trade-off of ADR-0003 and is listed as an accepted gap in the NFR document (ASVS V3.3.1).
- Tests: after logout the user interface holds no token and a protected screen leads to the login screen; a request with an expired token gets 401 (use a controlled clock or a short lifetime in the test).

### D-02 Login rate limit (US-04)

- Counter key: client IP address together with the submitted username. There is one counter per pair, not two independent limits.
- Only failed logins (wrong credentials, 401) are counted. A successful login is not counted and does not reset the counter. An unknown username is counted like any other.
- Window: fixed, 60 seconds, starting with the first failed attempt of the key. When the window ends the counter starts again from zero.
- Limit: `LOGIN_RATE_LIMIT_PER_MINUTE` (default 5) failed attempts are answered normally with 401. The next attempt in the same window is answered with 429, and so is every further attempt for that key until the window ends.
- The 429 response is problem details and carries `Retry-After` in whole seconds: the time left in the window, from 1 to 60.

| Attempt in the window (same IP + username) | Result |
|---|---|
| Failed attempts 1 to 5 | 401 |
| 6th attempt | 429 with `Retry-After` |
| Any attempt after the 6th, before the window ends | 429 with `Retry-After` |
| Attempt with another username from the same address | Own counter, starts at 1 |
| First attempt after the window has ended | Counted as attempt 1 of a new window |

### D-03 Score rounding (US-11)

- Score = correct ÷ total × 100, rounded half up to a whole number from 0 to 100.
- To avoid floating-point surprises the score is calculated with whole numbers: `floor((200 × correct + total) ÷ (2 × total))`.

| Correct / total | Exact value | Score |
|---|---|---|
| 0 / 10 | 0 | 0 |
| 1 / 3 | 33.33… | 33 |
| 1 / 8 | 12.5 | 13 |
| 3 / 8 | 37.5 | 38 |
| 2 / 3 | 66.66… | 67 |
| 7 / 8 | 87.5 | 88 |
| 10 / 10 | 100 | 100 |

### D-04 Completing a session with unanswered scenarios (US-11)

- `completeSession` on a session in which at least one scenario has no answer is refused with 409 (problem details). The `detail` says that unanswered scenarios remain.
- Nothing is stored: the session stays open, has no completion time and no score, and does not appear in the history. The learner can answer the rest and complete it later.
- Order of the checks for `completeSession`: 404 (no such session), 403 (not the owner), 409 (already completed), 409 (unanswered scenarios).

### D-05 Trend (US-13)

- The trend of a completed session compares its score with the score of the completed session of the same user that comes directly before it in completion time.
- Higher score = *improving*; lower score = *declining*; equal score = *flat*. There is no tolerance band: a difference of one point counts.
- The first completed session of a user has no trend; nothing is shown for it.
- Open (not completed) sessions are ignored.

| Previous score | This score | Trend |
|---|---|---|
| none (first session) | 70 | no trend |
| 70 | 80 | improving |
| 80 | 80 | flat |
| 80 | 79 | declining |

### D-06 Audit event (US-14)

One audit event is written for every successful create, update and delete of a scenario, in the same data-store transaction as the change.

| Field | Content |
|---|---|
| actor | Identifier of the admin who made the change |
| timestamp | Time of the change, UTC |
| action | `create`, `update` or `delete` |
| scenarioId | Identifier of the scenario concerned (kept after the scenario is deleted) |
| changed fields | Names of the fields whose value changed. Create: every field that was set. Update: only the fields that differ from the stored value (an update that changes nothing writes an event with an empty list). Delete: empty list. |

- Field values (old or new) are not stored in the event.
- A rejected request (400, 403, 404) writes no event.
- Audit events cannot be changed or deleted through the application.

### D-07 Coverage metric and required checks (US-19, US-20)

- Metric: **line coverage** of the unit tests, at least 50 %, measured over `api` and `web` together. The value of each workspace is also reported. Statement and branch coverage are reported for information and have no gate.
- A threshold of 50 % lines in each of the two workspaces is an accepted way to enforce the gate, because it guarantees the combined value.
- Not counted: generated code (`packages/contract`), configuration files, type declaration files and the test files themselves. Security, scoring and validation modules must not be excluded.
- Required status checks for a pull request (branch protection): the CI jobs `lint` (ESLint, format check, contract lint), `test` (unit and integration tests with the coverage gate), `build` (type check and build) and `docker` (image build).

### D-08 Static-analysis gate (US-23)

| Measure | Threshold | NFR |
|---|---|---|
| Open issues of severity blocker or critical | 0 | NFR-30 |
| Duplicated lines | ≤ 3 % | NFR-31 |
| Maintainability rating | A | NFR-32 |
| Technical-debt ratio | ≤ 5 % | NFR-33 |

- Sprint 3: the first scan is run and the values are reported; they do not block the MVP.
- Final: the gate is required. The release `v1.0.0` is not tagged while the gate fails. A finding is either fixed or marked as a false positive in SonarQube with a written reason.
- The report contains at least: the gate result, the ratings, the numbers of bugs, vulnerabilities, code smells and security hotspots, coverage, duplication, and the technical-debt time and ratio.

### D-09 Seed library mix (US-06)

- Exactly 30 scenarios: 18 phishing (60 %) and 12 legitimate (40 %).
- At least 8 scenarios of each difficulty (`easy`, `medium`, `hard`); the remaining 6 are spread freely.
- A test on the seed data checks the three counts.

### D-10 Viewports, browsers and non-clickable links (US-09)

- Phone viewport: 390×844. Laptop viewport: 1366×768. "Works" means that every screen is usable without horizontal scrolling at both sizes.
- Browsers: the latest stable versions of Chrome, Firefox and Edge.
- "Not clickable": a scenario link is shown as text (its label and its real target). The rendered scenario contains no anchor element with a target and no click or keyboard action that leads anywhere. The test checks the rendered page for this.

### D-11 Statistics (US-16)

- Average score: the mean of the scores of all completed sessions, rounded half up to one decimal (for example 66.25 → 66.3). With no completed session the average is 0.
- Hardest scenarios: the scenarios with the lowest rate of correct verdicts, at most five. Only scenarios with at least one answer are ranked.
- Ties: scenarios with the same rate are ordered by scenario title (the `subject` field of the contract), ascending.
- Fewer than five scenarios with answers: all of them are returned. None: the list is empty.

### D-12 Validation errors and password leak check (US-01, US-05)

- A request that fails validation gets 400 with problem details that contain, besides `title` and `status`, a list `errors[]`. Each entry has `field` (the name or path of the invalid field) and `message` (plain text for people).
- Tests assert the status, the content type and the `field` values. They do not assert the message text.
- The message never repeats the submitted value of a password field.
- Password leak check: an integration test registers and logs in with a known test password and then searches every response body and the captured log for that password; the expected number of hits is 0 (NFR-18).

### D-13 Indicator vocabulary (US-07)

- Canonical list: the `IndicatorCode` enum in `api/openapi.yaml` (nine codes).
- Every code has one learner-facing name and one plain description. Both are non-empty, and no two codes share a name or a description.
- The user interface and the API use the same texts from one place in the code. A unit test compares that list with the enum of the contract.

### D-14 Repeatable selection and the 422 rule (US-08, US-25)

- The selection logic receives its random source as a parameter. The running system passes a normal random source; tests pass a seeded one, so the same seed gives the same scenarios. There is no test switch or seed setting in the deployed product.
- A session never contains the same scenario twice.
- The pool is the set of scenarios that can be selected: all scenarios that are not deleted and, when a difficulty is given, only those of that difficulty. When the pool is smaller than the requested number the answer is 422 and no session is created.

### D-15 Start-up (US-18)

- The system counts as started when the data store, the API and the web server are all reported healthy by their container health checks **and** `GET /api/v1/health` answers 200 through `http://localhost:8080`.
- Longest acceptable time: 180 seconds from the start command, on a clean machine (clean checkout, `.env` copied from `.env.example`, no containers, no data volume).
- Building or downloading the images is not part of the 180 seconds. It is timed and reported separately.

### D-16 Test tools, scope and evidence (US-20)

- Tools: those recorded in ADR-0001 – Vitest with Supertest for the API, Vitest with React Testing Library for the web application, Playwright for end-to-end tests, coverage with `@vitest/coverage-v8`.
- Scope: unit tests for scoring and validation; integration tests for authentication and the session flow; security tests for wrong role (403), login rate limit (429) and answer-key leakage at session start.
- Evidence for each submission: the test report of the CI run, the coverage artefact (lcov), and a table in the test plan that links each security case to its test file. The test plan is updated in task T-64.

### D-17 Contract lint (US-21)

- Linter: Spectral with the repository ruleset `.spectral.yaml`, run with `npm run lint:api` and in the CI job `lint`.
- Pass rule: zero results of severity *error*.
- Warnings do not fail the check. The author either fixes a warning or writes in the pull request why it stays.

### D-18 Password reset (US-24, Could)

- Built only after all Must work is done. The contract change (two operations: request a reset, set a new password) comes first and belongs to the Lead Architect.
- The reset message goes only to a local mailbox stub inside the stack. No real email leaves the system.
- A reset request gets the same answer whether or not the address belongs to an account.
- The reset token can be used once and is valid for 30 minutes. An invalid, expired or already used token gets 400 (problem details) and the password is not changed.
- The new password follows the same rules as at registration (12–128 characters).

### D-19 Difficulty filter (US-25, Could)

- Built only after all Must work is done; the contract already accepts the optional `difficulty`.
- When a difficulty is given, every scenario of the session has that difficulty.
- A value other than `easy`, `medium` or `hard` gets 400.
- When fewer scenarios of that difficulty exist than requested, the answer is 422 and no session is created (D-14). The session is never filled up with other difficulties.

---

## 4 Open issues closed by this log

Every open issue of the SRS Appendix A is answered by exactly one decision. The status in the SRS itself is changed to *Closed by D-xx* in task T-58.

| Open issue | Story | Subject | Closed by | Status |
|---|---|---|---|---|
| OI-01 | US-01 | "Clear reason" in validation errors; password leak check | D-12 | Closed |
| OI-02 | US-02 | Logout model and token lifetime | D-01 | Closed |
| OI-03 | US-04 | Rate-limit trigger, window and key | D-02 | Closed |
| OI-04 | US-06 | Exact seed counts | D-09 | Closed |
| OI-05 | US-07 | Canonical indicator list and descriptions | D-13 | Closed |
| OI-06 | US-08 | Repeatable random selection; pool for the 422 rule | D-14 | Closed |
| OI-07 | US-11 | Score rounding | D-03 | Closed |
| OI-08 | US-11 | Completion with unanswered scenarios | D-04 | Closed |
| OI-09 | US-09 | Viewports, browsers, "not clickable" | D-10 | Closed |
| OI-10 | US-13 | Trend rules and first session | D-05 | Closed |
| OI-11 | US-14 | Audit events and fields | D-06 | Closed |
| OI-12 | US-16 | Average precision, ties, fewer than five | D-11 | Closed |
| OI-13 | US-18 | Start-up readiness and time limit | D-15 | Closed |
| OI-14 | US-19 | Coverage metric and required checks | D-07 | Closed |
| OI-15 | US-20 | Test tools, scope and evidence | D-16 | Closed |
| OI-16 | US-21 | Contract linter and pass rule | D-17 | Closed |
| OI-17 | US-23 | Static-analysis report and gate | D-08 | Closed |
| OI-18 | US-24 | Password-reset details | D-18 | Closed |
| OI-19 | US-25 | Difficulty-filter details | D-19 | Closed |

Check: 19 open issues, 19 decisions, each open issue closed by one decision and each decision closing one open issue. The seven topics that the QA review asked to be decided before tests are written (logout and expiry, rate limit, rounding and incomplete completion, trend, audit event, coverage metric, static-analysis gate) are D-01 … D-08.

---

## 5 Follow-up actions

The decisions are applied by the owner of each affected document or component.

| Action | Decisions | Owner | Task |
|---|---|---|---|
| Rewrite the acceptance criteria of the affected stories; set the open issues in the SRS to *Closed by D-xx* and adjust the FR wording | D-01 … D-19 | RE | T-58 |
| NFR document: no value changes. D-02 settles the note on NFR-22 (the window is fixed); D-07, D-08, D-10 and D-15 confirm the proposals of its section 5.2 | D-02, D-07, D-08, D-10, D-15 | RE | T-58 (only if wording is touched) |
| Update the test plan: tools, evidence, security-case trace, coverage policy | D-07, D-16 | QA | T-64 |
| API contract, if the implementation needs it: document `errors[]` in the problem schema; audit fields on the admin scenario; a trend value in the history if the server supplies it; reset operations | D-05, D-06, D-12, D-18 | LA | T-12, T-13, T-30, T-33, T-81 |
| Implement and test the rules | D-01 … D-06, D-09, D-11 … D-14 | LA, PO, QA | T-05, T-10, T-11, T-15, T-19, T-27, T-28, T-30, T-33, T-38 |
| CI checks, coverage gate, static-analysis scan | D-07, D-08, D-17 | LA, QA | T-44, T-45, T-50, T-75 |

### Decisions that change how tests are written

- **D-02** – the rate-limit test needs a controlled clock (or a short window from configuration), must check the 5th and the 6th failed attempt separately, and must show that another username has its own counter.
- **D-03 and D-04** – the scoring tests use a fixed rounding table with the .5 cases, and the completion test must expect 409 for an incomplete session instead of a score.
- **D-14** – selection tests pass a seeded random source and compare exact results, instead of repeating a random call and hoping.
- **D-12** – validation tests assert field names in `errors[]`, never message texts.

---

## Revision history

| Version | Date | Author | Change |
|---|---|---|---|
| 1.0 | 2026-11-15 | Murat Yatağan | First version: decisions D-01 … D-19, closing OI-01 … OI-19 (task T-57). |
