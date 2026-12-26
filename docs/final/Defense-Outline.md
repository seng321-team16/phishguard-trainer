# Defence Presentation Outline

| Field | Value |
|---|---|
| Project | PhishGuard Trainer – a phishing-awareness simulator |
| Version | 1.2 |
| Date | 2026-12-26 |
| Owner | Furkan Berkay Öztürk (`Areca0`) – Scrum Master |
| Team | SENG 321 – Team 16 |
| Related tasks | T-83 (this outline and the [demo script](Demo-Script.md)), T-84 … T-88 (personal defence notes, one per member), T-74, T-47, T-50, T-75, T-76, T-43, T-77, T-78, T-79, T-80 (the Final reports the slides quote), T-52-F (Final stand-ups and project retrospective), T-89 ([final submission](00-Final-Submission.md)) |
| Related stories | Process |

---

## 1 About this outline

| Question | Answer |
|---|---|
| What is it? | The plan of the defence presentation: one row per slide with the presenter, the content and the evidence, followed by the questions the jury is likely to ask, with short answers. |
| How is the defence built? | Part A: slides 1 to 9 (problem to architecture). Part B: the live demo of the [demo script](Demo-Script.md), 10 minutes. Part C: slides 10 to 17 (quality to conclusion). Then questions. |
| How long? | Slides: 15 minutes (planned). Demo: 10 minutes. The length of the slot given by the course is **pending** – it has not been confirmed; if it is shorter, drop the slides marked *optional*. |
| Where do the numbers come from? | Every number is quoted from a Final report of the official repository (`seng321-team16/phishguard-trainer`, `docs/final/` and `docs/process/`) with its section. **State of 26 December 2026.** Section 5 lists the numbers that changed since the first version and the points that are still open. |
| Who presents? | All five members; each presents the slides about their own work (section 2). |

The slide file itself is not part of this task. The Scrum Master builds it from section 3; every member reviews their own slides.

---

## 2 Presenters

| Member | Role | Slides | Time on slides | Demo blocks |
|---|---|---|---|---|
| Furkan Berkay Öztürk | Scrum Master | 1, 15, 16, 17 | 3:30 | 1, 5, 8 |
| Murat Yatağan | Product Owner | 2, 3 | 2:00 | 4 |
| Duhan Kaan Şenol | Requirements & UX Engineer | 4, 5, 6 | 2:45 | 3 |
| Ali Kaan Demiralp | Lead Architect, DevOps | 7, 8, 9, 12 | 3:45 | 2, 6 |
| Erol Yağız Gemalmaz | QA / Test Automation | 10, 11, 13, 14 | 3:00 | 7 |
| | | **Total** | **15:00** | 10:00 |

On slide 16 every member says one sentence about their own contribution.

---

## 3 Slide-by-slide outline

### Part A – before the demo

| # | Slide | Presenter | Time | Content | Evidence to show or name |
|---|---|---|---|---|---|
| 1 | Title | Furkan Berkay Öztürk | 0:30 | Project name, course, Team 16, the five members with their roles, the agenda in one line: problem → requirements → architecture → demo → quality → process. | – |
| 2 | Problem and goal | Murat Yatağan | 1:00 | People without security training cannot tell a phishing message from a real one, and reading rules does not train the eye. PhishGuard Trainer lets them practise: messages shown like an inbox, a verdict *phishing* or *legitimate*, feedback with the red flags at once, a score and a history. Two roles: learner and admin. Limits by intent: a local installation, no real brands, the system never sends email and never contacts real targets. Take the exact wording of the problem statement from the Sprint 1 documents. | Screenshot `docs/sprint-3/evidence/AC-10.6-feedback-panel.png` |
| 3 | Scope and backlog | Murat Yatağan | 1:00 | 25 user stories: 18 Must, 5 Should, 2 Could. Built: all Must and Should stories (two parts are missing: the registration limit of US-04 and the history chart of US-13); of the two Could stories, password reset (US-24) is not built and the difficulty filter (US-25) works in the API only. 19 written decisions (D-01 … D-19) closed the open questions before the build, for example the rounding rule of the score (D-03) and the exact seed library: 30 scenarios, 18 phishing, 12 legitimate (D-09). | Refined backlog (`docs/sprint-2/03-…`); decision log (`docs/process/decision-log.md`); [traceability matrix](Requirements-Traceability.md), section 3.13 |
| 4 | Requirements | Duhan Kaan Şenol | 1:00 | 85 functional requirements (68 Must, 12 Should, 5 Could) and 37 non-functional requirements with a measurable target each (ISO 25010 characteristics). Every requirement has a story and every story a requirement. One example followed end to end: FR-31, "the answer key is not revealed before the verdict" → criterion AC-08.4 → mapper `toScenarioPublic` → unit, integration and end-to-end test. | [Traceability matrix](Requirements-Traceability.md), sections 1 and 7 |
| 5 | Requirements: what is met | Duhan Kaan Şenol | 1:00 | Must FRs: 68 of 68 met (FR-72 and FR-76 became met in version 1.2 of the matrix: the required checks are set and the test plan is corrected). Should: 11 of 12 (FR-16, registration rate limit, accepted as not built). Could: 1 of 5 met, 1 partly met (FR-84, difficulty filter in the API only). NFRs: 34 of 37 met; the 3 others (NFR-07, NFR-08, NFR-17) are named on slide 17. A script (`scripts/trace-check.mjs`) fails when a Must requirement has no test and is not recorded as open. | [Traceability matrix](Requirements-Traceability.md), sections 1, 5 and 6 |
| 6 | UX: screens and flows | Duhan Kaan Şenol | 0:45 | 11 screens (SCR-01 … SCR-11) and 7 user flows, each step tied to an API operation. Two design choices to defend: the feedback opens next to the message, so the learner still sees the email; links are shown as text with their real target and are never clickable. Accessibility: keyboard-only journeys pass; 0 serious or critical axe violations in 46 scans (23 screens and states at two viewports). | [User flows](../sprint-2/05-User-Flows.md), sections 2 and 3; [Integration and E2E Test Report](Integration-and-E2E-Test-Report.md), sections 4 and 5 |
| 7 | Architecture: containers | Ali Kaan Demiralp | 1:00 | Four containers: the React single-page application in the browser, nginx (the only published port, 8080), the Express API (stateless, 14 operations under `/api/v1`), PostgreSQL 16 (six tables). In Docker Compose a one-shot `migrate` service applies the migrations and the seed and exits before the API starts (DIFF-17). API layering: routes → controllers → services → repositories. The request pipeline in one line: security headers → contract validation → rate limit (login) → token → role → service with ownership check → one error handler. | [Architecture – As Built](Architecture-As-Built.md), sections 3 and 4.1 (container diagram) |
| 8 | Architecture: decisions and trade-offs | Ali Kaan Demiralp | 1:00 | Four decisions: (1) contract first – `api/openapi.yaml` is validated at run time and both sides compile against generated types (ADR-0002); (2) stateless 60-minute token kept in browser memory only (ADR-0003); (3) the answer key is withheld by construction – a mapper builds the learner view field by field; (4) fail closed – the API does not start with a missing or example secret (ADR-0006). The trade-offs said openly: no server-side logout, a reload ends the login, one API process. As built versus design: same shape, same database, 19 recorded differences. | [Architecture – As Built](Architecture-As-Built.md), sections 8, 9 and 10; `docs/adr/` (ADR-0001 … ADR-0007) |
| 9 | Security | Ali Kaan Demiralp | 1:00 | Checklist review against OWASP ASVS 4.0.3 Level 1: 38 of 38 applicable items pass (31 as found, 7 fixed in the review); 5 items accepted with a reason. The most important fix: the published example `JWT_SECRET` is refused at start-up. Three controls and where they are tested: signed token with role claim; contract validation in front of every route; login rate limit per address and username. "You see two of them live in the demo." | [Security Review](Security-Review.md), sections 1, 3, 5 and 9 |

### Part B – live demo

10 minutes, all five members, following the [demo script](Demo-Script.md): one-command start, learner journey, statistics, admin scenario management, security moment (429 and 403), automated end-to-end journey. The fallback plan is section 7 of the script.

### Part C – after the demo

| # | Slide | Presenter | Time | Content | Evidence to show or name |
|---|---|---|---|---|---|
| 10 | Test strategy and results | Erol Yağız Gemalmaz | 1:00 | Four levels: unit tests (API modules), component tests (web), integration tests (HTTP request through the whole API on a real PostgreSQL), end-to-end tests (real browser on the Compose stack). Results of 26 December 2026: 1,679 unit, component and integration tests passed (1,337 API, 342 web), 0 failed, 1 `todo` (the registration rate limit, FR-16); 36 end-to-end tests passed in CI; 38 passed in the all-browser run with Firefox and Edge. The one defect the end-to-end tests found, E2E-D01 (Low), was fixed on 17 November. Line coverage: API 98.82 % (unit and integration together), web 98.31 %; the gate is 80 % in each workspace. | [Integration and E2E Test Report](Integration-and-E2E-Test-Report.md), sections 1 and 2; [Traceability matrix](Requirements-Traceability.md), section 2.4 |
| 11 | How we know the tests are enough | Erol Yağız Gemalmaz | 0:45 | Every one of the 14 API operations is tested with its documented statuses, and `operationCoverage.test.ts` compares the contract with the tests: only two documented statuses have no test, the `429` of `registerUser` and of `startSession`, because they are not built; they are listed by name, so a third gap fails the build. The three security cases: wrong role → 403, sixth failed login → 429, no answer key in `startSession`. The learner journey passes in Chromium, Firefox and Edge (NFR-35); CI runs Chromium only, at 1366×768 and 390×844. | [Integration and E2E Test Report](Integration-and-E2E-Test-Report.md), sections 3, 4, 6 and 7 |
| 12 | CI pipeline | Ali Kaan Demiralp | 0:45 | GitHub Actions, six jobs on every pull request: `lint` (ESLint, Prettier, Spectral for the contract), `test` (unit and integration tests with the 80 % coverage gate, PostgreSQL service), `build`, `docker` (both images), `audit` (`npm audit`, licence list), `e2e` (Compose stack and Playwright). All six jobs and one approval are required before a merge into `develop` and `main`. Product on Node.js 20, test jobs on Node.js 24 (ADR-0007). | `.github/workflows/ci.yml`; [final submission](00-Final-Submission.md), section 3; the [CI run](https://github.com/seng321-team16/phishguard-trainer/actions/runs/51986798427) of pull request #194 |
| 13 | Static analysis (SonarQube) | Erol Yağız Gemalmaz | 0:45 | Local SonarQube Community Build 26.12 with the default gate "Sonar way", analysis of 26 December 2026. The gate judges new code only, so the ratings of the overall code were reviewed separately. First analysis: 1 security issue (rating D), 5 reliability issues (rating D). Four were fixed in the code, two were triaged as false positives with a reason. After the fixes: **gate passed**, 0 open issues, all ratings A, coverage 95.0 %, duplication 1.4 %, technical debt 0 minutes. Say also: the figures belong to the code before US-16, T-76 and the complete end-to-end suite were merged. | [Static analysis](Static-Analysis.md), sections "Results" and "Findings and their treatment"; screenshot `docs/final/evidence/sonar-overview.png` |
| 14 | Deployment and technical debt | Erol Yağız Gemalmaz | 0:30 | *Optional.* One command: the first start on a fresh GitHub runner (download, build, healthy) took 56 s; with the images already built the stack was healthy in 20.4 s (limit 180 s). Technical debt that SonarQube does not see: seven items with impact and plan, for example no injection-flow analysis in the Community Build, the registration limit (#181), up to five Prisma clients, no request log. | [Deployment Guide](Deployment-Guide.md), section 4; [Static analysis](Static-Analysis.md), section "Technical-debt assessment" |
| 15 | Team process | Furkan Berkay Öztürk | 1:00 | Scrum with five fixed roles; three sprints after Sprint 1 (Sprint 2: requirements, design, skeleton; Sprint 3: MVP; Final: quality, reports, release). Work is cut into small tasks with one owner, a dependency list and a "done when" checklist; one task is one commit with the task, story and owner in the message; each task reaches the official repository as a pull request with a fixed reviewer rotation; every merged pull request was approved by a member who did not open it. Process records, said as they are: Sprint 2 has an asynchronous closing stand-up and retrospective (3 of 5 members answered); the Sprint 3 log and retrospective exist but still have open `TODO(SM)` fields; the Final stand-up log and the project retrospective exist and are written from the GitHub records, not from meeting minutes. Four lessons of the project retrospective: pull requests were transferred late (all 11 of the Final sprint were merged on 26 December), the workload was uneven, reviews were fast but left for the last day, and the stand-up records are incomplete. | `docs/process/` (stand-up logs, retrospectives, decision log); [project retrospective](../process/project-retrospective.md), sections 4 and 6 |
| 16 | Contributions | Furkan Berkay Öztürk, then each member | 1:15 | One row per member: role, main areas, number of tasks owned (Ali Kaan Demiralp 34, Duhan Kaan Şenol 17, Erol Yağız Gemalmaz 17, Furkan Berkay Öztürk 12, Murat Yatağan 8, plus one personal task per member in each sprint). Each member says one sentence about their own part (section 4). Pull requests merged and approved per member, **snapshot through pull request #196** from the project retrospective: Ali Kaan Demiralp 40 merged / 41 approvals, Erol Yağız Gemalmaz 14 / 16, Furkan Berkay Öztürk 12 / 12, Duhan Kaan Şenol 11 / 11, Murat Yatağan 3 / 8 (80 pull requests, 88 approvals). Label the numbers on the slide as that snapshot. | Task list of the project; [project retrospective](../process/project-retrospective.md), section 4; [CONTRIBUTIONS.md](../../CONTRIBUTIONS.md) |
| 17 | Known limits and conclusion | Furkan Berkay Öztürk | 0:45 | What is not done, said before the jury asks: the usability sessions were not held, so NFR-07 and NFR-08 are open and there is no SUS score; registration is not rate limited (FR-16, accepted, issue #181); password reset (US-24) and the history chart (FR-51) are not built, the difficulty filter (US-25) works in the API only; NFR-17 stays open until the defect query on the release day. What is now measured: NFR-03 with 20 learners, p95 start 39 ms, answer 31 ms, complete 31 ms, 0 failed requests; NFR-16, 0 records lost after a restart. No open defect (E2E-D01, Low, was fixed on 17 November). Then one closing sentence: what works and how we know. Name the release `v1.0.0` as released only if the tag exists on the defence day (section 5, item 11). | [Traceability matrix](Requirements-Traceability.md), section 5; [Integration and E2E Test Report](Integration-and-E2E-Test-Report.md), section 5; [final submission](00-Final-Submission.md), section 4; [Architecture – As Built](Architecture-As-Built.md), section 10.4 |

---

## 4 One sentence per member (slide 16)

A proposal; every member replaces it with their own words in their personal defence notes (T-84 … T-88).

| Member | Sentence |
|---|---|
| Ali Kaan Demiralp | "I designed the architecture and the API contract, built the API with its security controls, the Docker set-up and the CI pipeline, and I did the security review and the technical-debt fixes." |
| Murat Yatağan | "As Product Owner I kept the backlog and the decision log, wrote the indicator vocabulary and the 30 seed scenarios, and built the admin statistics." |
| Furkan Berkay Öztürk | "As Scrum Master I ran the stand-ups, retrospectives and sprint submissions, reviewed the scenario content, and built the admin screens for scenario management." |
| Duhan Kaan Şenol | "I wrote the requirements specification, the quality measures and the user flows, designed the screens, built the learner side of the web application, and traced every requirement to its test." |
| Erol Yağız Gemalmaz | "I wrote the test plan and the story tests, completed the integration and end-to-end suites, ran the SonarQube scan and verified the one-command start on a clean machine." |

---

## 5 Numbers that must be checked again before the defence

The outline was first written on 16 November 2026; the deadline of the Final sprint is 27 December 2026. The column *State on 16 November 2026* is kept as it was written; the column *State on 26 December 2026* was checked against the official repository on that day. A slide must show the state of the defence day, not of this table: check the points that are still open once more before the defence.

| # | Point | State on 16 November 2026 | State on 26 December 2026 | Slide | Who updates |
|---|---|---|---|---|---|
| 1 | CI on GitHub | The workflow is complete and its commands pass locally, but no run on GitHub was seen from the working repository, and the required status checks are a repository setting that nobody could confirm (FR-72 partly met). | **Closed.** CI runs on GitHub since 13 December; `lint`, `test`, `build`, `docker`, `audit` and `e2e` and one approval are required on `develop` and `main` (FR-72 met). [Final stand-up log](../process/final-standups.md), B-02; [final submission](00-Final-Submission.md), section 3. | 12 | Ali Kaan Demiralp |
| 2 | Usability evaluation | Method and material are ready; **no session was held and there are no results**. NFR-07 and NFR-08 are open. Never show a SUS score that was not measured. | **Still open.** No usability session was held; NFR-07 and NFR-08 are open and no SUS score exists. [Usability evaluation](Usability-Evaluation.md), section 1 (version 0.1). | 6, 17 | Duhan Kaan Şenol |
| 3 | Load test | NFR-03 (p95 ≤ 300 ms with 20 users) was never measured; the k6 script does not exist. | **Measured.** `npm run perf`, 20 learners for 2 minutes: p95 session start 39 ms, answer 31 ms, complete 31 ms; 0 failed requests. [Test report](Integration-and-E2E-Test-Report.md), section 5. | 17 | Erol Yağız Gemalmaz |
| 4 | Test plan file names | The security-case table of the test plan names planned files (FR-76 partly met, TD-14). | **Closed.** The test plan was corrected with pull request #197 (action A-10); FR-76 is met. [Traceability](Requirements-Traceability.md), revision 1.2. | 5 | Erol Yağız Gemalmaz |
| 5 | Defect E2E-D01 | Was open and Low on 16 November (*Next scenario* button cut off at 1366×768 for 3 of 30 seed scenarios). **Fixed on 17 November 2026** by a fix of T-25: 29 of 29 end-to-end tests pass, no expected failure, no open defect. | **Fixed on 17 November 2026.** NFR-09: the feedback is visible at 1366×768 for 30 of 30 seed scenarios. [Test report](Integration-and-E2E-Test-Report.md), section 5. | 10, 17 | Duhan Kaan Şenol |
| 6 | SonarQube | Gate passed in the scan of 16 November. It is run by hand; scan again before the tag `v1.0.0`. | Analysis of 26 December 2026: gate "Sonar way" passed, 0 open issues, all ratings A. The figures belong to the code before US-16, T-76 and the complete end-to-end suite were merged; the scan is still run by hand (L-12). [Static analysis](Static-Analysis.md). | 13 | Erol Yağız Gemalmaz |
| 7 | Test totals | 1 645 + 29 are the numbers at commit `e4b0c69`. Tasks after it may add tests. | 1,679 unit, component and integration tests passed, 1 `todo`; 36 end-to-end tests passed in CI, 38 in the all-browser run; line coverage API 98.82 %, web 98.31 %, gates 80 %. Login screen load time 58 ms. [Test report](Integration-and-E2E-Test-Report.md), sections 1 and 5. | 10 | Erol Yağız Gemalmaz |
| 8 | Restart check and defect query | NFR-16 partly met (record check after a restart not recorded); NFR-17 open until the defect query on the release day. | NFR-16 **met**: `npm run restart-check`, 0 records lost. NFR-17 **still open** until the defect query on the release day. [Test report](Integration-and-E2E-Test-Report.md), section 5; [Traceability](Requirements-Traceability.md), section 5.2. | 17 | Erol Yağız Gemalmaz, Furkan Berkay Öztürk |
| 9 | Contribution numbers | Pull requests and reviews exist only after the transfer to the official repository. | Numbers per member exist as a **snapshot through pull request #196** in the [project retrospective](../process/project-retrospective.md), section 4. The Scrum Master's update of `CONTRIBUTIONS.md` is pull request #199, open and awaiting review. | 16 | Furkan Berkay Öztürk |
| 10 | Stand-up logs and retrospectives | The Sprint 2 and Sprint 3 files are drafts with `TODO(SM)` marks; the Final ones (T-52-F) do not exist yet. | Sprint 2: stand-up and retrospective files exist. Sprint 3: both files exist but still contain incomplete `TODO(SM)` fields. Final: the stand-up log and the project retrospective exist; they are based on the GitHub records, not on meeting minutes. | 15 | Furkan Berkay Öztürk |
| 11 | Release `v1.0.0` | – (not listed in version 1.0) | **Pending.** The final submission links the release, but on 26 December 2026 the official repository has only the tags `v0.1.0`, `v0.2.0` and `v0.3.0`; `v0.3.0` is the latest GitHub release. Do not say that `v1.0.0` is released before the tag is seen. | 17; demo script, section 4.1 | Furkan Berkay Öztürk |

---

## 6 Likely jury questions with short answers

*Answers by* names the member who answers first. The numbers have the same date as section 5.

### 6.1 Problem, scope and requirements

| # | Question | Short answer | Answers | Source |
|---|---|---|---|---|
| Q1 | Who is the user and what is the benefit? | A person without security training. They practise on realistic but invented messages and learn the red flags from the feedback after every verdict; the history shows whether they improve. | Murat Yatağan | Slide 2 |
| Q2 | Why no real brands or real phishing mails? | It is a rule of the project (FR-23): only invented brands and reserved domains such as `example.com`, no logo, no link that works. A training tool must not copy a real company or lead anybody to a real address. A test of the seed file checks the domains. | Murat Yatağan | Traceability, FR-23 |
| Q3 | How did you decide what is Must, Should and Could? | The priorities are those of the refined backlog: 18 Must, 5 Should and 2 Could stories. All Must and Should stories were built; the two Could stories were optional tasks of the Final sprint: US-24 was not built, and US-25 exists in the API only. The Product Owner adds the reasoning of the backlog in their own words (T-85). | Murat Yatağan | Refined backlog |
| Q4 | Are all requirements implemented? | No, and we can say exactly which. Must: 68 of 68 met. Should: 11 of 12 (FR-16). Could: 1 of 5 met, 1 partly met (FR-84). NFRs: 34 of 37; NFR-07, NFR-08 and NFR-17 are open. | Duhan Kaan Şenol | Traceability, sections 1 and 5 |
| Q5 | How do you know a requirement is really tested? | Tests carry the acceptance-criterion identifier in their name; the trace-check script reads the SRS, the matrix and 89 test files and fails when a Must FR has no test. It was tried against six broken copies of the matrix and failed each time. | Duhan Kaan Şenol | Traceability, section 6 |
| Q6 | Did real users test it? What is the SUS score? | No. On 26 December 2026 no usability session has been held, NFR-07 and NFR-08 are open, and no SUS score exists (section 5, item 2). "The method and material are ready, the sessions were not held; we do not report a score we did not measure." | Duhan Kaan Şenol | Usability Evaluation, section 1 |

### 6.2 Architecture and security

| # | Question | Short answer | Answers | Source |
|---|---|---|---|---|
| Q7 | Why one language and a monorepo? | TypeScript on both sides: every member can review every change, and the web client compiles against types generated from the API contract. | Ali Kaan Demiralp | ADR-0001 |
| Q8 | What does "contract first" give you? | One source of truth. The API rejects any request that does not match `api/openapi.yaml` before it reaches a controller, the tests validate every response against it, and a client mistake is a compile error. | Ali Kaan Demiralp | ADR-0002 |
| Q9 | Why a JWT in memory and not a cookie or `localStorage`? | An injected script cannot read the token from storage, and without a cookie there is no cross-site request forgery. The price: a reload ends the login and there is no server-side logout; a token lives 60 minutes at most. | Ali Kaan Demiralp | ADR-0003; As-Built, section 10.2 |
| Q10 | How can a learner not become an admin? | The role is a claim in the signed token and is checked on the server on every request. A `role` field in the registration body is rejected with 400. Changed payload, algorithm `none` or another key give 401. And the API refuses to start with the published example key. | Ali Kaan Demiralp | Security Review, V3.5.3, V4.1.2 |
| Q11 | What is IDOR and how do you prevent it? | Using the identifier of somebody else's object. Every session operation checks in the service that the session belongs to the caller before anything is read; another user gets 403. Tested with two users on the real database: 0 cross-user requests succeed. | Ali Kaan Demiralp | Security Review, V4.2.1 |
| Q12 | How are passwords stored? | Only as Argon2id hashes (19 MiB, 2 passes). A test proves that the password and the hash appear in no response and in no log line. | Ali Kaan Demiralp | Security Review, V2.4.1, V7.1.1 |
| Q13 | How does the rate limit work, and what are its limits? | Five failed logins per 60 seconds for one client address and username, then 429 with `Retry-After`; successful logins are not counted. The counters are in the memory of one process: they are lost on a restart and not shared between instances. Registration is not limited. | Ali Kaan Demiralp | ADR-0004; As-Built, L-03, L-04 |
| Q14 | The contract declares 429 for registration and session start, but the code never sends it. Why? | It is a known, recorded gap. The registration limit is a Should requirement that was not built; the security review accepted it because registration gives only the learner role and an installation holds no real data. The two entries stay visible in a test list. Follow-up after `v1.0.0`: build it or remove the two responses. | Ali Kaan Demiralp | Security Review, O-01 |
| Q15 | How do you prevent cross-site scripting through scenario text? | Scenario text is rendered as text nodes; the web code has no raw-HTML rendering at all (a test checks it); the Content-Security-Policy allows scripts from our own origin only. | Duhan Kaan Şenol | Security Review, V5.3.3, V10.3.2 |
| Q16 | What differs from your Sprint 2 design? | The shape and the database are as designed. 19 differences are recorded, seven of them change behaviour or a design rule, for example: the rate limit counts failed logins only, the API writes no request log, and each route module creates its own database client (up to five connection pools). | Ali Kaan Demiralp | As-Built, section 8 |
| Q17 | Was it penetration-tested? | No. It is a checklist review with automated tests on a local stack; no penetration test and no fuzzing. | Ali Kaan Demiralp | Security Review, section 8 |
| Q18 | Is it deployed somewhere? | No public installation. It is delivered as a local Docker deployment over plain HTTP on `localhost`; the guide lists the rules for a reachable installation (TLS proxy, own secrets), which were not run. | Ali Kaan Demiralp | Deployment Guide, sections 12 and 13 |

### 6.3 Quality, tests, CI and static analysis

| # | Question | Short answer | Answers | Source |
|---|---|---|---|---|
| Q19 | 98 % coverage – does that mean the code is correct? | No. Coverage says which lines ran, not whether the assertions are strong. That is why we also have the operation-coverage check, the tagged security cases and the end-to-end journey that compares three independent screens. The required gate is 80 %. | Erol Yağız Gemalmaz | Integration and E2E Test Report, sections 1 and 6 |
| Q20 | What does the end-to-end journey prove? | The test does not know the answer key. It answers ten scenarios, then compares the feedback panels, the summary and the history. They agree only if the API judges, counts, rounds and stores correctly on the shipped stack. | Erol Yağız Gemalmaz | Integration and E2E Test Report, section 4 (`learner-journey.spec.ts`) |
| Q21 | One end-to-end test was an "expected failure". Was that not a failing test? | Not any more. Until the fix of 17 November the test documented the Low defect E2E-D01. It asserted the correct behaviour and was marked with the defect id; the suite reports an error as soon as such a test passes, so the mark could not be forgotten and was removed together with the fix. Nothing was skipped. Today 36 end-to-end tests pass in CI, and the feedback is visible at 1366×768 for 30 of 30 seed scenarios. | Erol Yağız Gemalmaz | Integration and E2E Test Report, sections 1 and 5; Usability Evaluation, section 4 |
| Q22 | Your first SonarQube analysis found issues. What happened? | The first analysis of the overall code found 1 security issue and 5 reliability issues (both ratings D), for example a `sort()` without compare function and regular expressions with backtracking. Four were fixed in the code; two were triaged as false positives with a written reason (SHA-1 used only for name-based UUIDs, a label whose text is in nested elements). After that: 0 open issues, all ratings A. | Erol Yağız Gemalmaz | Static analysis, sections "Results" and "Findings and their treatment" |
| Q23 | The gate passed already in the first analysis. What is it worth? | We used the default gate "Sonar way", which judges new code only, so it passed in both analyses. That is why we did not stop at the gate and reviewed the ratings of the overall code separately; those were D for security and reliability before the fixes and A after them. | Erol Yağız Gemalmaz | Static analysis, section "Results" |
| Q24 | "0 minutes of technical debt" – so there is none? | No. SonarQube counts rule violations only. The static-analysis report lists seven debts it does not see, each with impact and plan, for example no injection-flow analysis in the Community Build, advisories in development tooling, the missing registration limit, up to five Prisma clients and no request log. | Ali Kaan Demiralp | Static analysis, section "Technical-debt assessment" |
| Q25 | Did the CI pipeline ever run? | Yes. CI runs on GitHub since 13 December; the six jobs and one approval are required before a merge into `develop` and `main`. The results of the Final reports come from the CI run of pull request #194. | Ali Kaan Demiralp | Final stand-up log, B-02; final submission, section 3 |
| Q26 | What about performance? | The login screen loads in 58 ms (limit 2 s). With 20 learners for 2 minutes the p95 was 39 ms for session start, 31 ms for an answer and 31 ms for completion, with 0 failed requests (limit 300 ms). The stack was healthy in 20.4 s with built images (limit 180 s). | Erol Yağız Gemalmaz | Integration and E2E Test Report, section 5; Deployment Guide, section 4 |
| Q27 | Does it work in all browsers and on a phone? | The learner journey passes in Chromium, Firefox and Edge (38 tests in the all-browser run on Windows 11); CI runs Chromium only. All screens pass at 390×844 without horizontal scrolling. Chromium stands for Chrome (same engine); the demo runs in Chrome. Safari was not tested and not required. | Erol Yağız Gemalmaz | Integration and E2E Test Report, sections 5 and 7; Traceability, section 5.3 |

### 6.4 Process and team

| # | Question | Short answer | Answers | Source |
|---|---|---|---|---|
| Q28 | How did you divide the work? | By role and area: each task has exactly one owner, a list of dependencies and a "done when" checklist. Reviews follow a fixed rotation, so nobody reviews their own work: every merged pull request was approved by a member who did not open it. | Furkan Berkay Öztürk | Slide 15; project retrospective, section 4 |
| Q29 | One member owns 34 tasks, another 8. Is the contribution balanced? | No, and our project retrospective says so (N-3): in the snapshot through pull request #196, one member opened 40 of the 80 pull requests and gave 41 of the 88 approvals. The tasks differ in size, and the Lead Architect owns the areas with the most tasks (API, security, Docker, CI). Next time the API and infrastructure work would be split at the first planning. Each member can explain their own tasks in detail. | Furkan Berkay Öztürk | Project retrospective, sections 4 and 6 |
| Q30 | What went wrong, and what did you change? | From the project retrospective, which is based on the repository records and not on meeting minutes: pull requests were transferred late – 22 merged on 24 November, 32 on 14 December and all 11 of the Final sprint on 26 December (N-1); reviews were fast but came at the last day and only one pull request had changes requested (N-2); the workload was uneven (N-3); the stand-up records are incomplete – no stand-up notes for the Final sprint, the Sprint 3 log has open fields (N-5). From the reports: the example signing key was accepted until the acceptance walkthrough found it and the security review fixed it (W-2). | Furkan Berkay Öztürk | Project retrospective, sections 5 and 6 |
| Q31 | What would you do next? | Hold the usability sessions, build the registration rate limit or remove it from the contract, put the SonarQube scan into CI, use one database client and add a request log, then the two Could stories. | Ali Kaan Demiralp | As-Built, section 10.4; project retrospective, section 7 |
| Q32 | Did you use AI tools? | **Pending:** the team has not yet agreed on its answer; it must be one truthful answer, agreed before the defence and in line with the course rules. Do not improvise it. Every member must be able to explain their own code and documents without help. | Furkan Berkay Öztürk | – |

---

## 7 Check against the task (T-83)

| "Done when" item | Status | Evidence |
|---|---|---|
| Every member has a speaking part about their own work | Done | Section 2 of this outline (slides) and section 2 of the [demo script](Demo-Script.md) (demo blocks): each of the five members presents slides and at least one demo block from their own area. |
| Markdown renders; PDF generated where listed | Done for the Markdown | Both files use headings, tables and code blocks only. The task lists no PDF under *Produce*, so none was generated. |

For the defence of this task – *the demo flow and the fallback plan*: demo script, sections 5 and 7.

---

## Revision history

| Version | Date | Author | Change |
|---|---|---|---|
| 1.0 | 2026-11-16 | Furkan Berkay Öztürk | First version for the Final sprint (task T-83). |
| 1.1 | 2026-11-18 | Furkan Berkay Öztürk | Defect E2E-D01 is fixed (2026-11-17): slides 10 and 17, section 5 (point 5) and question Q21 updated to 29 of 29 end-to-end tests passed and no open defect. |
| 1.2 | 2026-12-26 | Furkan Berkay Öztürk | Numbers and links brought to the state of the official repository on 26 December 2026: test totals, coverage and 80 % gate, NFR-03 and NFR-16 measured, requirement counts of traceability version 1.2, static analysis and deployment times from the official reports. Links to the removed reports replaced by `Integration-and-E2E-Test-Report.md`, `Static-Analysis.md` and the Deployment Guide; screenshots from `docs/sprint-3/evidence/`. Section 5 gets a column with the state of 26 December and point 11 (release `v1.0.0` pending). Slides 15 and 16 and questions Q29 and Q30 use the project retrospective (contribution numbers as a snapshot through pull request #196). Slot length and Q32 marked as pending. |
