# Sprint 3 Submission Document

| Field | Value |
|---|---|
| Project | PhishGuard Trainer – a phishing-awareness simulator |
| Team | SENG 321 Software Engineering – Team 16 |
| Sprint | 3 (MVP) – deadline 14 December 2026 23:59 |
| Submission date | 14 December 2026 |
| Owner | Furkan Berkay Öztürk (`Areca0`) – Scrum Master |
| Related tasks | T-72 (this document), T-70 (unit-test and coverage report), T-71 (MVP acceptance walkthrough), T-52-S3 (stand-ups and retrospective), T-73 (release `v0.3.0`) |

Values marked **Pending** were not available or not verifiable when this document was written. Nothing in this document is estimated. Every CI and coverage figure comes from a real run that is linked here.

---

## 1 Project Information

| Item | Value |
|---|---|
| Repository | [seng321-team16/phishguard-trainer](https://github.com/seng321-team16/phishguard-trainer) |
| Default branch | `develop` |
| Code state described here | `develop` at commit [`0577f1b`](https://github.com/seng321-team16/phishguard-trainer/commit/0577f1bb45af36f9d506ed597f60edd02ddccb98) (merge of PR #166, the last Sprint 3 feature task) |
| Release tag | `v0.3.0`. **Pending:** the tag and the release are created in T-73, after this document is merged. Link once created: [v0.3.0](https://github.com/seng321-team16/phishguard-trainer/releases/tag/v0.3.0) |
| Previous releases | [v0.1.0](https://github.com/seng321-team16/phishguard-trainer/releases/tag/v0.1.0) (Sprint 1), [v0.2.0](https://github.com/seng321-team16/phishguard-trainer/releases/tag/v0.2.0) (Sprint 2) |
| Project board | [GitHub Projects – Sprint Board](https://github.com/orgs/seng321-team16/projects/1) |
| Deployed instance | None. The MVP is not hosted. It runs locally with Docker Compose (section 8). |

---

## 2 Team Members and Responsibilities

| Member | GitHub | Role | Primary responsibilities |
|---|---|---|---|
| Ali Kaan Demiralp | [`dalikaan`](https://github.com/dalikaan) | Lead Software Architect and Technical Lead; DevOps and CI/CD Engineer | Architecture, OpenAPI contract, API implementation, security design, Docker, CI/CD, code review leadership |
| Murat Yatağan | [`myatagan`](https://github.com/myatagan) | Product Owner | Product vision, backlog ownership and prioritisation, acceptance decisions, scenario content |
| Furkan Berkay Öztürk | [`Areca0`](https://github.com/Areca0) | Scrum Master and Agile Process Coach | Agile process, stand-ups, retrospectives, board administration, review coordination, administrator scenario-management interface |
| Duhan Kaan Şenol | [`ThatsKafiBRO`](https://github.com/ThatsKafiBRO) | Requirements and UX Engineer | Requirements, acceptance criteria, UX design, learner web interface, MVP acceptance walkthrough |
| Erol Yağız Gemalmaz | [`ygzgemalmaz`](https://github.com/ygzgemalmaz) | Quality Assurance and Test Automation Engineer | Test strategy, automated tests, coverage monitoring, test reporting |

References: [Team Roles and RACI Matrix](../sprint-1/04-Team-Roles-and-RACI.md), [Individual Contributions](../../CONTRIBUTIONS.md).

---

## 3 MVP Feature List

The MVP scope is the 18 Must stories of the [Refined Product Backlog](../sprint-2/03-Refined-Product-Backlog.md). The verdict column is the result of the [MVP Acceptance Walkthrough](MVP-Acceptance-Walkthrough.md) (T-71), in which all 80 acceptance criteria were checked against the running system.

| Epic | Story | Feature | Walkthrough verdict |
|---|---|---|---|
| E1 Accounts and security | [US-01 #3](https://github.com/seng321-team16/phishguard-trainer/issues/3) | Register an account (Argon2id password hashing) | Accepted |
| | [US-02 #4](https://github.com/seng321-team16/phishguard-trainer/issues/4) | Log in and out (JWT, token kept in memory only) | Accepted |
| | [US-03 #5](https://github.com/seng321-team16/phishguard-trainer/issues/5) | Role-based access control and ownership guard | Accepted |
| | [US-04 #6](https://github.com/seng321-team16/phishguard-trainer/issues/6) | Rate limiting of failed logins | Accepted; the Should part (registration limit, AC-04.5) is not built |
| | [US-05 #7](https://github.com/seng321-team16/phishguard-trainer/issues/7) | Request validation against the OpenAPI contract, `problem+json` errors | Accepted |
| E2 Scenario library | [US-06 #8](https://github.com/seng321-team16/phishguard-trainer/issues/8) | 30 seed scenarios with an idempotent seed script | Accepted |
| E3 Training session | [US-08 #10](https://github.com/seng321-team16/phishguard-trainer/issues/10) | Start a session (random selection, no answer key sent) | Accepted |
| | [US-09 #11](https://github.com/seng321-team16/phishguard-trainer/issues/11) | Inbox-style scenario view, responsive layout | Accepted |
| | [US-10 #12](https://github.com/seng321-team16/phishguard-trainer/issues/12) | Submit a verdict and get feedback with indicators | Accepted |
| | [US-11 #13](https://github.com/seng321-team16/phishguard-trainer/issues/13) | Scoring and session completion | Accepted |
| | [US-12 #14](https://github.com/seng321-team16/phishguard-trainer/issues/14) | Session summary screen | Accepted |
| E4 Progress | [US-13 #15](https://github.com/seng321-team16/phishguard-trainer/issues/15) | Score history with trend | Accepted; the Could part (chart, AC-13.5) is not built |
| E5 Admin dashboard | [US-14 #16](https://github.com/seng321-team16/phishguard-trainer/issues/16) | Scenario data model, admin CRUD API and audit events | Accepted |
| | [US-15 #17](https://github.com/seng321-team16/phishguard-trainer/issues/17) | Admin scenario table, create/edit form with preview, delete confirmation | Accepted (UI completed by T-35, T-36, T-37 after the walkthrough; see section 9) |
| | [US-17 #19](https://github.com/seng321-team16/phishguard-trainer/issues/19) | Bootstrap the first administrator from the environment | Accepted |
| E6 Platform and quality | [US-18 #20](https://github.com/seng321-team16/phishguard-trainer/issues/20) | One-command Docker deployment | Accepted |
| | [US-19 #21](https://github.com/seng321-team16/phishguard-trainer/issues/21) | CI pipeline | Workflow runs and passes (section 4). **Pending:** AC-19.2, the CI jobs are not yet required status checks of the branch rules |
| | [US-20 #22](https://github.com/seng321-team16/phishguard-trainer/issues/22) | Test suite and test plan | Tests pass (section 5). **Pending:** DEV-03 (out-of-date file names in the test plan) and AC-20.4 (CI coverage artefact) |

Delivered beyond the Must scope: [US-07 #9](https://github.com/seng321-team16/phishguard-trainer/issues/9) indicator vocabulary (T-18), [US-21 #23](https://github.com/seng321-team16/phishguard-trainer/issues/23) OpenAPI mock and contract lint (T-48, T-44), [US-22 #24](https://github.com/seng321-team16/phishguard-trainer/issues/24) dependency audit and licence check (T-49).

Not in the MVP (planned for the Final sprint or later): US-16 administrator statistics, US-23 static analysis, US-24 forgot-password flow, US-25 difficulty filter.

---

## 4 CI Pipeline

The workflow [`.github/workflows/ci.yml`](../../.github/workflows/ci.yml) runs on every pull request and on every push to `develop` and `main`. It has five jobs: `lint` (ESLint, Prettier, Spectral OpenAPI lint), `test` (unit tests with the coverage gate), `build` (type check and production build), `docker` (builds the `api` and `web` images) and `audit` (production `npm audit` gate and licence check).

**Latest green run on `develop`** (from `gh run list --branch develop`, 14 December 2026):

| Item | Value |
|---|---|
| Run | [CI run #49376328690](https://github.com/seng321-team16/phishguard-trainer/actions/runs/49376328690) |
| Trigger | Push to `develop`, merge of PR #166, commit `0577f1b` |
| Result | **Success.** All five jobs passed. |
| Jobs | [test](https://github.com/seng321-team16/phishguard-trainer/actions/runs/49376328690/job/151962597772) · [lint](https://github.com/seng321-team16/phishguard-trainer/actions/runs/49376328690/job/151962598486) · [build](https://github.com/seng321-team16/phishguard-trainer/actions/runs/49376328690/job/151962606183) · [docker](https://github.com/seng321-team16/phishguard-trainer/actions/runs/49376328690/job/151962598194) · [audit](https://github.com/seng321-team16/phishguard-trainer/actions/runs/49376328690/job/151962598490) |
| Artefacts | `licences` (licence list of the `audit` job) |

Limits of the current pipeline (stated so that the CI result is not over-read):

- The `test` job does not start PostgreSQL and does not set `TEST_DATABASE_URL`. The database-backed integration suites skip themselves in CI (444 skipped tests in the API workspace). They were run locally against the `db-test` database for the T-70 report.
- The `test` job prints the coverage table in its log but does not upload the coverage folder as an artefact. **Pending:** a `coverage` artefact (AC-20.4).
- **Pending:** the branch rules of `develop` require a pull request and block force pushes and deletion, but the five CI jobs are not yet required status checks (AC-19.2).

---

## 5 Test Report

### 5.1 CI run #49376328690 (`develop`, commit `0577f1b`)

| Workspace | Test files | Tests passed | Skipped | Todo | Failed |
|---|---|---|---|---|---|
| `api` | 36 passed, 9 skipped (45) | 655 | 444 (need a database) | 1 (registration rate limit, DEV-04) | 0 |
| `web` | 17 passed (17) | 319 | 0 | 0 | 0 |
| **Total** | | **974** | 444 | 1 | **0** |

### 5.2 Full local run with the database (T-70)

The [Unit-Test and Coverage Report](Unit-Test-and-Coverage-Report.md) (T-70, Erol Yağız Gemalmaz) also records a local run with `TEST_DATABASE_URL` set (run B, commit `f277a26`): 1 405 passing tests, 0 failures. All 64 automated test cases planned for Sprint 3 pass, including the three security cases of D-16 (role/IDOR, login rate limit, no answer key at session start). That run predates T-35, T-36 and T-37. It has not been repeated on `0577f1b`.

### 5.3 Note on a local re-run for this document

On 14 December 2026 the unit run was repeated locally on `0577f1b` (Windows, Node.js 26.13.1). The `api` results were the same as in CI. In `web`, 3 of 319 tests failed (`App.test.tsx` focus check, two token-storage checks in `guards.test.tsx` and `LoginPage.test.tsx`). They pass in CI on Node.js 24, the version the project uses. **Pending:** check these tests on Node.js 26 before the version is raised.

---

## 6 Coverage

The gate is the line coverage of the unit tests over `api` + `web` (decision D-07, NFR-29: at least 50 %). Each workspace enforces `thresholds: { lines: 80 }` in its Vitest configuration (`api/vitest.config.ts`, `web/vite.config.ts`; T-45, PRs #143 and #156).

| Workspace | Lines (CI run #49376328690) | Statements | Branches | Functions | Gate |
|---|---|---|---|---|---|
| `api` | **93.70 %** (595 / 635) | 92.74 % | 91.94 % | 88.20 % | pass (≥ 80 %) |
| `web` | **98.27 %** (913 / 929) | 97.08 % | 92.04 % | 99.28 % | pass (≥ 80 %) |
| **`api` + `web`** | **96.42 %** (1 508 / 1 564) | | | | **pass (≥ 50 %)** |

The percentages are copied from the coverage table in the log of the [`test` job](https://github.com/seng321-team16/phishguard-trainer/actions/runs/49376328690/job/151962597772). The line counts come from the `coverage-summary.json` of the local re-run on the same commit, whose line percentages are the same as in CI. The combined value is covered lines ÷ executable lines over both workspaces.

**Where the coverage report is:**

- Analysis per folder and per file, uncovered areas and risk: [Unit-Test-and-Coverage-Report.md](Unit-Test-and-Coverage-Report.md) / [PDF](Unit-Test-and-Coverage-Report.pdf), sections 4 and 7.
- Coverage table of each CI run: the log of the `test` job, step *Unit tests with coverage gate*.
- HTML report: `npm run test:coverage` writes `coverage/api/lcov-report/index.html` and `coverage/web/lcov-report/index.html` (not committed).

---

## 7 Sprint 3 Issues and Pull Requests per Member

Sprint 3 covers the work after the `v0.2.0` release (PR #79). Reviewers are the members who approved the pull request on GitHub.

### 7.1 Ali Kaan Demiralp (`dalikaan`)

| Task | Issue | Pull request | Reviewer | Status |
|---|---|---|---|---|
| T-44 CI workflow | [#113](https://github.com/seng321-team16/phishguard-trainer/issues/113) | [#114](https://github.com/seng321-team16/phishguard-trainer/pull/114) | Erol | Merged |
| T-12 Finalise OpenAPI contract | [#115](https://github.com/seng321-team16/phishguard-trainer/issues/115) | [#119](https://github.com/seng321-team16/phishguard-trainer/pull/119) | Duhan | Merged |
| T-18 Indicator vocabulary | [#111](https://github.com/seng321-team16/phishguard-trainer/issues/111) | [#120](https://github.com/seng321-team16/phishguard-trainer/pull/120) | Erol | Merged |
| T-13, T-12 Error handling, request validation | [#97](https://github.com/seng321-team16/phishguard-trainer/issues/97), [#98](https://github.com/seng321-team16/phishguard-trainer/issues/98) | [#121](https://github.com/seng321-team16/phishguard-trainer/pull/121) | Erol | Merged |
| T-65, T-02, T-05, T-08, T-10, T-40 Domain schema, auth, RBAC, rate limit, admin bootstrap | [#96](https://github.com/seng321-team16/phishguard-trainer/issues/96), [#99](https://github.com/seng321-team16/phishguard-trainer/issues/99) – [#103](https://github.com/seng321-team16/phishguard-trainer/issues/103) | [#122](https://github.com/seng321-team16/phishguard-trainer/pull/122) | Erol | Merged |
| T-19, T-20, T-24, T-27, T-30 Training session and results | [#104](https://github.com/seng321-team16/phishguard-trainer/issues/104) – [#108](https://github.com/seng321-team16/phishguard-trainer/issues/108) | [#123](https://github.com/seng321-team16/phishguard-trainer/pull/123) | Erol | Merged |
| T-32, T-33 Admin CRUD and audit events | [#109](https://github.com/seng321-team16/phishguard-trainer/issues/109), [#110](https://github.com/seng321-team16/phishguard-trainer/issues/110) | [#124](https://github.com/seng321-team16/phishguard-trainer/pull/124) | Erol | Merged |
| T-27 Quality clean-up | – | [#125](https://github.com/seng321-team16/phishguard-trainer/pull/125) | Erol | Merged |
| T-45 API coverage gate | [#142](https://github.com/seng321-team16/phishguard-trainer/issues/142) | [#143](https://github.com/seng321-team16/phishguard-trainer/pull/143) | Erol | Merged |
| T-49 Dependency audit and licence check | [#144](https://github.com/seng321-team16/phishguard-trainer/issues/144) | [#145](https://github.com/seng321-team16/phishguard-trainer/pull/145) | Erol | Merged |
| Migrate service in Docker Compose | [#146](https://github.com/seng321-team16/phishguard-trainer/issues/146) | [#147](https://github.com/seng321-team16/phishguard-trainer/pull/147) | Erol | Merged |
| T-45 Web coverage gate | – | [#156](https://github.com/seng321-team16/phishguard-trainer/pull/156) | Erol | Merged |
| T-57 Decision log | – | [#157](https://github.com/seng321-team16/phishguard-trainer/pull/157) | Murat | Merged |
| T-15, T-16 Seed scenarios and seed script | [#112](https://github.com/seng321-team16/phishguard-trainer/issues/112) | [#158](https://github.com/seng321-team16/phishguard-trainer/pull/158) | Murat | Merged |
| Sync `main` into `develop`; Dependabot grouping | – | [#84](https://github.com/seng321-team16/phishguard-trainer/pull/84), [#95](https://github.com/seng321-team16/phishguard-trainer/pull/95) | Duhan, Erol | Merged |

Reviews approved: #94, #116, #127, #129, #131, #133, #135, #137, #139, #141, #149, #151, #153, #155, #160, #162, #164, #166.

### 7.2 Murat Yatağan (`myatagan`)

| Task | Issue | Pull request | Status |
|---|---|---|---|
| T-16 Seed script (assignee) | [#112](https://github.com/seng321-team16/phishguard-trainer/issues/112) | Delivered in [#158](https://github.com/seng321-team16/phishguard-trainer/pull/158) (author Ali), approved by Murat | Merged |
| T-57 Decision log (Product Owner decisions) | – | [#157](https://github.com/seng321-team16/phishguard-trainer/pull/157) (author Ali), approved by Murat | Merged |

Reviews approved: #157, #158. No Sprint 3 pull request is authored by Murat on GitHub. **Pending:** Murat's own Sprint 3 section in `CONTRIBUTIONS.md` (T-68-S3).

### 7.3 Furkan Berkay Öztürk (`Areca0`)

| Task | Issue | Pull request | Reviewer | Status |
|---|---|---|---|---|
| T-52-S3 Stand-up log and retrospective | [#148](https://github.com/seng321-team16/phishguard-trainer/issues/148) | [#149](https://github.com/seng321-team16/phishguard-trainer/pull/149) | Ali | Merged |
| T-17 Scenario review (fictional domains, realism) | [#159](https://github.com/seng321-team16/phishguard-trainer/issues/159) | [#160](https://github.com/seng321-team16/phishguard-trainer/pull/160) | Ali | Merged |
| T-35 Admin scenario table | [#161](https://github.com/seng321-team16/phishguard-trainer/issues/161) | [#162](https://github.com/seng321-team16/phishguard-trainer/pull/162) | Ali | Merged |
| T-36 Admin create/edit form with preview | [#163](https://github.com/seng321-team16/phishguard-trainer/issues/163) | [#164](https://github.com/seng321-team16/phishguard-trainer/pull/164) | Ali | Merged |
| T-37 Delete confirmation | [#165](https://github.com/seng321-team16/phishguard-trainer/issues/165) | [#166](https://github.com/seng321-team16/phishguard-trainer/pull/166) | Ali | Merged |
| T-72 Sprint 3 submission (this document) | Pending | Pending | Pending | In progress |

Reviews approved: #151, #153, #155.

### 7.4 Duhan Kaan Şenol (`ThatsKafiBRO`)

| Task | Issue | Pull request | Reviewer | Status |
|---|---|---|---|---|
| T-69 Web app shell | [#85](https://github.com/seng321-team16/phishguard-trainer/issues/85) | [#94](https://github.com/seng321-team16/phishguard-trainer/pull/94) | Ali | Merged |
| T-03 Registration form | [#86](https://github.com/seng321-team16/phishguard-trainer/issues/86) | [#94](https://github.com/seng321-team16/phishguard-trainer/pull/94) | Ali | Merged |
| T-06 Login form and token handling | [#87](https://github.com/seng321-team16/phishguard-trainer/issues/87) | [#94](https://github.com/seng321-team16/phishguard-trainer/pull/94) | Ali | Merged |
| T-22 Inbox scenario view | [#88](https://github.com/seng321-team16/phishguard-trainer/issues/88) | [#94](https://github.com/seng321-team16/phishguard-trainer/pull/94) | Ali | Merged |
| T-23 Responsive training layout | [#89](https://github.com/seng321-team16/phishguard-trainer/issues/89) | [#94](https://github.com/seng321-team16/phishguard-trainer/pull/94) | Ali | Merged |
| T-25 Verdict controls and feedback panel | [#90](https://github.com/seng321-team16/phishguard-trainer/issues/90) | [#94](https://github.com/seng321-team16/phishguard-trainer/pull/94) | Ali | Merged |
| T-29 Session summary screen | [#91](https://github.com/seng321-team16/phishguard-trainer/issues/91) | [#94](https://github.com/seng321-team16/phishguard-trainer/pull/94) | Ali | Merged |
| T-31 Score history view | [#92](https://github.com/seng321-team16/phishguard-trainer/issues/92) | [#94](https://github.com/seng321-team16/phishguard-trainer/pull/94) | Ali | Merged |
| T-71 MVP acceptance walkthrough | [#93](https://github.com/seng321-team16/phishguard-trainer/issues/93) | [#94](https://github.com/seng321-team16/phishguard-trainer/pull/94) | Ali | Merged |

Reviews approved: #84, #119.

### 7.5 Erol Yağız Gemalmaz (`ygzgemalmaz`)

| Task | Issue | Pull request | Reviewer | Status |
|---|---|---|---|---|
| T-04 Registration tests | [#126](https://github.com/seng321-team16/phishguard-trainer/issues/126) | [#127](https://github.com/seng321-team16/phishguard-trainer/pull/127) | Ali | Merged |
| T-07 Authentication tests | [#128](https://github.com/seng321-team16/phishguard-trainer/issues/128) | [#129](https://github.com/seng321-team16/phishguard-trainer/pull/129) | Ali | Merged |
| T-11 Rate-limit tests | [#130](https://github.com/seng321-team16/phishguard-trainer/issues/130) | [#131](https://github.com/seng321-team16/phishguard-trainer/pull/131) | Ali | Merged |
| T-21 Answer-key leakage test | [#132](https://github.com/seng321-team16/phishguard-trainer/issues/132) | [#133](https://github.com/seng321-team16/phishguard-trainer/pull/133) | Ali | Merged |
| T-26 Duplicate-answer and ownership tests | [#134](https://github.com/seng321-team16/phishguard-trainer/issues/134) | [#135](https://github.com/seng321-team16/phishguard-trainer/pull/135) | Ali | Merged |
| T-34 Admin CRUD tests | [#136](https://github.com/seng321-team16/phishguard-trainer/issues/136) | [#137](https://github.com/seng321-team16/phishguard-trainer/pull/137) | Ali | Merged |
| T-28 Scoring unit tests | [#138](https://github.com/seng321-team16/phishguard-trainer/issues/138) | [#139](https://github.com/seng321-team16/phishguard-trainer/pull/139) | Ali | Merged |
| T-09 Role and IDOR tests | [#140](https://github.com/seng321-team16/phishguard-trainer/issues/140) | [#141](https://github.com/seng321-team16/phishguard-trainer/pull/141) | Ali | Merged |
| T-14 XSS escaping and validation tests | [#150](https://github.com/seng321-team16/phishguard-trainer/issues/150) | [#151](https://github.com/seng321-team16/phishguard-trainer/pull/151) | Ali, Furkan | Merged |
| T-70 Unit-test and coverage report | [#152](https://github.com/seng321-team16/phishguard-trainer/issues/152) | [#153](https://github.com/seng321-team16/phishguard-trainer/pull/153) | Ali, Furkan | Merged |
| T-68-S3 Contributions update | [#154](https://github.com/seng321-team16/phishguard-trainer/issues/154) | [#155](https://github.com/seng321-team16/phishguard-trainer/pull/155) | Ali, Furkan | Merged |

Reviews approved: #95, #114, #120, #121, #122, #123, #124, #125, #143, #145, #147, #156.

### 7.6 Review distribution

| Reviewer | Sprint 3 approvals |
|---|---|
| Ali | 18 |
| Erol | 12 |
| Furkan | 3 |
| Duhan | 2 |
| Murat | 2 |

Most reviews were done by Ali and Erol. The planned rotation is in section 9.1 of the [Sprint 3 retrospective](../process/sprint-3-retrospective.md). **Pending:** the comparison of planned and actual reviews and the 48-hour turnaround (retrospective section 9.3, `TODO(SM)`).

---

## 8 How to Run

Requirements: Docker with Docker Compose.

```bash
git clone https://github.com/seng321-team16/phishguard-trainer.git
cd phishguard-trainer
cp .env.example .env     # replace every change-me value (ADMIN_BOOTSTRAP_PASSWORD, JWT_SECRET, ...)
docker compose up --build
```

Open `http://localhost:8080`. The health check `GET http://localhost:8080/api/v1/health` returns `{ "status": "ok" }`. Log in with the administrator from `ADMIN_BOOTSTRAP_USERNAME` / `ADMIN_BOOTSTRAP_PASSWORD`, or register a learner account. The API refuses to start while `ADMIN_BOOTSTRAP_PASSWORD` still has the example value (see the README, *First administrator*).

Stop with `docker compose down`. Add `-v` to delete the database volume as well.

Tests:

```bash
npm ci
npm run test:coverage                         # unit tests and coverage gate
docker compose --profile test up -d db-test   # optional: database for the integration tests
# set TEST_DATABASE_URL as in .env.example, then run npm run test:coverage again
```

Full instructions: [README](../../README.md#running-the-project).

---

## 9 Sprint 3 Documents

| Document | Owner | Link |
|---|---|---|
| Unit-Test and Coverage Report (T-70) | Erol | [MD](Unit-Test-and-Coverage-Report.md) / [PDF](Unit-Test-and-Coverage-Report.pdf) |
| MVP Acceptance Walkthrough (T-71) | Duhan | [MD](MVP-Acceptance-Walkthrough.md) / [PDF](MVP-Acceptance-Walkthrough.pdf), evidence in [`evidence/`](evidence/) |
| Sprint 3 stand-up log (T-52-S3) | Furkan | [sprint-3-standups.md](../process/sprint-3-standups.md) |
| Sprint 3 retrospective (T-52-S3) | Furkan | [sprint-3-retrospective.md](../process/sprint-3-retrospective.md) |
| Decision log (T-57) | Murat, Ali | [decision-log.md](../process/decision-log.md) |
| Individual contributions | all | [CONTRIBUTIONS.md](../../CONTRIBUTIONS.md) |

The walkthrough ran on commit `41b4427`, before the admin UI tasks T-35, T-36 and T-37 were merged. Its US-15 verdict covers the state at that commit. **Pending:** a repeat of the US-15 checks on the final `develop` commit.

---

## 10 Open and Pending Items

| Item | Owner | Status |
|---|---|---|
| Release tag `v0.3.0` and GitHub release (T-73) | Furkan | Pending – after this document is merged |
| AC-19.2: CI jobs as required status checks on `develop` and `main` | Ali | Pending |
| AC-20.4: coverage folder uploaded as a CI artefact | Ali, Erol | Pending |
| Integration tests in CI (PostgreSQL service and `TEST_DATABASE_URL` in the `test` job) | Ali | Pending |
| DEV-01: API accepts the placeholder `JWT_SECRET` from `.env.example` (security, high) | Ali (T-76) | Open – not fixed on `0577f1b` |
| DEV-02: wording of AC-18.1 | Duhan (T-79) | Open |
| DEV-03: test-plan file names out of date | Erol (T-74) | Open |
| DEV-04: registration rate limit (Should) | Ali | Open – Final sprint decision |
| DEV-05: score-history chart (Could) | Duhan | Open – Final sprint decision |
| DEV-01 … DEV-05 entered as GitHub issues | Furkan | Pending |
| User-story issues US-01 … US-20 still open on the board (only US-18 is closed) | Furkan, Murat | Pending – close after the Product Owner accepts the stories at the Sprint 3 review |
| `CONTRIBUTIONS.md` Sprint 3 sections of Ali, Murat, Furkan and Duhan (T-68-S3) | each member | Pending |
| Retrospective meeting date and participants (`TODO(SM)` in the retrospective) | Furkan | Pending |
| Three `web` tests failing locally on Node.js 26 (section 5.3) | Erol | Pending |

---

## Revision history

| Version | Date | Author | Change |
|---|---|---|---|
| 1.0 | 2026-12-14 | Furkan Berkay Öztürk | Sprint 3 submission: team, MVP features, CI run #49376328690, coverage 96.42 %, test report, issues and pull requests per member, run instructions, pending items. |
