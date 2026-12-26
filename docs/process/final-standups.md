# Final Sprint Stand-up Log

| Field | Value |
|---|---|
| Project | PhishGuard Trainer – a phishing-awareness simulator |
| Version | 0.1 (draft – rows marked `TODO(SM)` are still to be filled by the Scrum Master) |
| Date | 2026-11-17 |
| Owner | Furkan Berkay Öztürk (`Areca0`) – Scrum Master |
| Team | SENG 321 – Team 16 |
| Sprint | Final – deadline 27 December 2026 23:59, release tag `v1.0.0` |
| Related tasks | T-52-F (this document and the [project retrospective](project-retrospective.md)), T-52-S2 and T-52-S3 (earlier logs and retrospectives), T-89 (final submission), T-83 (demo script and defence outline), all Final tasks of the task list in the refined backlog (section 8.3) |
| Related stories | Process |

---

## 1 How the stand-up works

The rules are the same as in Sprint 2 and Sprint 3 ([`sprint-2-standups.md`](sprint-2-standups.md), section 1; [`sprint-3-standups.md`](sprint-3-standups.md), section 1) and come from the Sprint 1 workflow document ([`05-Repository-Workflow-and-Git-Flow.md`](../sprint-1/05-Repository-Workflow-and-Git-Flow.md), section 8).

- A stand-up is short and may be held as a call or **asynchronously** in the team channel; the Scrum Master (SM) copies the answers into this log **on the day of the stand-up** (action A-02).
- Each member answers three questions: what was finished since the last stand-up (**Yesterday**), what comes next (**Today**), and what is in the way (**Blockers**).
- Work is named by its task identifier (`T-xx`). One row = one member at one stand-up; an absent member gets a row with `absent`.
- A blocker gets an identifier `B-xx`, **one owner** and a target date in the blocker register (section 4) and is read out at every stand-up until it is *Closed*. A review request older than 48 hours counts as a blocker.
- At every stand-up the SM moves the issues on the project board (action A-06).

New in the Final sprint:

- The **first stand-up** reads the open action items of both earlier retrospectives. Their status is in the project retrospective ([`project-retrospective.md`](project-retrospective.md), section 5).
- One stand-up decides the **optional scope**: are the two Could stories US-24 and US-25 built or not (section 3.3).
- The **last stand-up before the defence** goes through the list "numbers to update before the defence" of the defence outline ([`Defense-Outline.md`](../final/Defense-Outline.md), section 5) and the rehearsal checklist of the demo script ([`Demo-Script.md`](../final/Demo-Script.md), section 9).

### Marks used in this log

| Mark | Meaning |
|---|---|
| `TODO(SM)` | The value is not known from the repository. The Scrum Master replaces it with the real value. |
| *from task list* | The cell was filled from the Final task progress (committed tasks and their order), not from what the member said. The SM confirms or corrects it. |

---

## 2 Final sprint progress snapshot (17 November 2026)

This table is the source for the pre-filled stand-up rows in section 3. A task is *done* when it has a commit with its `Task:` trailer in the working repository. Work on the Final sprint started early: the snapshot is taken seven days before the Sprint 2 deadline and 40 days before the Final deadline. The 18 Final task commits before this one are dated 15 November (1), 16 November (15) and 17 November (2).

| Member | Done | Open | Known open point (from the repository) |
|---|---|---|---|
| Ali Kaan Demiralp | T-75, T-76, T-77, T-78, T-84 | T-90 (release `v1.0.0`), T-68-F | The CI workflow, now with the job `e2e`, has still not run on GitHub; the required status checks are not set (B-02). No public deployment was made; the guide describes the local Docker deployment (T-77). |
| Murat Yatağan | T-38, T-39, T-85 | T-68-F; optional T-81 (US-24) not started | Acceptance of the stories of Sprint 3 and of US-16 and US-23; decision on the optional scope (section 3.3). |
| Furkan Berkay Öztürk | T-83, T-86, T-52-F (this log and the project retrospective, draft) | T-89 (final submission), T-68-F | T-89 needs every pull request in the official repository. The demo is not rehearsed and the fallback video does not exist. The four earlier process files are still drafts. |
| Duhan Kaan Şenol | T-79, T-80 (draft **without results**), T-87 | T-68-F | No usability session was held; NFR-07 and NFR-08 are open (B-05). The Figma link of T-54 is still missing (B-01). Defect E2E-D01 (Low) in `web/` was fixed on 17 November (`fix:` commit `e0459c2` of T-25). |
| Erol Yağız Gemalmaz | T-74, T-47, T-50, T-43, T-88 | T-68-F; optional T-82 (US-25) not started | NFR-03 was never measured; the k6 script does not exist (B-06). The test plan still names planned test files (DEV-03, TD-14). The SonarQube scan is run by hand and must be repeated before the tag. |

Count: 19 of the 24 Final tasks are done (18 before this task, plus T-52-F). Three open tasks (T-89, T-90, T-68-F) are done in the official repository at the end of the sprint. Two tasks are optional (T-81, T-82) and not started.

State of the product on this day, from the Final reports (not measured again for this log):

| Point | State | Source |
|---|---|---|
| Tests | 1 645 unit, component and integration tests passed, 0 failed; 29 end-to-end tests, 29 of 29 passed, no expected failure (E2E-D01 was fixed on 17 November) | [Requirements Traceability](../final/Requirements-Traceability.md), section 1 |
| Requirements | 66 of 68 Must requirements met, 2 partly met (FR-72, FR-76); 30 of 37 non-functional requirements met | Same document, section 1 |
| SonarQube | Quality gate *passed* in the scan of 16 November (0 open issues); the first scan of the same day had failed | [Technical-Debt Report](../final/Technical-Debt-Report.md); [SonarQube Report](../final/SonarQube-Report.md) |
| Security | 38 of 38 applicable ASVS Level 1 items pass (31 as found, 7 fixed) | [Security Review](../final/Security-Review.md) |
| Single-command start | Healthy in about 20 s on a machine without the repository and without images (limit 180 s) | [Clean-Machine Verification](../final/Clean-Machine-Verification.md) |

---

## 3 Stand-up log

### 3.1 Stand-up of 17 November 2026 (pre-filled from the task list)

| Date | Member | Yesterday (finished since the last stand-up) | Today (next) | Blockers |
|---|---|---|---|---|
| 2026-11-17 | Ali Kaan Demiralp | *from task list:* SonarQube fixes and technical-debt report (T-75), security hardening and ASVS review (T-76), deployment guide (T-77), as-built architecture with ADR-0006 and ADR-0007 (T-78), personal defence notes (T-84) | *from task list:* open the pull requests; watch the first CI run on GitHub and set the required status checks, including `e2e`; set a real `JWT_SECRET` on the demo machine | `TODO(SM)` – candidate: B-02 |
| 2026-11-17 | Murat Yatağan | *from task list:* statistics endpoint and view (T-38, T-39), personal defence notes (T-85) | *from task list:* open the pull requests; review the pull requests of Duhan Kaan Şenol; accept the stories; decide the optional scope | `TODO(SM)` |
| 2026-11-17 | Furkan Berkay Öztürk | *from task list:* demo script and defence outline (T-83), personal defence notes (T-86), draft of this log and the project retrospective (T-52-F) | *from task list:* update the project board; review the pull requests of Erol Yağız Gemalmaz; fill the `TODO(SM)` rows of the earlier logs; plan the demo rehearsal | `TODO(SM)` |
| 2026-11-17 | Duhan Kaan Şenol | *from task list:* requirements traceability matrix (T-79), usability evaluation kit and draft report (T-80), personal defence notes (T-87) | *from task list:* hold the usability sessions with at least 5 participants; build the Figma file (T-54 follow-up); fix E2E-D01; review the pull requests of Murat Yatağan | `TODO(SM)` – candidates: B-01, B-05 |
| 2026-11-17 | Erol Yağız Gemalmaz | *from task list:* integration suite and report (T-74), end-to-end tests and report (T-47), SonarQube scan and report (T-50), clean-machine verification (T-43), personal defence notes (T-88) | *from task list:* open the pull requests; review the pull requests of Ali Kaan Demiralp; correct the test plan; measure NFR-03 or propose it as a known limitation | `TODO(SM)` – candidate: B-06 |

### 3.2 First stand-up of the Final sprint (after the Sprint 3 deadline of 14 December 2026)

The SM reads the open action items at this stand-up. Their status on 17 November is in the project retrospective ([`project-retrospective.md`](project-retrospective.md), section 5): A-04, A-07, A-09, A-11 and A-13 are closed; A-01, A-02, A-03, A-05, A-06, A-08, A-10, A-12, A-14 and A-15 are open and carried, each with its reason.

| Date | Member | Yesterday | Today | Blockers |
|---|---|---|---|---|
| `TODO(SM)` | Ali Kaan Demiralp | `TODO(SM)` | `TODO(SM)` | `TODO(SM)` |
| `TODO(SM)` | Murat Yatağan | `TODO(SM)` | `TODO(SM)` | `TODO(SM)` |
| `TODO(SM)` | Furkan Berkay Öztürk | `TODO(SM)` | `TODO(SM)` | `TODO(SM)` |
| `TODO(SM)` | Duhan Kaan Şenol | `TODO(SM)` | `TODO(SM)` | `TODO(SM)` |
| `TODO(SM)` | Erol Yağız Gemalmaz | `TODO(SM)` | `TODO(SM)` | `TODO(SM)` |

### 3.3 Optional scope check (Could stories US-24 and US-25)

Owner of the check: Murat Yatağan (Product Owner). The backlog allows the two Could stories "only when all Must and Should work is done" ([`03-Refined-Product-Backlog.md`](../sprint-2/03-Refined-Product-Backlog.md), section 7.1).

| Item | Value |
|---|---|
| Date of the check | `TODO(SM)` |
| State of the plan (from the repository, 17 November) | All 18 Must and Should tasks of the Final sprint that run in the working repository are committed. T-81 (US-24, forgot-password flow, 5 points) and T-82 (US-25, difficulty filter, 3 points) are not started. |
| Must and Should work that is **not** done | Usability sessions and their results (T-80, NFR-07, NFR-08); load measurement (NFR-03); correction of the test plan (FR-76); the first CI run on GitHub and the required checks (FR-72). |
| Proposal of the SM | US-24 and US-25 are **not built** for release `v1.0.0`. The condition of the backlog is not met while the points of the row above are open, and both stories would change code after the acceptance walkthrough, the security review and the end-to-end report were made. The remaining time goes to the open points and to the demo rehearsal. |
| Decision of the Product Owner | `TODO(SM)` – confirm or change the proposal |

### 3.4 Later stand-ups (until 27 December 2026)

Expected content, from the open tasks: pull requests and reviews in the official repository, the CI runs on GitHub, the usability sessions and the completed report (T-80), the issues for the open findings, the demo rehearsal and the fallback video, the final submission document (T-89), the release `v1.0.0` (T-90) and the `CONTRIBUTIONS.md` updates (T-68-F). The SM adds one block of five rows per stand-up.

| Date | Member | Yesterday | Today | Blockers |
|---|---|---|---|---|
| `TODO(SM)` | Ali Kaan Demiralp | `TODO(SM)` | `TODO(SM)` | `TODO(SM)` |
| `TODO(SM)` | Murat Yatağan | `TODO(SM)` | `TODO(SM)` | `TODO(SM)` |
| `TODO(SM)` | Furkan Berkay Öztürk | `TODO(SM)` | `TODO(SM)` | `TODO(SM)` |
| `TODO(SM)` | Duhan Kaan Şenol | `TODO(SM)` | `TODO(SM)` | `TODO(SM)` |
| `TODO(SM)` | Erol Yağız Gemalmaz | `TODO(SM)` | `TODO(SM)` | `TODO(SM)` |

### 3.5 Last stand-up before the defence

| Item | Value |
|---|---|
| Date | `TODO(SM)` |
| Rehearsal held on the demo laptop; measured time of each block written into the demo script | `TODO(SM)` |
| Fallback video recorded and its link in the demo script | `TODO(SM)` |
| The ten points of the defence outline, section 5, checked against the state of that day | `TODO(SM)` |
| Open blockers read out; each one closed or named as a known limitation in the submission | `TODO(SM)` |

---

## 4 Blocker register

The numbering continues from Sprint 3. B-01 and B-02 are carried over. B-03 and B-04 are closed by work of the Final sprint. B-05 and B-06 are new. All entries were found in the repository and its reports, not reported by a member – `TODO(SM)`: confirm each one at a stand-up.

| ID | Raised on | Blocker | Affects | Owner | Target date | Status on 17 November |
|---|---|---|---|---|---|---|
| B-01 | 2026-11-15 (Sprint 2) | The Figma file of the UI prototypes does not exist yet; the UI document still shows `FIGMA_LINK_TBD`. | T-54 follow-up, T-66 (Sprint 2 submission) | Duhan Kaan Şenol | 20 November 2026 (action A-03) | Open – carried from Sprint 2 |
| B-02 | 2026-11-15 (Sprint 3) | The CI workflow has never run on GitHub, and the required status checks are not set. All CI results are local results. Since T-47 this also holds for the job `e2e`. | FR-72, AC-19.2, AC-20.4, T-72, T-73, T-89, T-90 | Ali Kaan Demiralp | Before T-72 – `TODO(SM)`: date | Open – carried from Sprint 3 |
| B-03 | 2026-11-15 (Sprint 3) | `.nvmrc`, `engines` and both Dockerfiles say Node 20, but the test tooling needs Node 22 or newer; the CI jobs `test` and `e2e` are pinned to Node 24. | CI jobs `test` and `e2e`, ADR-0001, README | Ali Kaan Demiralp | – | **Closed** by a written decision: two Node versions are kept on purpose for `v1.0.0` ([ADR-0007](../adr/0007-node-versions-for-product-and-test-tooling.md), commit `feb22f4`, T-78). The versions were not made equal; see action A-09. |
| B-04 | 2026-11-15 (Sprint 3) | The API starts with the placeholder `JWT_SECRET` of `.env.example`; with it a learner can sign an admin token (DEV-01, High). | Demonstration, T-76 | Ali Kaan Demiralp | – | **Closed.** The API refuses to start when the secret is missing, shorter than 32 characters or starts with `change-me` (commit `d0dd7e1`, T-76; [Security Review](../final/Security-Review.md), finding F-01; ADR-0006). Every member needs a real value in the own `.env`. |
| B-05 | 2026-11-17 | No usability session was held. The evaluation report is a draft without results, so NFR-07 and NFR-08 cannot be judged. | T-80, [Requirements Traceability](../final/Requirements-Traceability.md) (NFR-07, NFR-08), T-89, defence slide on usability | Duhan Kaan Şenol | `TODO(SM)` | Open |
| B-06 | 2026-11-17 | The response time under load (NFR-03) was never measured. The test plan gave the k6 script to T-74, but no task had the file in its list (TD-15). | Final quality gate, T-89 | Erol Yağız Gemalmaz | `TODO(SM)` | Open – measure it, or the Product Owner accepts it as a known limitation in the submission |
| `TODO(SM)` | `TODO(SM)` | `TODO(SM)` | `TODO(SM)` | `TODO(SM)` | `TODO(SM)` | `TODO(SM)` |

Not in the register, because they stop no task: defect E2E-D01 (Low, owner Duhan Kaan Şenol; fixed on 17 November, action A-18 done) and the correction of the test plan (DEV-03, owner Erol Yağız Gemalmaz). Both are action items of the project retrospective (section 8).

---

## 5 Before the sprint is closed

- [ ] Every `TODO(SM)` in this file is replaced or its row is removed.
- [ ] The optional scope check of section 3.3 has a date and a decision of the Product Owner.
- [ ] The last stand-up before the defence (section 3.5) is filled.
- [ ] Every blocker of section 4 has one owner and the status *Closed*, or is named as a known limitation in the final submission (T-89).
- [ ] The version in the header is set to 1.0 and the date to the day of the last stand-up.
