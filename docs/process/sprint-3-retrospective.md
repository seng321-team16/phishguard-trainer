# Sprint 3 Retrospective

| Field | Value |
|---|---|
| Project | PhishGuard Trainer – a phishing-awareness simulator |
| Version | 0.1 (draft – prepared from the repository; items marked `TODO(SM)` are confirmed in the retrospective meeting) |
| Date | 2026-11-15 |
| Owner | Furkan Berkay Öztürk (`Areca0`) – Scrum Master |
| Team | SENG 321 – Team 16 |
| Sprint | 3 – deadline 14 December 2026 23:59, release tag `v0.3.0` |
| Related tasks | T-52-S3 (this document), T-52-S2 (Sprint 2 retrospective, source of the action items), T-70 (unit-test and coverage report), T-71 (MVP acceptance walkthrough), T-72 (Sprint 3 submission, reads this document), T-52-F (follows up the action items) |
| Related stories | Process; the 20 stories planned for Sprint 3 (US-01 … US-06, US-08 … US-15, US-17 … US-22) |

---

## 1 About this document

The retrospective follows the Sprint 1 workflow document ([`05-Repository-Workflow-and-Git-Flow.md`](../sprint-1/05-Repository-Workflow-and-Git-Flow.md), section 8) and has the same structure as the Sprint 2 retrospective ([`sprint-2-retrospective.md`](sprint-2-retrospective.md)). Two sections are new: the follow-up of the Sprint 2 action items (section 5) and the CI and coverage status (section 6).

**Status of this version.** The facts (tasks, points, owners, reviewers, test and coverage numbers) are taken from the task list, the commit history and the two Sprint 3 reports on 15 November 2026. The checks of section 6.1 were run again on that day for this document. The opinions in sections 7 and 8 are a **proposal of the SM based on these facts**. The team confirms, changes or removes them in the retrospective meeting; the meeting date and the participants are `TODO(SM)`.

| Meeting | Value |
|---|---|
| Date and form (call / asynchronous) | `TODO(SM)` |
| Participants | `TODO(SM)` |
| Facilitator | Furkan Berkay Öztürk |

---

## 2 Sprint goal

> **Working MVP with CI and at least 50 % unit-test coverage.**

Source: refined backlog ([`03-Refined-Product-Backlog.md`](../sprint-2/03-Refined-Product-Backlog.md), section 7.1). The course deliverables of the sprint are: a first working MVP demonstrating the core functionality; an automated CI pipeline with GitHub Actions; automated unit tests with at least 50 % coverage.

**Goal reached?** On 15 November the answer per deliverable is:

| Deliverable | State on 15 November | Evidence |
|---|---|---|
| Working MVP | Reached in the working repository. The core loop works on the Docker Compose stack; 75 of 78 Must criteria pass, 1 fails (documentation), 2 are open (GitHub settings and submission evidence). | [`MVP-Acceptance-Walkthrough.md`](../sprint-3/MVP-Acceptance-Walkthrough.md), section 1 |
| CI pipeline with GitHub Actions | Written, **not yet run on GitHub**. The workflow has five jobs (`lint`, `test`, `build`, `docker`, `audit`); every job was run locally. The first real run and the branch protection need the transfer to the official repository. | Section 6 |
| Unit tests with at least 50 % coverage | Reached locally: 96.38 % line coverage of the unit tests, gate active in both workspaces. The CI artefact is open. | [`Unit-Test-and-Coverage-Report.md`](../sprint-3/Unit-Test-and-Coverage-Report.md), section 4; section 6 |

Final answer at sprint close: `TODO(SM)`.

---

## 3 Planned and delivered

Status on 15 November 2026. *Delivered* means: the task has a commit with its `Task:` trailer. The SM updates the three open rows when the sprint is closed.

| Task | Title | Owner | Story | Planned | Status |
|---|---|---|---|---|---|
| T-13 | Implement the problem+json error handler | Ali Kaan Demiralp | US-05 | Yes | Delivered |
| T-12 | Validate requests and responses against the OpenAPI contract | Ali Kaan Demiralp | US-05 | Yes | Delivered |
| T-65 | Add the full domain schema (scenarios, sessions, answers, audit) | Ali Kaan Demiralp | US-08 | Yes | Delivered |
| T-15 | Write the 30 seed scenarios | Murat Yatağan | US-06 | Yes | Delivered |
| T-16 | Implement the seed script | Murat Yatağan | US-06 | Yes | Delivered |
| T-17 | Review the scenarios for fictional domains and realism | Furkan Berkay Öztürk | US-06 | Yes | Delivered |
| T-02 | Implement the register endpoint with Argon2id hashing | Ali Kaan Demiralp | US-01 | Yes | Delivered |
| T-05 | Implement login and token issuing | Ali Kaan Demiralp | US-02 | Yes | Delivered |
| T-08 | Implement role checks and ownership guard | Ali Kaan Demiralp | US-03 | Yes | Delivered |
| T-10 | Rate-limit the login endpoint | Ali Kaan Demiralp | US-04 | Yes | Delivered |
| T-40 | Bootstrap the first administrator from environment variables | Ali Kaan Demiralp | US-17 | Yes | Delivered |
| T-19 | Implement scenario selection logic | Ali Kaan Demiralp | US-08 | Yes | Delivered |
| T-20 | Implement the start-session endpoint without the answer key | Ali Kaan Demiralp | US-08 | Yes | Delivered |
| T-24 | Implement the submit-answer endpoint | Ali Kaan Demiralp | US-10 | Yes | Delivered |
| T-27 | Implement scoring and the complete-session endpoint | Ali Kaan Demiralp | US-11 | Yes | Delivered |
| T-30 | Implement the results history endpoint | Ali Kaan Demiralp | US-13 | Yes | Delivered |
| T-32 | Implement the admin scenario CRUD endpoints | Ali Kaan Demiralp | US-14 | Yes | Delivered |
| T-33 | Add audit fields and audit events | Ali Kaan Demiralp | US-14 | Yes | Delivered |
| T-69 | Build the web app shell (layout, routing, API client, auth context) | Duhan Kaan Şenol | US-09 | Yes | Delivered |
| T-03 | Build the registration form | Duhan Kaan Şenol | US-01 | Yes | Delivered |
| T-06 | Build the login form and token handling | Duhan Kaan Şenol | US-02 | Yes | Delivered |
| T-22 | Build the inbox scenario view | Duhan Kaan Şenol | US-09 | Yes | Delivered |
| T-23 | Make the training layout responsive | Duhan Kaan Şenol | US-09 | Yes | Delivered |
| T-25 | Build verdict controls and the feedback panel | Duhan Kaan Şenol | US-10 | Yes | Delivered |
| T-29 | Build the session summary screen | Duhan Kaan Şenol | US-12 | Yes | Delivered |
| T-31 | Build the score history view | Duhan Kaan Şenol | US-13 | Yes | Delivered |
| T-35 | Build the admin scenario table view | Furkan Berkay Öztürk | US-15 | Yes | Delivered |
| T-36 | Build the admin create/edit scenario form | Furkan Berkay Öztürk | US-15 | Yes | Delivered |
| T-37 | Implement delete confirmation | Furkan Berkay Öztürk | US-15 | Yes | Delivered |
| T-04 | Write registration unit and integration tests | Erol Yağız Gemalmaz | US-01 | Yes | Delivered |
| T-07 | Write authentication tests | Erol Yağız Gemalmaz | US-02 | Yes | Delivered |
| T-09 | Write role and IDOR tests | Erol Yağız Gemalmaz | US-03 | Yes | Delivered |
| T-11 | Write rate-limit tests | Erol Yağız Gemalmaz | US-04 | Yes | Delivered |
| T-14 | Write XSS escaping and validation tests | Erol Yağız Gemalmaz | US-05 | Yes | Delivered |
| T-21 | Write answer-key leakage test | Erol Yağız Gemalmaz | US-08 | Yes | Delivered |
| T-26 | Write duplicate-answer and ownership tests | Erol Yağız Gemalmaz | US-10 | Yes | Delivered |
| T-28 | Write scoring unit tests | Erol Yağız Gemalmaz | US-11 | Yes | Delivered |
| T-34 | Write admin CRUD tests | Erol Yağız Gemalmaz | US-14 | Yes | Delivered |
| T-44 | Write the GitHub Actions workflow (lint, test, build) | Ali Kaan Demiralp | US-19 | Yes | Delivered; first run on GitHub and branch protection open |
| T-45 | Add the 50 % coverage gate | Ali Kaan Demiralp | US-19 | Yes | Delivered |
| T-49 | Add dependency audit and licence report | Ali Kaan Demiralp | US-22 | Yes | Delivered |
| T-70 | Write the Sprint 3 unit-test and coverage report | Erol Yağız Gemalmaz | US-20 | Yes | Delivered; link to the CI run open (filled with T-72) |
| T-71 | MVP acceptance walkthrough against the refined backlog | Duhan Kaan Şenol | Process | Yes | Delivered; two criteria open (AC-19.2, AC-20.4) |
| T-52-S3 | Sprint 3 stand-up log and retrospective | Furkan Berkay Öztürk | Process | Yes | Delivered as draft (this document); `TODO(SM)` rows open |
| T-72 | Sprint 3 submission document | Furkan Berkay Öztürk | Process | Yes | Open – official repository, after all pull requests are merged |
| T-73 | Release v0.3.0 (MVP) | Ali Kaan Demiralp | Process | Yes | Open – after T-72 |
| T-68-S3 | Update own CONTRIBUTIONS.md section for Sprint 3 | Each member | Process | Yes | Open – after T-73 |

| Count | Value |
|---|---|
| Tasks planned | 47 |
| Tasks delivered on 15 November | 44 (94 %) |
| Tasks open | 3 (T-72, T-73, T-68-S3 – all in the official repository, all planned for the last days of the sprint) |
| Tasks added during the sprint | 0 |
| Tasks removed or moved to the Final sprint | 0 on 15 November; at sprint close: `TODO(SM)` |

Tasks per member (planned → delivered on 15 November; T-68-S3 is not counted, as in the backlog section 7.3):

| Member | Planned | Delivered | Open |
|---|---|---|---|
| Ali Kaan Demiralp | 19 | 18 | T-73 |
| Murat Yatağan | 2 | 2 | none |
| Furkan Berkay Öztürk | 6 | 5 (one as draft) | T-72 |
| Duhan Kaan Şenol | 9 | 9 | none |
| Erol Yağız Gemalmaz | 10 | 10 | none |
| **Total** | **46** | **44** | **2** |

---

## 4 Velocity

Only stories carry points (Fibonacci; one point is about half a working day). A story counts when the Product Owner accepts it at the Sprint 3 review. The acceptance has not taken place on 15 November, so the table gives the **proposal** of the acceptance walkthrough (T-71, section 3) and not the final velocity.

| Group | Stories | Points | State on 15 November |
|---|---|---|---|
| Must stories proposed as accepted | US-01 … US-06, US-08 … US-15, US-17, US-18 (16 stories) | 63 | Every Must criterion passed in the walkthrough. US-04 and US-13 are accepted without their Should and Could parts (AC-04.5, AC-13.5). |
| Must stories open | US-19, US-20 | 10 | US-19 waits for the branch protection (AC-19.2). US-20 waits for the corrected test plan (AC-20.3, DEV-03) and for the CI evidence in the submission (AC-20.4). Nothing in the code is missing. |
| Should stories, tasks committed | US-21, US-22 | 6 | T-48, T-44 and T-49 are committed. The stories were not part of the walkthrough; their acceptance against AC-21.x and AC-22.x is `TODO(SM)`. |
| **Planned** | **20 stories** | **79** | |

| Measure | Planned | Delivered | Note |
|---|---|---|---|
| Story points | 79 | 63 proposed on 15 November; up to 79 when the open points are closed | **Velocity of Sprint 3: `TODO(SM)`** – the number accepted by the Product Owner at the review. |
| Velocity of Sprint 2 (for comparison) | 2 | 2 | Document sprint; no basis for a comparison. |

**What this means for the Final sprint.** The Final sprint plans 8 points (US-16, US-23) and 23 tasks, plus 8 optional points (US-24, US-25). The 16 points of Sprint 3 that are open or not yet checked need no new code; they need the transfer, two GitHub settings, one document correction and the acceptance by the Product Owner. They should be closed before the release `v0.3.0` so that they are not carried into the Final sprint.

---

## 5 Follow-up of the Sprint 2 action items

Status of each action item of the Sprint 2 retrospective (section 6) on 15 November 2026, from the repository. The SM confirms each status at the first stand-up of Sprint 3 and updates it at sprint close.

| ID | Action | Owner | Due | Status on 15 November | Evidence | Next step |
|---|---|---|---|---|---|---|
| A-01 | Transfer a task and open its pull request on the day the task is committed. | Furkan Berkay Öztürk | From 25 November 2026 | **Open – not yet due; at risk.** The working repository cannot show the pull requests. All 43 Sprint 3 task commits are dated 15 November, so they will again reach the reviewers close together unless the transfer is spread. | Commit history; section 9.3 is `TODO(SM)` | Carried. Measure the 48-hour target on the Sprint 3 pull requests (section 9.3). |
| A-02 | Fill the stand-up log on the day of each stand-up; finish the `TODO(SM)` rows of the Sprint 2 log. | Furkan Berkay Öztürk | 22 November 2026 | **Open – not yet due.** `sprint-2-standups.md` still has 57 `TODO(SM)` marks, `sprint-2-retrospective.md` has 18. The Sprint 3 log is again pre-filled from the task list. | The two Sprint 2 files | Carried. Same rule for the Sprint 3 log. |
| A-03 | Build the Figma file and add the link to the UI document. | Duhan Kaan Şenol | 20 November 2026 | **Open – not yet due.** `FIGMA_LINK_TBD` is still in `04-UI-UX-Prototypes.md`. | UI document, Figma section; blocker B-01 | Carried as blocker B-01 in the Sprint 3 log. Needed for T-66. |
| A-04 | Start Sprint 3 with T-13, T-12 and T-65. | Ali Kaan Demiralp | First three days of Sprint 3 | **Done.** T-13, T-12 and T-65 are the first three Sprint 3 commits, in this order; the next API task (T-02) follows after them. | Commit history | Closed. |
| A-05 | Hold a scope check in the middle of Sprint 3. | Murat Yatağan | 4 December 2026 | **Open – not yet due.** No decision is recorded yet. From the repository no descoping is needed: all working-repository tasks are committed, US-21 and US-22 did not move. | Decision log (no new entry); stand-up log, section 3.3 | The Product Owner confirms the proposal in the stand-up log, section 3.3. |
| A-06 | Move the issues on the GitHub Projects board at every stand-up. | Furkan Berkay Öztürk | Every stand-up from 16 November 2026 | **Open – cannot be checked from the working repository.** `TODO(SM)`: state of the board. | Board of the official repository | Carried. The board update is the manual part of this task. |
| A-07 | Write each test task as soon as its endpoint task is committed. | Erol Yağız Gemalmaz | During Sprint 3 | **Met by its measure; the aim only partly.** No test task started later than two days after its dependency (all on the same day). But the nine test tasks were committed as one block after the last API and web task, not one by one after each endpoint. The endpoint tasks carried their own unit tests, so no code was committed untested. | Commit history; coverage report, section 3 | Closed. The same aim is kept for the Final sprint as A-13. |

| Summary | Count |
|---|---|
| Done or met | 2 (A-04, A-07) |
| Open, not yet due | 4 (A-01, A-02, A-03, A-05) |
| Open, cannot be checked from the repository | 1 (A-06) |

---

## 6 CI and coverage status

### 6.1 Status of each CI job

The workflow `.github/workflows/ci.yml` (T-44, T-45, T-49) runs on every pull request and on every push to `develop` and `main`. **It has not run on GitHub yet**, because the tasks are not transferred to the official repository. The table shows what each job does and the result of the same commands on the working copy (branch `develop`, commit `30842a3`, Node.js 24.16.0, Windows 11, 15 November 2026).

| Job | What it checks | Local result on 15 November | On GitHub |
|---|---|---|---|
| `lint` | ESLint, Prettier check, OpenAPI contract lint (Spectral) | **Pass.** ESLint: no finding. Prettier: all committed files pass. Spectral: no result with severity *error*. | Not run yet |
| `test` | Unit and integration tests with the coverage gate (line coverage ≥ 50 % in `api` and in `web`) | **Pass** (unit run, without the test database): 954 tests passed, 0 failed, 451 skipped because they need the database, 1 `todo`. Exit code 0, so the gate held. The full run with the database was not repeated today; it is reported by T-70: 1 405 of 1 405 passed. | Not run yet |
| `build` | TypeScript type check and the production builds | **Pass.** Type check of `api`, `web` and `contract` without errors; both builds end without errors. | Not run yet |
| `docker` | Builds the `api` and `web` images | Not repeated today. The images were built for the acceptance walkthrough (T-71) with `docker compose up --build` at commit `41b4427`. | Not run yet |
| `audit` | `npm audit` of the shipped dependencies (no high or critical advisory); licence check (no GPL or AGPL) | **Pass** for the audit: no high or critical advisory. Two **moderate** advisories are reported for `react-router` (below the gate; the fix is a major version change). The licence check was not repeated today (result of T-49). | Not run yet |

One local note: the Prettier check fails on a developer machine that still has the untracked file `api/scratch-t33.ts`. The file is not part of the repository, so the CI job is not affected.

### 6.2 Coverage

| Measure | Value | Source |
|---|---|---|
| Gate (D-07, NFR-29) | Line coverage of the unit tests ≥ 50 % in each workspace; `thresholds: { lines: 50 }` in the Vitest configuration of `api` and `web` | T-45 |
| `api`, unit tests only | **93.43 %** lines (569 of 609) | Run of 15 November for this document; same value as T-70 |
| `web`, unit tests only | **98.29 %** lines (920 of 936) | Run of 15 November for this document; same value as T-70 |
| `api` + `web`, unit tests only | **96.38 %** lines (1 489 of 1 545) – gate **passed** with a margin of 46 percentage points | Calculated from the two rows above |
| `api` + `web`, as the CI job counts it (with integration tests) | 96.57 % lines (1 492 of 1 545) | T-70, section 4.2 |
| Weakest area | Route files of the API (61 % to 81 % lines in the unit run): the lines that connect the routes to the real database | Run of 15 November; explained in T-70, section 7.2 |
| Coverage artefact of a CI run | Open – linked in the Sprint 3 submission (T-72) | T-70, section 9 |

### 6.3 How the team kept the checks green

1. **Local gate before every commit.** A task is committed only when lint, the tests and the build pass on the working copy. This is why 43 task commits could follow each other without a correction commit: the history of Sprint 3 contained no `fix:` commit until the fix of T-25 on 17 November (defect E2E-D01, `e0459c2`).
2. **Tests travel with the code.** Every task that adds code adds its unit tests in the same commit (conventions, testing rules). The QA test tasks add the integration and security tests on top. The coverage therefore never fell towards the 50 % line.
3. **The contract is checked by a machine.** Requests are validated against `api/openapi.yaml`, the web types are generated from it, and Spectral lints it in the `lint` job. A screen and an endpoint cannot drift apart without a failing check.
4. **The gate does not depend on the database.** The integration tests add only 3 lines of coverage; the unit tests alone carry the gate, so a missing test database cannot turn it red by accident.
5. **One task, one commit.** A failing check points at one small change.

**Limit of this statement.** "Green" means green on a developer machine. The proof on GitHub is still missing, and three points can turn the first real run red or weaken it:

| Risk | Effect | Action |
|---|---|---|
| The first run on GitHub was never watched; the branch protection is not set. | A red job would be seen only after the transfer; without required checks a red pull request can be merged. | A-08 |
| Node version: `.nvmrc`, `engines` and the Docker images say Node 20; the web test stack needs Node 22 or newer, so the `test` job is pinned to Node 24. | Tests and product run on different Node versions. | A-09 |
| Two moderate advisories in `react-router`. | Below the gate today; the gate turns red if they are raised to high. | Checked in T-76 (security hardening review) |

---

## 7 What went well, what to improve

Proposal of the SM from the repository facts. `TODO(SM)`: confirm each row with the team and add the points raised in the meeting.

### 7.1 What went well

| # | Observation | Evidence |
|---|---|---|
| W-1 | The whole MVP was committed long before the deadline: 44 of 47 tasks on 15 November. | Section 3. |
| W-2 | The order of action A-04 worked: error handling, validation and the domain schema came first, so the screens and tests did not wait for the API. | Section 5, A-04; commit order. |
| W-3 | Quality is far above the required level: 96.38 % line coverage against a gate of 50 %, 1 405 passing tests, no failing test. | Section 6.2; coverage report. |
| W-4 | The MVP was checked against every Must criterion on the running system, not only by tests. This found a security problem (DEV-01) that no test had found. | Acceptance walkthrough, sections 1 and 5. |
| W-5 | No scope was lost: the two Should stories that the backlog would drop first (US-21, US-22) are delivered. | Stand-up log, section 3.3. |
| W-6 | No correction commit was needed in Sprint 3 until the fix of T-25 on 17 November (defect E2E-D01). | Section 6.3, point 1. |

### 7.2 What to improve

| # | Observation | Evidence | Action |
|---|---|---|---|
| I-1 | Same as I-1 of Sprint 2: all task commits landed on one day. The stand-ups had no step-by-step progress to follow, and 46 reviews wait as one batch. | All Sprint 3 task commits are dated 15 November. | A-01 (carried) |
| I-2 | The pipeline is the main deliverable of the sprint, but it has never run where it counts. Two acceptance criteria (AC-19.2, AC-20.4) and two stories (10 points) are open only because of that. | Section 6.1; walkthrough, section 6. | A-08, A-12 |
| I-3 | Documents and code drifted apart: the test plan names 18 test files that do not exist under the planned name; AC-18.1 describes a start that the product refuses on purpose; Node 20 is documented while the tests need Node 24. | DEV-03, DEV-02; blocker B-03. | A-09, A-10 |
| I-4 | A secure default was missing: the API accepts the published placeholder `JWT_SECRET`. | DEV-01 (proposed severity High). | A-11 |
| I-5 | The findings of the walkthrough exist only in a document; they are not issues on the board yet. | Walkthrough, section 5. | A-14 |
| I-6 | Hand-made steps are again left to the end: Figma link, board, stand-up log, Sprint 2 `TODO(SM)` rows. | Section 5: A-02, A-03, A-06 open. | A-02, A-03, A-06 (carried) |
| I-7 | The load stayed uneven: one member owned 19 of 46 tasks and 50 of 79 points. The Final sprint is more even (6, 4, 4, 3 and 6 tasks). | Section 3; backlog sections 7.2 and 7.3. | No new action; checked again in T-52-F. |

---

## 8 Action items

Each action has exactly one owner. Carried actions keep their identifier; new actions continue the numbering. The SM reads the open actions at the first stand-up of the Final sprint and reports their result in the final retrospective (T-52-F).

### 8.1 Carried from Sprint 2

| ID | Action | Owner | Due | Measure of success | Status |
|---|---|---|---|---|---|
| A-01 | Transfer a task and open its pull request on the day the task is committed; spread the Sprint 3 transfers so that no reviewer gets all pull requests at once. | Furkan Berkay Öztürk | From 25 November 2026 | No pull request of Sprint 3 waits longer than 48 hours for its first review. | Open |
| A-02 | Fill the stand-up log on the day of each stand-up; finish the `TODO(SM)` rows of the Sprint 2 and Sprint 3 logs. | Furkan Berkay Öztürk | 22 November 2026 (Sprint 2 files); 14 December 2026 (Sprint 3 files) | No `TODO(SM)` left in the four process files. | Open |
| A-03 | Build the Figma file from the HTML screens and add the link to the UI document (T-54 follow-up). | Duhan Kaan Şenol | 20 November 2026 | `FIGMA_LINK_TBD` is gone; blocker B-01 closed. | Open |
| A-05 | Hold the scope check in the middle of Sprint 3 and record the decision. | Murat Yatağan | 4 December 2026 | Decision written in the stand-up log (section 3.3) or in the decision log. | Open |
| A-06 | Move the issues on the GitHub Projects board at every stand-up. | Furkan Berkay Öztürk | Every stand-up | The board columns agree with the task list at each stand-up. | Open |

### 8.2 New in Sprint 3

| ID | Action | Owner | Due | Measure of success | Status |
|---|---|---|---|---|---|
| A-08 | **Process change:** after the transfer of T-44, watch the first CI run on GitHub until all jobs are green, and set the required status checks on `develop` and `main`. | Ali Kaan Demiralp | Before T-72 | A green run of `lint`, `test`, `build`, `docker` and `audit` exists; the checks are required; AC-19.2 is *Pass*; blocker B-02 closed. | Open |
| A-09 | Decide one Node version for `.nvmrc`, `engines`, the Docker images, the CI jobs and ADR-0001, and apply it in a task of its own. | Ali Kaan Demiralp | Final sprint planning | The `test` job reads the version from `.nvmrc` again; blocker B-03 closed. | Open |
| A-10 | Correct the test plan to the real test file names and status (DEV-03), together with T-74. | Erol Yağız Gemalmaz | With T-74 | AC-20.3 is *Pass*; no test file named in the plan is missing. | Open |
| A-11 | Make the API refuse the placeholder `JWT_SECRET` at start-up, with a unit test (DEV-01), in T-76. | Ali Kaan Demiralp | Before the final demonstration; until then the demo `.env` has a real secret | The API does not start with a `change-me` secret; blocker B-04 closed. | Open |
| A-12 | Link the CI run, its coverage table and the `coverage` artefact in the Sprint 3 submission (T-72) and compare the totals with the coverage report. | Furkan Berkay Öztürk | With T-72 | Section 9 of the coverage report is filled; AC-20.4 is *Pass*. | Open |
| A-13 | Write each test of the Final sprint (T-74, T-47) against the task it tests as soon as that task is committed, not as one block at the end. | Erol Yağız Gemalmaz | During the Final sprint | No test task of the Final sprint starts later than two days after its dependency, and not all on the last day. | Open |
| A-14 | File the deviations DEV-01 … DEV-05 of the walkthrough as issues in the official repository and put them on the board. | Duhan Kaan Şenol | Before T-72 | Five issues exist, each with one assignee and a milestone. | Open |
| A-15 | Accept or reject each Sprint 3 story at the Sprint 3 review, including US-21 and US-22, and decide whether AC-04.5 and AC-13.5 enter the Final sprint. | Murat Yatağan | Sprint 3 review, before T-72 | Section 4 of this document has the final velocity; the decision on AC-04.5 and AC-13.5 is recorded. | Open |

---

## 9 Review statistics

Every pull request needs one approving review by another member (workflow document, section 3). The reviewer of a task is fixed by the rotation below.

### 9.1 Who reviews whom (planned, by task owner)

| Author (task owner) | Reviewer | Sprint 3 tasks to review | Tasks |
|---|---|---|---|
| Ali Kaan Demiralp | Erol Yağız Gemalmaz | 19 | T-13, T-12, T-65, T-02, T-05, T-08, T-10, T-40, T-19, T-20, T-24, T-27, T-30, T-32, T-33, T-44, T-45, T-49, T-73 |
| Murat Yatağan | Duhan Kaan Şenol | 2 | T-15, T-16 |
| Furkan Berkay Öztürk | Ali Kaan Demiralp | 6 | T-17, T-35, T-36, T-37, T-52-S3, T-72 |
| Duhan Kaan Şenol | Murat Yatağan | 9 | T-69, T-03, T-06, T-22, T-23, T-25, T-29, T-31, T-71 |
| Erol Yağız Gemalmaz | Furkan Berkay Öztürk | 10 | T-04, T-07, T-09, T-11, T-14, T-21, T-26, T-28, T-34, T-70 |
| **Total** | | **46** | |

The `CONTRIBUTIONS.md` updates (T-68-S3, one per member) are reviewed by the same rotation.

### 9.2 Review matrix (rows = author, columns = reviewer)

Planned number of task reviews. The real numbers of pull requests come from the official repository when the sprint is closed.

| Author ↓ / Reviewer → | Ali Kaan | Murat | Furkan Berkay | Duhan Kaan | Erol Yağız |
|---|---|---|---|---|---|
| Ali Kaan Demiralp | – | 0 | 0 | 0 | 19 |
| Murat Yatağan | 0 | – | 0 | 2 | 0 |
| Furkan Berkay Öztürk | 6 | 0 | – | 0 | 0 |
| Duhan Kaan Şenol | 0 | 9 | 0 | – | 0 |
| Erol Yağız Gemalmaz | 0 | 0 | 10 | 0 | – |
| **Reviews to give** | **6** | **9** | **10** | **2** | **19** |

The review load is as uneven as the task load: one member gives 19 of the 46 reviews. This is the reason why action A-01 asks to spread the transfers.

### 9.3 Actual numbers (official repository)

| Measure | Value |
|---|---|
| Pull requests opened / merged in Sprint 3 | `TODO(SM)` |
| Reviews given per member (Ali Kaan / Murat / Furkan Berkay / Duhan Kaan / Erol Yağız) | `TODO(SM)` |
| Reviews answered within 48 hours | `TODO(SM)` |
| Pull requests with changes requested | `TODO(SM)` |
| Longest wait for a first review | `TODO(SM)` |
| Pull requests merged with a red or missing CI run | `TODO(SM)` |

The numbers can be read with `gh pr list --state all --search "milestone:\"Sprint 3\"" --json number,author,reviews,createdAt,mergedAt,statusCheckRollup` in the official repository.

---

## 10 Before the sprint is closed

- [ ] The retrospective meeting was held; date and participants are in section 1.
- [ ] Every Sprint 2 action item in section 5 has its final status.
- [ ] Section 6.1 has the result of a real CI run on GitHub in its last column.
- [ ] Sections 7 and 8 are confirmed by the team; every action item still has exactly one owner.
- [ ] The three open rows of section 3, the velocity of section 4 and the table of section 9.3 are updated.
- [ ] No `TODO(SM)` is left; the version in the header is 1.0.
