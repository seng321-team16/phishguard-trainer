# Sprint 3 Stand-up Log

| Field | Value |
|---|---|
| Project | PhishGuard Trainer – a phishing-awareness simulator |
| Version | 0.1 (draft – rows marked `TODO(SM)` are still to be filled by the Scrum Master) |
| Date | 2026-11-15 |
| Owner | Furkan Berkay Öztürk (`Areca0`) – Scrum Master |
| Team | SENG 321 – Team 16 |
| Sprint | 3 – deadline 14 December 2026 23:59, release tag `v0.3.0` |
| Related tasks | T-52-S3 (this document), T-52-S2 (Sprint 2 log and retrospective), T-72 (Sprint 3 submission), all Sprint 3 tasks of the task list in the refined backlog (section 8.2) |
| Related stories | Process |

---

## 1 How the stand-up works

The rules are the same as in Sprint 2 ([`sprint-2-standups.md`](sprint-2-standups.md), section 1) and come from the Sprint 1 workflow document ([`05-Repository-Workflow-and-Git-Flow.md`](../sprint-1/05-Repository-Workflow-and-Git-Flow.md), section 8).

- A stand-up is short and may be held as a call or **asynchronously** in the team channel; the Scrum Master (SM) copies the answers into this log **on the day of the stand-up** (action A-02 of the Sprint 2 retrospective).
- Each member answers three questions: what was finished since the last stand-up (**Yesterday**), what comes next (**Today**), and what is in the way (**Blockers**).
- Work is named by its task identifier (`T-xx`). One row = one member at one stand-up; an absent member gets a row with `absent`.
- A blocker gets an identifier `B-xx`, **one owner** and a target date in the blocker register (section 4) and is read out at every stand-up until it is *Closed*. A review request older than 48 hours counts as a blocker.

New in Sprint 3:

- The **first stand-up** of the sprint reads the open action items of the Sprint 2 retrospective (section 3.2).
- One stand-up in the middle of the sprint is the **scope check** of action A-05 (section 3.3).
- At every stand-up the SM moves the issues on the project board (action A-06).

### Marks used in this log

| Mark | Meaning |
|---|---|
| `TODO(SM)` | The value is not known from the repository. The Scrum Master replaces it with the real value. |
| *from task list* | The cell was filled from the Sprint 3 task progress (committed tasks and their order), not from what the member said. The SM confirms or corrects it. |

---

## 2 Sprint 3 progress snapshot (15 November 2026)

This table is the source for the pre-filled stand-up rows in section 3. A task is *done* when it has a commit with its `Task:` trailer in the working repository. Work on Sprint 3 started early: the snapshot is taken nine days before the Sprint 2 deadline.

| Member | Done | Open | Known open point (from the repository) |
|---|---|---|---|
| Ali Kaan Demiralp | T-13, T-12, T-65, T-02, T-05, T-08, T-10, T-40, T-19, T-20, T-24, T-27, T-30, T-32, T-33, T-44, T-45, T-49 | T-73 (release `v0.3.0`), T-68-S3 | The CI workflow has not run on GitHub yet; the branch protection is not set (B-02). Node version of `.nvmrc` and of the CI job `test` differ (B-03). Placeholder `JWT_SECRET` is accepted (B-04). |
| Murat Yatağan | T-15, T-16 | T-68-S3 | Acceptance of the Sprint 3 stories at the review; scope check of A-05. |
| Furkan Berkay Öztürk | T-17, T-35, T-36, T-37, T-52-S3 (this log and the retrospective, draft) | T-72 (submission document), T-68-S3 | T-72 needs every Sprint 3 pull request in the official repository and the link to the CI run with its `coverage` artefact. |
| Duhan Kaan Şenol | T-69, T-03, T-06, T-22, T-23, T-25, T-29, T-31, T-71 | T-68-S3 | The Figma link of T-54 is still missing (B-01, carried from Sprint 2). The five deviations of the acceptance walkthrough are not filed as issues yet. |
| Erol Yağız Gemalmaz | T-04, T-07, T-09, T-11, T-14, T-21, T-26, T-28, T-34, T-70 | T-68-S3 | The test plan names test files that do not exist under those names (DEV-03 of the walkthrough); correction planned with T-74. |

Count: 44 of the 47 Sprint 3 tasks are done (43 before this task, plus T-52-S3). The three open tasks (T-72, T-73, T-68-S3) are done in the official repository at the end of the sprint.

---

## 3 Stand-up log

### 3.1 Stand-up of 15 November 2026 (pre-filled from the task list)

| Date | Member | Yesterday (finished since the last stand-up) | Today (next) | Blockers |
|---|---|---|---|---|
| 2026-11-15 | Ali Kaan Demiralp | *from task list:* error handler and contract validation (T-13, T-12), domain schema (T-65), register, login, roles, rate limit, first admin (T-02, T-05, T-08, T-10, T-40), session flow (T-19, T-20, T-24, T-27), history (T-30), admin scenario API and audit (T-32, T-33), CI workflow, coverage gate, audit and licence check (T-44, T-45, T-49) | *from task list:* open the pull requests; watch the first CI run on GitHub and set the required status checks; decide the Node version | `TODO(SM)` – candidates: B-02, B-03, B-04 |
| 2026-11-15 | Murat Yatağan | *from task list:* 30 seed scenarios (T-15), seed script (T-16) | *from task list:* open the pull requests; review the pull requests of Duhan Kaan Şenol; prepare the story acceptance for the Sprint 3 review | `TODO(SM)` |
| 2026-11-15 | Furkan Berkay Öztürk | *from task list:* scenario review (T-17), admin scenario table, form and delete confirmation (T-35, T-36, T-37), draft of this log and the retrospective (T-52-S3) | *from task list:* update the project board; review the pull requests of Erol Yağız Gemalmaz; start the submission document (T-72) when the pull requests are merged | `TODO(SM)` |
| 2026-11-15 | Duhan Kaan Şenol | *from task list:* web app shell (T-69), registration and login forms (T-03, T-06), inbox view and responsive layout (T-22, T-23), verdict controls and feedback (T-25), summary (T-29), history (T-31), MVP acceptance walkthrough (T-71) | *from task list:* file the deviations DEV-01 … DEV-05 as issues; build the Figma file (T-54 follow-up); review the pull requests of Murat Yatağan | `TODO(SM)` – candidate: B-01 |
| 2026-11-15 | Erol Yağız Gemalmaz | *from task list:* test tasks T-04, T-07, T-09, T-11, T-14, T-21, T-26, T-28, T-34; unit-test and coverage report (T-70) | *from task list:* open the pull requests; review the pull requests of Ali Kaan Demiralp | `TODO(SM)` |

### 3.2 First stand-up of Sprint 3 (after the Sprint 2 deadline of 24 November 2026)

The SM reads the open action items of the Sprint 2 retrospective at this stand-up. Their status on 15 November is in the Sprint 3 retrospective ([`sprint-3-retrospective.md`](sprint-3-retrospective.md), section 5): A-04 is done, A-07 is met by its measure, A-01, A-02, A-03, A-05 and A-06 are open.

| Date | Member | Yesterday | Today | Blockers |
|---|---|---|---|---|
| `TODO(SM)` | Ali Kaan Demiralp | `TODO(SM)` | `TODO(SM)` | `TODO(SM)` |
| `TODO(SM)` | Murat Yatağan | `TODO(SM)` | `TODO(SM)` | `TODO(SM)` |
| `TODO(SM)` | Furkan Berkay Öztürk | `TODO(SM)` | `TODO(SM)` | `TODO(SM)` |
| `TODO(SM)` | Duhan Kaan Şenol | `TODO(SM)` | `TODO(SM)` | `TODO(SM)` |
| `TODO(SM)` | Erol Yağız Gemalmaz | `TODO(SM)` | `TODO(SM)` | `TODO(SM)` |

### 3.3 Mid-sprint scope check (action A-05, due 4 December 2026)

Owner of the check: Murat Yatağan (Product Owner). The decision is written here or in the decision log.

| Item | Value |
|---|---|
| Date of the check | `TODO(SM)` |
| State of the plan (from the repository, 15 November) | All 43 Sprint 3 tasks of the working repository are committed. The tasks of the two Should stories that the backlog would move first (US-21: T-48, T-44; US-22: T-49) are done, so nothing has to move to the Final sprint. |
| Parts not built | The Should part AC-04.5 (registration rate limit) and the Could part AC-13.5 (history chart). These are the parts that the descoping order of the backlog (section 7.4, step 2) allows to drop; the walkthrough lists them as DEV-04 and DEV-05. |
| Proposal of the SM | No story is descoped. AC-04.5 and AC-13.5 stay out of the MVP; the Product Owner decides in the Final sprint planning whether they are built. |
| Decision of the Product Owner | `TODO(SM)` – confirm or change the proposal |

### 3.4 Later stand-ups (until 14 December 2026)

Expected content, from the open tasks: pull requests and reviews in the official repository, the first CI run on GitHub and the branch protection, the issues for DEV-01 … DEV-05, the submission document (T-72), the release `v0.3.0` (T-73) and the `CONTRIBUTIONS.md` updates (T-68-S3). The SM adds one block of five rows per stand-up.

| Date | Member | Yesterday | Today | Blockers |
|---|---|---|---|---|
| `TODO(SM)` | Ali Kaan Demiralp | `TODO(SM)` | `TODO(SM)` | `TODO(SM)` |
| `TODO(SM)` | Murat Yatağan | `TODO(SM)` | `TODO(SM)` | `TODO(SM)` |
| `TODO(SM)` | Furkan Berkay Öztürk | `TODO(SM)` | `TODO(SM)` | `TODO(SM)` |
| `TODO(SM)` | Duhan Kaan Şenol | `TODO(SM)` | `TODO(SM)` | `TODO(SM)` |
| `TODO(SM)` | Erol Yağız Gemalmaz | `TODO(SM)` | `TODO(SM)` | `TODO(SM)` |

---

## 4 Blocker register

The numbering continues from Sprint 2. B-01 is carried over; B-02 … B-04 were found in the repository and its reports, not reported by a member – `TODO(SM)`: confirm each one at a stand-up.

| ID | Raised on | Blocker | Affects | Owner | Target date | Status |
|---|---|---|---|---|---|---|
| B-01 | 2026-11-15 (Sprint 2) | The Figma file of the UI prototypes does not exist yet; the UI document still shows `FIGMA_LINK_TBD`. | T-54 follow-up, T-66 (Sprint 2 submission) | Duhan Kaan Şenol | 20 November 2026 (action A-03) | Open – carried from Sprint 2 |
| B-02 | 2026-11-15 | The CI workflow has never run on GitHub, and the required status checks of the branch protection are not set. All CI results so far are local results. | AC-19.2, AC-20.4, T-72 (the submission links the CI run and the `coverage` artefact), T-73 | Ali Kaan Demiralp | Before T-72 – `TODO(SM)`: date | Open |
| B-03 | 2026-11-15 | `.nvmrc`, `engines` and both Dockerfiles say Node 20, but the web test stack needs Node 22 or newer; the CI job `test` is pinned to Node 24 as an exception. | CI job `test`, ADR-0001, README | Ali Kaan Demiralp | `TODO(SM)` | Open |
| B-04 | 2026-11-15 | The API starts with the placeholder `JWT_SECRET` of `.env.example`; with it a learner can sign an admin token (DEV-01 of the acceptance walkthrough, proposed severity High). Not a blocker for the tasks, but for a safe demonstration. | Sprint 3 demonstration, T-76 | Ali Kaan Demiralp | `TODO(SM)` | Open |
| `TODO(SM)` | `TODO(SM)` | `TODO(SM)` | `TODO(SM)` | `TODO(SM)` | `TODO(SM)` | `TODO(SM)` |

---

## 5 Before the sprint is closed

- [ ] Every `TODO(SM)` in this file is replaced or its row is removed.
- [ ] The scope check of section 3.3 has a date and a decision of the Product Owner.
- [ ] Every blocker of section 4 has one owner and the status *Closed* or is carried to the Final sprint.
- [ ] The version in the header is set to 1.0 and the date to the day of the last stand-up.
