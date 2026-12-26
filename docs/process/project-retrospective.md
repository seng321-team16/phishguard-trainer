# Project Retrospective

| Field | Value |
|---|---|
| Project | PhishGuard Trainer – a phishing-awareness simulator |
| Version | 0.1 (draft – prepared from the repository; items marked `TODO(SM)` are confirmed in the retrospective meeting) |
| Date | 2026-11-17 |
| Owner | Furkan Berkay Öztürk (`Areca0`) – Scrum Master |
| Team | SENG 321 – Team 16 |
| Scope | The whole project: Sprint 1 (`v0.1.0`), Sprint 2 (`v0.2.0`), Sprint 3 (`v0.3.0`) and the Final sprint (deadline 27 December 2026 23:59, release tag `v1.0.0`) |
| Related tasks | T-52-F (this document and the [Final stand-up log](final-standups.md)), T-52-S2 and T-52-S3 (sprint retrospectives, source of the action items), T-71 (acceptance walkthrough), T-74 … T-80 (Final reports), T-83 (defence outline), T-89 (final submission, reads this document) |
| Related stories | Process; all 25 stories of the refined backlog (US-01 … US-25) |

---

## 1 About this document

This is the last retrospective of the project. It follows the Sprint 1 workflow document ([`05-Repository-Workflow-and-Git-Flow.md`](../sprint-1/05-Repository-Workflow-and-Git-Flow.md), section 8) and the two sprint retrospectives ([`sprint-2-retrospective.md`](sprint-2-retrospective.md), [`sprint-3-retrospective.md`](sprint-3-retrospective.md)). It looks at the Final sprint and at the project as a whole and answers four questions:

1. How much did the team plan and deliver in each sprint (sections 3 and 4)?
2. What happened to every earlier action item (section 5)?
3. What went well, what would we do differently, and how did the process change (sections 6 and 7)?
4. How were the reviews spread over the members (section 9)?

**Status of this version.** The facts (tasks, points, owners, reviewers, dates, test and quality numbers) are taken from the task list, the commit history of the working repository and the Final reports on 17 November 2026. The opinions in sections 6, 7 and 8 are a **proposal of the SM based on these facts**. The team confirms, changes or removes them in the retrospective meeting; the meeting date and the participants are `TODO(SM)`.

**Limit of this version.** It is written 40 days before the Final deadline, before any task was transferred to the official repository. Pull requests, reviews, CI runs on GitHub, the project board and the acceptance decisions of the Product Owner do not exist in the working repository. Every such value is `TODO(SM)` and not an estimate.

| Meeting | Value |
|---|---|
| Date and form (call / asynchronous) | `TODO(SM)` |
| Participants | `TODO(SM)` |
| Facilitator | Furkan Berkay Öztürk |

---

## 2 Goals and results per sprint

| Sprint | Deadline | Goal | State on 17 November 2026 |
|---|---|---|---|
| Sprint 1 | Closed, release `v0.1.0` (5 November 2026) | Project proposal, vision and boundary, roles, workflow, initial backlog | Reached. Not part of this retrospective; no action item came from it. |
| Sprint 2 | 24 November 2026 | Documents and skeleton | Every document and skeleton task is committed. Open: the Figma file and link (B-01), the submission and the release in the official repository. |
| Sprint 3 | 14 December 2026 | Working MVP with CI and at least 50 % unit-test coverage | MVP and coverage reached in the working repository. The CI pipeline is written and passes locally, but has **not run on GitHub** (B-02). Open: submission and release. |
| Final | 27 December 2026 | Statistics, integration and end-to-end test reports, SonarQube gate, security hardening, clean-machine check, demo | See the table below. |

Final sprint, per course deliverable:

| Deliverable | State on 17 November 2026 | Evidence |
|---|---|---|
| Fully functional product started with a single `docker compose` command | Reached in the working repository. On a machine without the repository and without images the stack was healthy in about 20 s (limit 180 s). 66 of 68 Must requirements are met; the 2 others are partly met and miss no product code (FR-72: required checks on GitHub; FR-76: test plan table). | [Clean-Machine Verification](../final/Clean-Machine-Verification.md); [Deployment Guide](../final/Deployment-Guide.md); [Requirements Traceability](../final/Requirements-Traceability.md), section 1 |
| Automated integration and end-to-end test reports | Reached. 1 645 unit, component and integration tests passed, 0 failed. 29 end-to-end tests: 29 passed, no expected failure (defect E2E-D01, Low, was fixed on 17 November). Every one of the 14 API operations has a success and an error test. Not measured: response time under load (NFR-03). | [Integration Test Report](../final/Integration-Test-Report.md); [E2E Test Report](../final/E2E-Test-Report.md) |
| SonarQube static analysis and technical-debt reports | Reached. The first scan failed the gate (1 blocker, 1 critical issue); after the fixes the gate passed with 0 open issues. The scan is run by hand and is repeated before the tag. | [SonarQube Report](../final/SonarQube-Report.md); [Technical-Debt Report](../final/Technical-Debt-Report.md) |
| Live demonstration and architectural defence | Prepared, **not rehearsed**. Demo script, defence outline, five personal notes and the as-built architecture exist. Timings are planned values; the fallback video does not exist. | [Demo Script](../final/Demo-Script.md); [Defence Outline](../final/Defense-Outline.md); [Architecture As-Built](../final/Architecture-As-Built.md) |

Two more results of the Final sprint that are not course deliverables: the security review (38 of 38 applicable ASVS Level 1 items pass, 7 of them after a fix; [Security Review](../final/Security-Review.md)) and the usability evaluation, which has its method and material but **no participant and no result** yet ([Usability Evaluation](../final/Usability-Evaluation.md)).

Final answer at project close: `TODO(SM)`.

---

## 3 Planned and delivered

*Delivered* means: the task has a commit with its `Task:` trailer in the working repository.

### 3.1 Tasks per sprint

| Sprint | Planned | Delivered on 17 November | Open | Added | Removed |
|---|---|---|---|---|---|
| Sprint 2 | 20 | 17 (85 %) | 3 – T-66, T-67, T-68-S2 (official repository) | 0 | 0 |
| Sprint 3 | 47 | 44 (94 %) | 3 – T-72, T-73, T-68-S3 (official repository) | 0 | 0 |
| Final | 24 (22 + 2 optional) | 19 (79 %; 86 % of the 22) | 3 – T-89, T-90, T-68-F (official repository); 2 optional not started – T-81, T-82 | 0 | 0 on 17 November; decision on the optional tasks: `TODO(SM)` |
| **Total** | **91** | **80 (88 %)** | **9 in the official repository, 2 optional** | **0** | |

All nine open non-optional tasks are submission documents, releases and `CONTRIBUTIONS.md` updates. They can only be done in the official repository after the transfer. No task that runs in the working repository is open, except the two optional ones.

### 3.2 Final sprint tasks

| Task | Title | Owner | Story | Status |
|---|---|---|---|---|
| T-38 | Implement the statistics query and endpoint | Murat Yatağan | US-16 | Delivered |
| T-39 | Build the statistics view | Murat Yatağan | US-16 | Delivered |
| T-74 | Complete the integration test suite and write the integration test report | Erol Yağız Gemalmaz | US-20 | Delivered; the k6 load test of the test plan was not in the file list and was not written |
| T-47 | Write end-to-end tests and the E2E report | Erol Yağız Gemalmaz | US-20 | Delivered; the job `e2e` has not run on GitHub |
| T-50 | Set up the SonarQube scan and produce the report | Erol Yağız Gemalmaz | US-23 | Delivered; the report describes the first scan (gate failed) |
| T-75 | Fix SonarQube findings and write the technical-debt report | Ali Kaan Demiralp | US-23 | Delivered; gate passed |
| T-76 | Security hardening review (OWASP ASVS L1) | Ali Kaan Demiralp | Process | Delivered |
| T-43 | Verify start-up on a clean machine | Erol Yağız Gemalmaz | US-18 | Delivered; repeat on the demo laptop from the official repository is open |
| T-77 | Write the deployment and run guide | Ali Kaan Demiralp | US-18 | Delivered; no public deployment (optional part, team decision open) |
| T-78 | Update architecture documents to as-built | Ali Kaan Demiralp | Process | Delivered |
| T-79 | Write the as-built requirements traceability matrix | Duhan Kaan Şenol | Process | Delivered |
| T-80 | Run a small usability evaluation | Duhan Kaan Şenol | Process | Delivered as draft **without results**; the sessions are a manual step |
| T-81 | (Could) Forgot-password flow with local email stub | Murat Yatağan | US-24 | Optional – not started |
| T-82 | (Could) Difficulty filter at session start | Erol Yağız Gemalmaz | US-25 | Optional – not started |
| T-83 | Demo script and defence presentation outline | Furkan Berkay Öztürk | Process | Delivered; rehearsal and fallback video open |
| T-84 … T-88 | Personal defence notes (one per member) | Each member | Process | Delivered (5 tasks) |
| T-52-F | Final stand-up log and project retrospective | Furkan Berkay Öztürk | Process | Delivered as draft (this document); `TODO(SM)` rows open |
| T-89 | Final submission document | Furkan Berkay Öztürk | Process | Open – official repository, after all pull requests are merged |
| T-90 | Release v1.0.0 (Final) | Ali Kaan Demiralp | Process | Open – after T-89 |
| T-68-F | Update own CONTRIBUTIONS.md section for the final release | Each member | Process | Open – after T-90 |

### 3.3 Tasks per member, whole project

Planned → delivered on 17 November. The `CONTRIBUTIONS.md` updates (T-68) are not counted, as in the backlog (section 7.3).

| Member | Sprint 2 | Sprint 3 | Final | Total | Share of all planned tasks | Open |
|---|---|---|---|---|---|---|
| Ali Kaan Demiralp | 9 → 8 | 19 → 18 | 6 → 5 | 34 → 31 | 39 % | T-67, T-73, T-90 (releases) |
| Murat Yatağan | 2 → 2 | 2 → 2 | 4 → 3 | 8 → 7 | 9 % | T-81 (optional) |
| Furkan Berkay Öztürk | 2 → 1 | 6 → 5 | 4 → 3 | 12 → 9 | 14 % | T-66, T-72, T-89 (submissions) |
| Duhan Kaan Şenol | 5 → 5 | 9 → 9 | 3 → 3 | 17 → 17 | 19 % | none (manual parts of T-54 and T-80) |
| Erol Yağız Gemalmaz | 1 → 1 | 10 → 10 | 6 → 5 | 17 → 16 | 19 % | T-82 (optional) |
| **Total** | **19 → 17** | **46 → 44** | **23 → 19** | **88 → 80** | **100 %** | **8** |

Three of the delivered tasks of the Scrum Master are drafts (T-52-S2, T-52-S3, T-52-F), and one delivered task of Duhan Kaan Şenol is a draft without results (T-80).

The load became more even over time: the largest share of one member was 9 of 19 tasks in Sprint 2 (47 %), 19 of 46 in Sprint 3 (41 %) and 6 of 23 in the Final sprint (26 %).

---

## 4 Velocity per sprint

Only stories carry points (Fibonacci; one point is about half a working day). A story counts in the sprint in which it is planned to be accepted, and only when the Product Owner accepts it. **No acceptance is recorded yet**, so the column *Proposed* gives what the repository supports, and the final velocity is `TODO(SM)` in every row.

| Sprint | Stories planned | Points planned | Points proposed as delivered (17 November) | Points open | Final velocity (accepted by the Product Owner) |
|---|---|---|---|---|---|
| Sprint 1 | none (planning sprint) | – | – | – | – |
| Sprint 2 | US-07 | 2 | 2 | 0 | `TODO(SM)` |
| Sprint 3 | US-01 … US-06, US-08 … US-15, US-17 … US-22 (20 stories) | 79 | 63 (16 Must stories, all Must criteria passed in the walkthrough T-71) | 16: US-19 and US-20 (10 points) wait for GitHub settings, the CI evidence and the test plan; US-21 and US-22 (6 points) are committed but were not checked against their criteria | `TODO(SM)` |
| Final | US-16, US-23 | 8 | 8 – US-16 (5): T-38 and T-39 committed, FR-65 … FR-67 met; US-23 (3): T-50 and T-75 committed, quality gate passed | 0 | `TODO(SM)` |
| **Must and Should total** | **23 stories** | **89** | **73 (82 %)** | **16** | `TODO(SM)` |
| Final (optional) | US-24, US-25 (Could) | 8 | 0 – not started | 8 – not planned for `v1.0.0` (proposal, stand-up log section 3.3) | `TODO(SM)` |
| **Backlog total** | **25 stories** | **97** | **73 (75 %)** | **24** | |

What the numbers say, and what they do not say:

1. **The velocity is very uneven by design: 2, 79 and 8 points.** The course asks for documents in Sprint 2, for the whole MVP in Sprint 3 and for quality reports in the Final sprint. Document and report tasks carry no points. An average velocity (about 30 points) would describe no real sprint, so the team planned with task counts and the dependency order (Sprint 2 retrospective, section 4).
2. **The 16 open points of Sprint 3 need no new product code.** They need the transfer, the first CI run on GitHub with required checks, the corrected test plan and the acceptance by the Product Owner (actions A-08, A-10, A-12, A-15).
3. **Points did not follow the calendar.** All 79 task commits of the three sprints are dated 15 to 17 November 2026: 17 for Sprint 2, 44 for Sprint 3 and 18 for the Final sprint (15 November, 16 November and the first minutes of 17 November). The work of all three sprints was committed before the Sprint 2 deadline. "Velocity per sprint" here means "points of the stories planned for that sprint", not "points earned in those calendar weeks".
4. **Task counts show the work better than points:** 17 of 20, 44 of 47 and 19 of 24 tasks (section 3.1).

---

## 5 Follow-up of all earlier action items

Status of every action item of the Sprint 2 retrospective (A-01 … A-07) and of the Sprint 3 retrospective (A-08 … A-15) on 17 November 2026, from the repository. An item is either **closed** or **carried with its reason**. Carried items keep their identifier and appear again in section 8.

| ID | Action | Owner | Due | Status on 17 November | Evidence | Closed, or carried with reason |
|---|---|---|---|---|---|---|
| A-01 | Transfer a task and open its pull request on the day the task is committed; spread the transfers. | Furkan Berkay Öztürk | From 25 November 2026 | **Open – not yet due; at risk.** No task is transferred, so no pull request exists. All 79 task commits lie within three days and will reach the reviewers close together. | Commit history; section 9.4 is `TODO(SM)` | **Carried.** Reason: it can only be done and measured in the official repository. The rule changes from "on the day of the commit" to "in dependency order, a few per day and per reviewer" (section 8). |
| A-02 | Fill the stand-up log on the day of each stand-up; finish the `TODO(SM)` rows of the earlier logs. | Furkan Berkay Öztürk | 22 November 2026 (Sprint 2 files); 14 December 2026 (Sprint 3 files) | **Open – not yet due.** The four earlier process files hold 160 `TODO(SM)` marks on 84 lines (57, 18, 61 and 24 marks). The Final log is again pre-filled from the task list. | The four files; [`final-standups.md`](final-standups.md) | **Carried.** Reason: the missing values are what members said and decided; only the SM can enter them. |
| A-03 | Build the Figma file and add the link to the UI document. | Duhan Kaan Şenol | 20 November 2026 | **Open – not yet due.** `FIGMA_LINK_TBD` is still in [`04-UI-UX-Prototypes.md`](../sprint-2/04-UI-UX-Prototypes.md). | UI document; blocker B-01 | **Carried.** Reason: the file is built by hand in Figma. It blocks the Sprint 2 submission (T-66). |
| A-04 | Start Sprint 3 with T-13, T-12 and T-65. | Ali Kaan Demiralp | First three days of Sprint 3 | **Done** (Sprint 3 retrospective). | First three Sprint 3 commits | **Closed.** |
| A-05 | Hold a scope check in the middle of Sprint 3 and record the decision. | Murat Yatağan | 4 December 2026 | **Open – not yet due.** No decision is recorded. The facts leave nothing to descope: all Sprint 3 tasks of the working repository are committed. | Sprint 3 stand-up log, section 3.3; decision log (no new entry) | **Carried.** Reason: the written decision of the Product Owner is missing. It is extended by the check of the optional stories ([`final-standups.md`](final-standups.md), section 3.3). |
| A-06 | Move the issues on the GitHub Projects board at every stand-up. | Furkan Berkay Öztürk | Every stand-up | **Open – cannot be checked from the working repository.** `TODO(SM)`: state of the board. | Board of the official repository | **Carried.** Reason: the board update is the manual part of this task (T-52-F). |
| A-07 | Write each test task as soon as its endpoint task is committed. | Erol Yağız Gemalmaz | During Sprint 3 | **Met by its measure** (Sprint 3 retrospective); the aim only partly, because the nine test tasks came as one block. | Commit history | **Closed** in Sprint 3; the aim continued as A-13. |
| A-08 | Watch the first CI run on GitHub until all jobs are green; set the required status checks on `develop` and `main`. | Ali Kaan Demiralp | Before T-72 | **Open.** The workflow has never run on GitHub. It grew in the Final sprint: integration run with a JUnit report (T-74) and the job `e2e` (T-47). Requirement FR-72 is "partly met" for this reason. | [Requirements Traceability](../final/Requirements-Traceability.md), section 1; blocker B-02 | **Carried.** Reason: needs the transfer of T-44. The measure now includes the job `e2e`. |
| A-09 | Decide one Node version for `.nvmrc`, `engines`, the Docker images, the CI jobs and ADR-0001. | Ali Kaan Demiralp | Final sprint planning | **Decided, with another result than the measure asked for.** [ADR-0007](../adr/0007-node-versions-for-product-and-test-tooling.md) keeps two versions on purpose for `v1.0.0`: Node 20 for the product, Node 24 for the jobs `test` and `e2e`. The job `test` does **not** read `.nvmrc` again. | ADR-0007 (commit `feb22f4`, T-78); `.github/workflows/ci.yml` | **Closed** as a written decision; blocker B-03 closed. The cost is named in the ADR: unit and integration tests do not run on the Node version of the product. Moving the product to Node 24 is planned for after `v1.0.0` and is not an action of this project. |
| A-10 | Correct the test plan to the real test file names and status (DEV-03), together with T-74. | Erol Yağız Gemalmaz | With T-74 | **Open – missed.** T-74 is committed, but `docs/qa/Test-Plan.md` was not in its file list and still names the planned files (for example `rbac-idor.test.ts`). The full table of planned and real names exists in the integration test report (IT-03). FR-76 is "partly met"; debt item TD-14. | [Integration Test Report](../final/Integration-Test-Report.md), section 7; [Technical-Debt Report](../final/Technical-Debt-Report.md), TD-14 | **Carried.** Reason: no Final task owned the test plan. It is corrected as a `fix:` commit of T-64 (owner of the plan). |
| A-11 | Make the API refuse the placeholder `JWT_SECRET` at start-up, with a unit test (DEV-01). | Ali Kaan Demiralp | Before the final demonstration | **Done.** The API does not start when the secret is missing, shorter than 32 characters or starts with `change-me`; a forged admin token gets 401. | Commit `d0dd7e1` (T-76); [Security Review](../final/Security-Review.md), finding F-01; ADR-0006 | **Closed**; blocker B-04 closed. |
| A-12 | Link the CI run, its coverage table and the `coverage` artefact in the Sprint 3 submission (T-72). | Furkan Berkay Öztürk | With T-72 | **Open – not yet due.** T-72 is not written; no CI run exists. | Coverage report, section 9 | **Carried.** Reason: depends on A-08 and on T-72. |
| A-13 | Write each test of the Final sprint (T-74, T-47) as soon as the task it tests is committed, not as one block at the end. | Erol Yağız Gemalmaz | During the Final sprint | **Met.** T-74 follows its last dependency T-38 by less than eight hours, T-47 follows T-39 by less than one hour. They are the third and fourth of the 18 Final commits, so the later reports could quote their results. | Commit history (`3514051`, `952ab12`, `24d235e`, `c1f9c53`) | **Closed.** |
| A-14 | File the deviations DEV-01 … DEV-05 as issues in the official repository and put them on the board. | Duhan Kaan Şenol | Before T-72 | **Open – cannot be checked from the working repository.** The state of the deviations changed: DEV-01 fixed (T-76); DEV-02 recorded as intended behaviour (traceability matrix); DEV-03 open (A-10); DEV-04 accepted for the release (security review, O-01); DEV-05 not planned for release 1. | [Requirements Traceability](../final/Requirements-Traceability.md), section 5; [Security Review](../final/Security-Review.md), section 6 | **Carried.** Reason: issues exist only in the official repository. It now includes the findings of the Final reports (IT-01, IT-04, IT-05, E2E-D01). |
| A-15 | Accept or reject each Sprint 3 story at the Sprint 3 review; decide on AC-04.5 and AC-13.5. | Murat Yatağan | Sprint 3 review, before T-72 | **Open – not yet due.** No acceptance is recorded. For AC-04.5 the security review proposes "not built, accepted for the release"; AC-13.5 (history chart) is not built. Both proposals were written without the Product Owner. | Section 4; [Security Review](../final/Security-Review.md), O-01 | **Carried.** Reason: only the Product Owner can accept. It is extended by US-16 and US-23. |

| Summary | Count | Items |
|---|---|---|
| Closed | 5 | A-04, A-07, A-09, A-11, A-13 |
| Carried with reason | 10 | A-01, A-02, A-03, A-05, A-06, A-08, A-10, A-12, A-14, A-15 |
| Dropped without a record | 0 | |

Eight of the ten carried items wait for a person or for the official repository and are not yet due. One is due and missed (A-10), and one is still at risk (A-01).

---

## 6 What went well, what we would do differently

Proposal of the SM from the repository facts. `TODO(SM)`: confirm each row with the team and add the points raised in the meeting.

### 6.1 What went well in the Final sprint and in the project

| # | Observation | Evidence |
|---|---|---|
| W-1 | Nothing planned was dropped. All Must and Should tasks of the three sprints that run in the working repository are committed; no task was added or removed. | Section 3.1. |
| W-2 | The quality reports found real problems, and the problems were fixed in the same sprint. The first SonarQube scan failed the gate and passed after four fixes. The security review fixed 7 items. | T-50 → T-75; T-76. |
| W-3 | The most serious finding of the project (DEV-01, a public example signing key was accepted) was found by a walkthrough on the running system, became an action with one owner (A-11) and was closed with a test and a decision record. | T-71 → A-11 → T-76, ADR-0006. |
| W-4 | Tests were written right after the code in the Final sprint (A-13), and the reports after them could use real results. | Section 5, A-13. |
| W-5 | Requirements can be followed to code and tests by a tool: the traceability check reads the SRS, the matrix and the test files and passed. | T-79; `scripts/trace-check.mjs`. |
| W-6 | One task = one commit with `Task`, `Story`, `Owner` and `Sprint` trailers, in dependency order. Up to 17 November three correction commits were needed, all for one defect (E2E-D01), each with the trailer of its task; the corrections of the audit of 18 November came after this retrospective and follow the same rule. The history shows who did what. | Commit history on 17 November: 79 task commits and three with the prefix `fix:` as a correction (`e0459c2` for T-25, `dcd40d6` and `718065f` for T-47). |
| W-7 | The reports say openly what is not done (no usability results, no load measurement, no CI run on GitHub) and do not show numbers that were not measured. | [Defence Outline](../final/Defense-Outline.md), section 5. |
| W-8 | The retrospectives had an effect: every action item has one owner and a measure, each one is followed up with evidence, and none disappeared. | Section 5. |

### 6.2 What we would do differently

| # | What happened | Evidence | What we would do next time | Action |
|---|---|---|---|---|
| N-1 | The work of three sprints was committed within three days. The stand-ups had no step-by-step progress to follow, and all reviews wait as one batch. The same point is I-1 in both earlier retrospectives; it did not improve. | 79 task commits dated 15 to 17 November. | Commit, transfer and review in small steps through the sprint: a few tasks per day, each with its pull request, so that a review can still change the next task. | A-01 |
| N-2 | The steps that need GitHub or a person were left to the end in every sprint: CI run, branch protection, board, Figma, issues, acceptance. Two stories (10 points) are open only for this reason. | Section 5: eight carried items wait for a person or the official repository. | Do the outside steps first. Run the pipeline on GitHub in the first week it exists, and treat "works locally" as not done. | A-08, A-03, A-06 |
| N-3 | The stand-up logs were written from the task list after the work, three times. They show what was committed, not what was said. | 160 `TODO(SM)` marks in the earlier files; this log is pre-filled again. | Write the log during or right after each stand-up, even when it is one line per member. | A-02 |
| N-4 | Work fell between tasks when a plan named something that no task owned. The load test (NFR-03) was planned in the test plan but was in no file list. The test plan correction (A-10) was given to a task that could not change the file. | TD-15, TD-14; section 5, A-10. | When a document promises a deliverable, check that one task lists that file under *Produce*. Give every action item a task or a `fix:` commit it belongs to. | A-10, A-17 |
| N-5 | Documents drifted from the code and were corrected late or not yet: test plan file names, AC-18.1, the SonarQube report that still shows the first scan, the technical-debt report that lists closed items as "later". | DEV-02, DEV-03; notes of T-75 and T-76. | Correct a document in the same task that makes it wrong, or open the correction as a tracked item at once. | A-10 |
| N-6 | The load was uneven: one member owned 34 of 88 tasks (39 %) and 50 of 97 points, another owned 8 tasks. With a fixed review pair the reviewer of that member gets 34 of 86 planned reviews. | Sections 3.3 and 9. | Split the API area between two members from the first planning, and spread reviews by load and not by a fixed pair. | No action in this project; a lesson for the next one. |
| N-7 | A secure default was missing in the skeleton and was found two sprints later. | DEV-01; ADR-0006. | Put the fail-closed configuration check into the first skeleton task, and hold the first walkthrough on the running system as soon as a login exists. | Closed by A-11. |
| N-8 | Real users came last. The usability method is ready, but no session was held, so two quality requirements cannot be judged. | T-80 draft; blocker B-05. | Test the prototype with two or three people in the design sprint and the product again at the end. | A-16 |
| N-9 | A tooling choice (test libraries that need a newer Node version than the product) was noticed only when CI was written and ended as a permanent exception. | B-03; ADR-0007. | Check the runtime needs of a new dependency when it is added and record the decision then. | Closed by A-09. |

---

## 7 How the process improved across sprints

| Area | Sprint 2 | Sprint 3 | Final sprint |
|---|---|---|---|
| Retrospective content | Planned and delivered, velocity, proposals, 7 action items, review plan | Added: follow-up of every earlier action with evidence; CI and coverage status; 8 new actions that turn the findings of the walkthrough into owned work | Added: velocity of all sprints, a final status "closed" or "carried with reason" for all 15 actions, review distribution of the whole project |
| Action items closed | – | 2 of 7 (A-04, A-07) | 3 more (A-09, A-11, A-13); 5 of 15 in total |
| Order of work | Dependency order inside the sprint | A-04: the tasks that unblock other members came first | A-13: each test task came directly after the task it tests |
| Finding problems | Reviews of documents | Acceptance walkthrough on the running system (found DEV-01 … DEV-05) | Five independent checks: integration coverage of every operation, end-to-end tests with accessibility scan, SonarQube gate, ASVS review, clean-machine start |
| Fixing problems | – | Findings written down as actions with owners | Findings fixed in the same sprint (SonarQube gate, 7 security items) and recorded as decisions (ADR-0006, ADR-0007) |
| Blockers | 1 (B-01) | 4 (B-01 … B-04) | 2 closed (B-03, B-04), 2 carried (B-01, B-02), 2 new (B-05, B-06) |
| Load | Largest share 47 % of the tasks | 41 % | 26 % |

What did **not** improve, in one list: the batching of commits (N-1), the late hand-made steps (N-2), the stand-up logs written after the work (N-3) and the missing proof on GitHub. These four points are the same in all three retrospectives. The SM says this openly at the defence.

---

## 8 Action items until the release

Each action has exactly one owner. Carried actions keep their identifier; new actions continue the numbering. The SM reads the open actions at the first stand-up of the Final sprint and sets the final status in this table before the final submission (T-89). An action that is still open on the release day is named as a known limitation in the submission.

### 8.1 Carried

| ID | Action | Owner | Due | Measure of success | Status |
|---|---|---|---|---|---|
| A-01 | Transfer the tasks in dependency order, a few per day and per reviewer, and open each pull request on the day of the transfer. | Furkan Berkay Öztürk | From the first transfer until T-89 | No pull request waits longer than 48 hours for its first review; no reviewer has more than five open review requests. | Open |
| A-02 | Fill the stand-up logs on the day of each stand-up; finish the `TODO(SM)` rows of all six process files. | Furkan Berkay Öztürk | 22 November 2026 (Sprint 2 files); 14 December 2026 (Sprint 3 files); 27 December 2026 (Final files) | No `TODO(SM)` left in `docs/process/`; all six files are version 1.0. | Open |
| A-03 | Build the Figma file from the HTML screens and add the link to the UI document (T-54 follow-up). | Duhan Kaan Şenol | 20 November 2026 | `FIGMA_LINK_TBD` is gone; blocker B-01 closed. | Open |
| A-05 | Record the scope decisions: the mid-sprint check of Sprint 3 and the optional stories US-24 and US-25. | Murat Yatağan | 4 December 2026 (Sprint 3); first stand-up of the Final sprint (optional stories) | Both decisions are written in the stand-up logs or in the decision log. | Open |
| A-06 | Move the issues on the GitHub Projects board at every stand-up. | Furkan Berkay Öztürk | Every stand-up | The board columns agree with the task list at each stand-up. | Open |
| A-08 | After the transfer of the CI tasks, watch the first run on GitHub until all jobs are green, and set the required status checks on `develop` and `main`. | Ali Kaan Demiralp | Before T-72 | A green run of `lint`, `test`, `build`, `docker`, `audit` and `e2e` exists; the checks are required; FR-72 and AC-19.2 are met; blocker B-02 closed. | Open |
| A-10 | Correct the test plan to the real test file names (table in the integration test report, IT-03) as a `fix:` commit of T-64. | Erol Yağız Gemalmaz | Before T-72 | No test file named in the plan is missing; FR-76 and AC-20.3 are met; TD-14 closed. | Open |
| A-12 | Link the CI run, its coverage table and the `coverage` artefact in the Sprint 3 submission (T-72) and compare the totals with the coverage report. | Furkan Berkay Öztürk | With T-72 | Section 9 of the coverage report is filled; AC-20.4 is met. | Open |
| A-14 | File the open findings as issues in the official repository and put them on the board: DEV-01 … DEV-05 with their present state, IT-01, IT-04, IT-05 and E2E-D01. | Duhan Kaan Şenol | Before T-72 | Every finding has an issue with one assignee, a milestone and the right state (closed, accepted or open). | Open |
| A-15 | Accept or reject every story of Sprint 2, Sprint 3 and the Final sprint, and confirm or change the proposals for AC-04.5 and AC-13.5. | Murat Yatağan | Sprint 3 review (Sprint 2 and 3 stories); before T-89 (US-16, US-23) | Section 4 of this document has the final velocity of every sprint. | Open |

### 8.2 New in the Final sprint

| ID | Action | Owner | Due | Measure of success | Status |
|---|---|---|---|---|---|
| A-16 | Hold the usability sessions with at least 5 participants and complete the evaluation report (manual part of T-80). | Duhan Kaan Şenol | Before T-89 | The report is version 1.0 with results; NFR-07 and NFR-08 have a measured status in the traceability matrix; blocker B-05 closed. | Open |
| A-17 | Measure NFR-03 with a load script, or bring the proposal "known limitation of release 1" to the Product Owner. | Erol Yağız Gemalmaz | Before T-89 | NFR-03 has a measured value, or the limitation and its acceptance are written in the final submission; blocker B-06 closed. | Open |
| A-18 | Fix defect E2E-D01 (*Next scenario* button cut off at 1366×768 for 3 of 30 seed scenarios) as a `fix:` commit of T-25 and remove the expected-failure mark of its test. | Duhan Kaan Şenol | Before the demo rehearsal | The end-to-end suite passes with 29 of 29 and no expected failure. | Done (2026-11-17, `e0459c2`, `dcd40d6`) |
| A-19 | **Process change:** rehearse the demo on the demo laptop from the official repository, write the measured time of each block into the demo script and record the fallback video. | Furkan Berkay Öztürk | One week before the defence | The demo script has measured times with a total of at most 10 minutes and the video link; no `TODO(SM)` in the two T-83 documents. | Open |
| A-20 | Run the SonarQube scan again on the release candidate and add the note about the passed gate to the SonarQube report. | Erol Yağız Gemalmaz | Before T-90 | The gate passes on the commit that gets the tag `v1.0.0`; the report names both scans. | Open |
| A-21 | Add the folders written by local runs (`reports/`, `test-results/`, `web/test/visual/screenshots/`) to `.gitignore` and delete the scratch file `api/scratch-t33.ts`. | Ali Kaan Demiralp | Before the transfer of the last task | `git status` is clean after a full local test run; the Prettier check passes on a developer machine. | Open |

---

## 9 Review distribution per member

Every pull request needs one approving review by another member (workflow document, section 3). The reviewer of a task is fixed by the rotation of the conventions: Ali Kaan Demiralp is reviewed by Erol Yağız Gemalmaz, Murat Yatağan by Duhan Kaan Şenol, Furkan Berkay Öztürk by Ali Kaan Demiralp, Duhan Kaan Şenol by Murat Yatağan, and Erol Yağız Gemalmaz by Furkan Berkay Öztürk.

The numbers of sections 9.1 to 9.3 are **planned** reviews, one per task, counted from the task list. Real reviews exist only after the transfer (section 9.4). Sprint 1 was reviewed in the official repository and is not counted here.

### 9.1 Final sprint – who reviews whom (planned)

| Author (task owner) | Reviewer | Final tasks to review | Tasks |
|---|---|---|---|
| Ali Kaan Demiralp | Erol Yağız Gemalmaz | 6 | T-75, T-76, T-77, T-78, T-84, T-90 |
| Murat Yatağan | Duhan Kaan Şenol | 3 | T-38, T-39, T-85 (T-81 only if the optional story is built) |
| Furkan Berkay Öztürk | Ali Kaan Demiralp | 4 | T-83, T-86, T-52-F, T-89 |
| Duhan Kaan Şenol | Murat Yatağan | 3 | T-79, T-80, T-87 |
| Erol Yağız Gemalmaz | Furkan Berkay Öztürk | 5 | T-74, T-47, T-50, T-43, T-88 (T-82 only if the optional story is built) |
| **Total** | | **21** | |

The `CONTRIBUTIONS.md` updates (T-68-F, one per member) are reviewed by the same rotation.

### 9.2 Reviews to give per member and sprint (planned)

| Reviewer | Sprint 2 | Sprint 3 | Final | Total | Share |
|---|---|---|---|---|---|
| Ali Kaan Demiralp | 2 | 6 | 4 | 12 | 14 % |
| Murat Yatağan | 5 | 9 | 3 | 17 | 20 % |
| Furkan Berkay Öztürk | 1 | 10 | 5 | 16 | 19 % |
| Duhan Kaan Şenol | 2 | 2 | 3 | 7 | 8 % |
| Erol Yağız Gemalmaz | 9 | 19 | 6 | 34 | 40 % |
| **Total** | **19** | **46** | **21** | **86** | **100 %** |

### 9.3 Review matrix of the whole project (rows = author, columns = reviewer; planned)

| Author ↓ / Reviewer → | Ali Kaan | Murat | Furkan Berkay | Duhan Kaan | Erol Yağız | Reviews received |
|---|---|---|---|---|---|---|
| Ali Kaan Demiralp | – | 0 | 0 | 0 | 34 | 34 |
| Murat Yatağan | 0 | – | 0 | 7 | 0 | 7 |
| Furkan Berkay Öztürk | 12 | 0 | – | 0 | 0 | 12 |
| Duhan Kaan Şenol | 0 | 17 | 0 | – | 0 | 17 |
| Erol Yağız Gemalmaz | 0 | 0 | 16 | 0 | – | 16 |
| **Reviews to give** | **12** | **17** | **16** | **7** | **34** | **86** |

What the distribution shows:

1. **Every member reviews and is reviewed**, in every sprint. No member approves the own work.
2. **The review load copies the task load of the reviewed member.** Erol Yağız Gemalmaz gives 34 of 86 reviews (40 %), because he reviews the member with the most tasks. Duhan Kaan Şenol gives 7 (8 %).
3. **Each member is always reviewed by the same person.** This is simple and gives a clear responsibility, but a second pair of eyes from another role never sees the work, and one reviewer must understand the whole API.
4. **It became more even:** the largest share of one reviewer is 47 % in Sprint 2, 41 % in Sprint 3 and 29 % in the Final sprint.
5. For a next project the team would spread reviews by load (lesson N-6). For this project the rotation stays, because it is fixed in the conventions and used by the transfer script.

### 9.4 Actual numbers (official repository)

| Measure | Sprint 2 | Sprint 3 | Final | Total |
|---|---|---|---|---|
| Pull requests opened / merged | `TODO(SM)` | `TODO(SM)` | `TODO(SM)` | `TODO(SM)` |
| Reviews given by Ali Kaan Demiralp | `TODO(SM)` | `TODO(SM)` | `TODO(SM)` | `TODO(SM)` |
| Reviews given by Murat Yatağan | `TODO(SM)` | `TODO(SM)` | `TODO(SM)` | `TODO(SM)` |
| Reviews given by Furkan Berkay Öztürk | `TODO(SM)` | `TODO(SM)` | `TODO(SM)` | `TODO(SM)` |
| Reviews given by Duhan Kaan Şenol | `TODO(SM)` | `TODO(SM)` | `TODO(SM)` | `TODO(SM)` |
| Reviews given by Erol Yağız Gemalmaz | `TODO(SM)` | `TODO(SM)` | `TODO(SM)` | `TODO(SM)` |
| Reviews answered within 48 hours | `TODO(SM)` | `TODO(SM)` | `TODO(SM)` | `TODO(SM)` |
| Pull requests with changes requested | `TODO(SM)` | `TODO(SM)` | `TODO(SM)` | `TODO(SM)` |
| Longest wait for a first review | `TODO(SM)` | `TODO(SM)` | `TODO(SM)` | `TODO(SM)` |
| Pull requests merged with a red or missing CI run | `TODO(SM)` | `TODO(SM)` | `TODO(SM)` | `TODO(SM)` |

The numbers can be read in the official repository with `gh pr list --state all --limit 300 --json number,author,reviews,createdAt,mergedAt,milestone,statusCheckRollup`. If the real reviewers differ from the rotation, the matrix of section 9.3 is replaced by the real one.

---

## 10 Before the project is closed

- [ ] The retrospective meeting was held; date and participants are in section 1.
- [ ] Every action item of section 5 has its final status: closed, or carried with a reason into section 8.
- [ ] Every action item of section 8 is closed, or named as a known limitation in the final submission (T-89).
- [ ] Section 4 has the final velocity of every sprint, accepted by the Product Owner.
- [ ] Section 9.4 has the real review numbers of the official repository.
- [ ] Sections 6 and 7 are confirmed by the team.
- [ ] No `TODO(SM)` is left; the version in the header is 1.0.
