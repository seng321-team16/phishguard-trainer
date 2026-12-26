# Project Retrospective

| Field | Value |
|---|---|
| Project | PhishGuard Trainer – a phishing-awareness simulator |
| Version | 1.0 |
| Date | 2026-12-26 |
| Owner | Furkan Berkay Öztürk (`Areca0`) – Scrum Master |
| Team | SENG 321 – Team 16 |
| Related tasks | T-52-F (this document and the [Final stand-up log](final-standups.md)) |
| Source | GitHub records of this repository: pull requests, reviews, issues and CI runs |

---

## 1 About this document

This retrospective covers the whole project: Sprint 1 (`v0.1.0`), Sprint 2 (`v0.2.0`), Sprint 3 (`v0.3.0`) and the Final sprint (`v1.0.0`). It follows the [Sprint 2](sprint-2-retrospective.md) and [Sprint 3](sprint-3-retrospective.md) retrospectives.

It is written from the GitHub records and is not the protocol of a meeting. The numbers cover all pull requests up to [#196](https://github.com/seng321-team16/phishguard-trainer/pull/196). A pull request counts for the sprint in which it was opened.

---

## 2 Goals and results

| Sprint | Released | Goal | Result |
|---|---|---|---|
| Sprint 1 | 5 November | Proposal, vision, roles, workflow and initial backlog | Reached |
| Sprint 2 | 24 November | Requirements, architecture, API contract, prototypes and project skeleton | Reached |
| Sprint 3 | 14 December | Working MVP with CI and at least 50 % unit-test coverage | Reached |
| Final | Deadline 27 December | Statistics, integration and end-to-end tests, static analysis, security review | Reached, except the usability evaluation |

The results of the Final sprint are in the [final submission](../final/00-Final-Submission.md), section 3. The known limitations are in section 4 of the same document.

---

## 3 Planned and delivered stories

Points are those of the [refined backlog](../sprint-2/03-Refined-Product-Backlog.md).

| Sprint | Stories planned | Points planned | Points implemented |
|---|---|---|---|
| Sprint 2 | US-07 | 2 | 2 |
| Sprint 3 | US-01 … US-06, US-08 … US-15, US-17 … US-22 | 79 | 79 |
| Final | US-16, US-23 | 8 | 8 |
| Final (optional) | US-24, US-25 | 8 | 0 |

- Two parts of implemented stories are missing: the registration limit of US-04 ([#181](https://github.com/seng321-team16/phishguard-trainer/issues/181), Should) and the chart of US-13 ([#182](https://github.com/seng321-team16/phishguard-trainer/issues/182), Could).
- US-19 and US-20 were completed in the Final sprint: the required checks, the `coverage` artefact and the corrected [test plan](../qa/Test-Plan.md).
- The points do not describe the effort of each sprint, because documents and reports carry no points.

---

## 4 Pull requests and reviews

| Measure | Sprint 1 | Sprint 2 | Sprint 3 | Final |
|---|---|---|---|---|
| Pull requests merged | 11 | 24 | 37 | 11 |
| Of these, opened by Dependabot | 0 | 2 | 1 | 0 |
| Pull requests with changes requested | 0 | 0 | 1 | 0 |
| Median time to the first review | 7 min | 2.6 h | 33 min | 12 min |
| Longest time to the first review | 16.8 h | 18 days (#81) | 23.8 h | 31 min |

Pull requests merged, by author:

| Author | Sprint 1 | Sprint 2 | Sprint 3 | Final | Total |
|---|---|---|---|---|---|
| Ali Kaan Demiralp | 5 | 10 | 18 | 7 | 40 |
| Erol Yağız Gemalmaz | 1 | 2 | 11 | 0 | 14 |
| Furkan Berkay Öztürk | 2 | 3 | 6 | 1 | 12 |
| Duhan Kaan Şenol | 1 | 6 | 1 | 3 | 11 |
| Murat Yatağan | 2 | 1 | 0 | 0 | 3 |

Pull requests approved, by reviewer. A pull request can have more than one approval:

| Reviewer | Sprint 1 | Sprint 2 | Sprint 3 | Final | Total |
|---|---|---|---|---|---|
| Ali Kaan Demiralp | 6 | 13 | 18 | 4 | 41 |
| Erol Yağız Gemalmaz | 0 | 2 | 12 | 2 | 16 |
| Furkan Berkay Öztürk | 3 | 2 | 4 | 3 | 12 |
| Duhan Kaan Şenol | 2 | 5 | 2 | 2 | 11 |
| Murat Yatağan | 0 | 3 | 5 | 0 | 8 |

Every merged pull request was approved by a member who did not open it.

---

## 5 What went well

| # | Observation | Evidence |
|---|---|---|
| W-1 | All Must and Should stories were implemented. | Section 3 |
| W-2 | The acceptance walkthrough on the running system found a serious security defect that no test had found: the API accepted a public signing key. It was fixed and is now covered by tests. | [#178](https://github.com/seng321-team16/phishguard-trainer/issues/178), [#183](https://github.com/seng321-team16/phishguard-trainer/pull/183), [#193](https://github.com/seng321-team16/phishguard-trainer/pull/193) |
| W-3 | The checks on GitHub became stricter: five jobs in Sprint 3, and in the Final sprint an end-to-end job and required checks before a merge. | [`ci.yml`](../../.github/workflows/ci.yml), [#186](https://github.com/seng321-team16/phishguard-trainer/pull/186) |
| W-4 | Every change of the product code of the Final sprint came with its tests. | [#183](https://github.com/seng321-team16/phishguard-trainer/pull/183), [#191](https://github.com/seng321-team16/phishguard-trainer/pull/191), [#193](https://github.com/seng321-team16/phishguard-trainer/pull/193) |
| W-5 | Requirements can be followed to code and tests, and a script checks this. | [Traceability](../final/Requirements-Traceability.md), `scripts/trace-check.mjs` |

---

## 6 What we would do differently

| # | What happened | Next time |
|---|---|---|
| N-1 | The work reached the repository shortly before each deadline: 22 pull requests were merged on 24 November, 32 on 14 December and all 11 of the Final sprint on 26 December. | Merge a few pull requests every week, so that a review can still change the next task. |
| N-2 | Reviews were fast, but only one pull request had changes requested. | Plan time for reviews before the last day. |
| N-3 | The load was uneven: one member opened 40 of the 80 pull requests of the team and gave 41 of the 88 approvals. | Split the API and the infrastructure work between members at the first planning. |
| N-4 | Documents were written before the code and drifted from it, for example the file names in the test plan ([#180](https://github.com/seng321-team16/phishguard-trainer/issues/180)). | Correct a document in the pull request that makes it wrong. |
| N-5 | The repository has no record of the stand-ups of the Final sprint, and the Sprint 3 log is incomplete. | Write one line per member on the same day, or replace the log by the project board. |
| N-6 | The usability evaluation was prepared but not held. | Test the prototype with two or three people in the design sprint. |

---

## 7 Action items

| ID | Action | Status |
|---|---|---|
| A-01 | Spread the pull requests over the sprint | Not reached, see N-1 |
| A-02 | Fill the stand-up logs on the day of each stand-up | Not reached: the Sprint 3 log and retrospective still have open fields |
| A-03 | Add the Figma link to the UI document | Done |
| A-04 | Start Sprint 3 with the error handler, the validation and the domain schema | Done |
| A-05 | Record the scope check of Sprint 3 | Not recorded |
| A-06 | Move the issues on the project board at every stand-up | Not evaluated: the board has no record of this |
| A-07 | Write the tests of Sprint 3 soon after the endpoints | Partly reached, see the Sprint 3 retrospective |
| A-08 | Run CI on GitHub and set the required checks | Done |
| A-09 | Decide the Node versions | Done: [ADR-0007](../adr/0007-node-versions-for-product-and-test-tooling.md) |
| A-10 | Correct the file names in the test plan | Done with [#197](https://github.com/seng321-team16/phishguard-trainer/pull/197) |
| A-11 | Refuse the placeholder `JWT_SECRET` | Done: [#183](https://github.com/seng321-team16/phishguard-trainer/pull/183) |
| A-12 | Link the CI run and the coverage in the submission | Done: [Sprint 3 submission](../sprint-3/00-Sprint-3-Submission.md), section 4; the artefact comes with [#197](https://github.com/seng321-team16/phishguard-trainer/pull/197) |
| A-13 | Write the tests of the Final sprint together with the code | Done, see W-4 |
| A-14 | Open issues for the deviations DEV-01 … DEV-05 | Done: [#178](https://github.com/seng321-team16/phishguard-trainer/issues/178) to [#182](https://github.com/seng321-team16/phishguard-trainer/issues/182) |
| A-15 | Record the acceptance of the stories by the Product Owner | Partly: the verdicts are in the [walkthrough](../sprint-3/MVP-Acceptance-Walkthrough.md); a separate decision of the Product Owner is not recorded |
| A-16 | Hold the usability sessions with at least five participants | Open: known limitation of `v1.0.0` |
| A-17 | Measure the response time under load (NFR-03) | Done: [test report](../final/Integration-and-E2E-Test-Report.md), section 5 |
| A-18 | Show the *Next scenario* button without scrolling at 1366×768 | Done before `v0.3.0` |
| A-19 | Rehearse the demonstration | Open until the defence |
| A-20 | Repeat the SonarQube analysis for the release | Done: [static analysis](../final/Static-Analysis.md) |
| A-21 | Ignore the files of local test runs | Done: `.gitignore` |
