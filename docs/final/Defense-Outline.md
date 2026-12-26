# Defence Presentation Outline

| Field | Value |
|---|---|
| Project | PhishGuard Trainer – a phishing-awareness simulator |
| Version | 1.1 |
| Date | 2026-11-16 |
| Owner | Furkan Berkay Öztürk (`Areca0`) – Scrum Master |
| Team | SENG 321 – Team 16 |
| Related tasks | T-83 (this outline and the [demo script](Demo-Script.md)), T-84 … T-88 (personal defence notes, one per member), T-74, T-47, T-50, T-75, T-76, T-43, T-77, T-78, T-79, T-80 (the Final reports the slides quote), T-52-F (Final stand-ups and retrospective), T-89 (final submission) |
| Related stories | Process |

---

## 1 About this outline

| Question | Answer |
|---|---|
| What is it? | The plan of the defence presentation: one row per slide with the presenter, the content and the evidence, followed by the questions the jury is likely to ask, with short answers. |
| How is the defence built? | Part A: slides 1 to 9 (problem to architecture). Part B: the live demo of the [demo script](Demo-Script.md), 10 minutes. Part C: slides 10 to 17 (quality to conclusion). Then questions. |
| How long? | Slides: 15 minutes (planned). Demo: 10 minutes. The length of the slot given by the course is `TODO(SM)`; if it is shorter, drop the slides marked *optional*. |
| Where do the numbers come from? | Every number is quoted from a Final report in `docs/final/` with its section. **State of 16 November 2026.** Section 5 lists the numbers that will change before the defence and must be checked again. |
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
| 2 | Problem and goal | Murat Yatağan | 1:00 | People without security training cannot tell a phishing message from a real one, and reading rules does not train the eye. PhishGuard Trainer lets them practise: messages shown like an inbox, a verdict *phishing* or *legitimate*, feedback with the red flags at once, a score and a history. Two roles: learner and admin. Limits by intent: a local installation, no real brands, the system never sends email and never contacts real targets. Take the exact wording of the problem statement from the Sprint 1 documents. | Screenshot `e2e/evidence/laptop-scr-05-feedback-panel.png` |
| 3 | Scope and backlog | Murat Yatağan | 1:00 | 25 user stories: 18 Must, 5 Should, 2 Could. Built: all Must and Should stories; the two Could stories (password reset US-24, difficulty filter US-25) are not built. 19 written decisions (D-01 … D-19) closed the open questions before the build, for example the rounding rule of the score (D-03) and the exact seed library: 30 scenarios, 18 phishing, 12 legitimate (D-09). | Refined backlog (`docs/sprint-2/03-…`); decision log (`docs/process/decision-log.md`); [traceability matrix](Requirements-Traceability.md), section 3.13 |
| 4 | Requirements | Duhan Kaan Şenol | 1:00 | 85 functional requirements (68 Must, 12 Should, 5 Could) and 37 non-functional requirements with a measurable target each (ISO 25010 characteristics). Every requirement has a story and every story a requirement. One example followed end to end: FR-31, "the answer key is not revealed before the verdict" → criterion AC-08.4 → mapper `toScenarioPublic` → unit, integration and end-to-end test. | [Traceability matrix](Requirements-Traceability.md), sections 1 and 7 |
| 5 | Requirements: what is met | Duhan Kaan Şenol | 1:00 | Must FRs: 66 of 68 met; 2 partly met, both outside the product code (FR-72: required CI checks are a GitHub setting; FR-76: file names in the test plan). Should: 11 of 12 (FR-16, registration rate limit, accepted as not built). NFRs: 30 of 37 met; the 7 others are named on slide 17. A script (`scripts/trace-check.mjs`) fails when a Must requirement has no test and is not recorded as open. | [Traceability matrix](Requirements-Traceability.md), sections 1, 5 and 6 |
| 6 | UX: screens and flows | Duhan Kaan Şenol | 0:45 | 11 screens (SCR-01 … SCR-11) and 7 user flows, each step tied to an API operation. Two design choices to defend: the feedback opens next to the message, so the learner still sees the email; links are shown as text with their real target and are never clickable. Accessibility: keyboard-only journeys pass, 0 axe violations on 23 screens and states at two viewports. | [User flows](../sprint-2/05-User-Flows.md), sections 2 and 3; [E2E Test Report](E2E-Test-Report.md), section 6 |
| 7 | Architecture: containers | Ali Kaan Demiralp | 1:00 | Four containers: the React single-page application in the browser, nginx (the only published port, 8080), the Express API (stateless, 14 operations under `/api/v1`), PostgreSQL 16 (six tables). API layering: routes → controllers → services → repositories. The request pipeline in one line: security headers → contract validation → rate limit (login) → token → role → service with ownership check → one error handler. | [Architecture – As Built](Architecture-As-Built.md), sections 3 and 4.1 (container diagram) |
| 8 | Architecture: decisions and trade-offs | Ali Kaan Demiralp | 1:00 | Four decisions: (1) contract first – `api/openapi.yaml` is validated at run time and both sides compile against generated types (ADR-0002); (2) stateless 60-minute token kept in browser memory only (ADR-0003); (3) the answer key is withheld by construction – a mapper builds the learner view field by field; (4) fail closed – the API does not start with a missing or example secret (ADR-0006). The trade-offs said openly: no server-side logout, a reload ends the login, one API process. As built versus design: same shape, same database, 16 recorded differences. | [Architecture – As Built](Architecture-As-Built.md), sections 8, 9 and 10; `docs/adr/` (ADR-0001 … ADR-0007) |
| 9 | Security | Ali Kaan Demiralp | 1:00 | Checklist review against OWASP ASVS 4.0.3 Level 1: 38 of 38 applicable items pass (31 as found, 7 fixed in the review); 5 items accepted with a reason. The most important fix: the published example `JWT_SECRET` is refused at start-up. Three controls and where they are tested: signed token with role claim; contract validation in front of every route; login rate limit per address and username. "You see two of them live in the demo." | [Security Review](Security-Review.md), sections 1, 3, 5 and 9 |

### Part B – live demo

10 minutes, all five members, following the [demo script](Demo-Script.md): one-command start, learner journey, statistics, admin scenario management, security moment (429 and 403), automated end-to-end journey. The fallback plan is section 7 of the script.

### Part C – after the demo

| # | Slide | Presenter | Time | Content | Evidence to show or name |
|---|---|---|---|---|---|
| 10 | Test strategy and results | Erol Yağız Gemalmaz | 1:00 | Four levels: unit tests (API modules), component tests (web), integration tests (HTTP request through the whole API on a real PostgreSQL), end-to-end tests (real browser on the Compose stack). Results of the last full run: 1 645 unit, component and integration tests passed, 0 failed; 29 end-to-end tests, 29 passed, no expected failure (the one defect they found, E2E-D01, Low, is fixed). Line coverage 98.51 % with integration tests (unit tests alone: API 93.24 %, web 98.32 %); the gate is 50 %. | [Traceability matrix](Requirements-Traceability.md), section 2.4; [Integration Test Report](Integration-Test-Report.md), sections 4 and 8 |
| 11 | How we know the tests are enough | Erol Yağız Gemalmaz | 0:45 | Every one of the 14 API operations has a success test and an error test, and a check reads the operations from the contract and fails when one is untested (50 of 52 declared responses tested; the other 2 are never sent). The three security cases: wrong role → 403, sixth failed login → 429, no answer key in `startSession`. The end-to-end journey passes in Chromium, Firefox and Edge and at phone size; five repetitions, 145 of 145 runs as expected, none flaky. | [Integration Test Report](Integration-Test-Report.md), section 5; [E2E Test Report](E2E-Test-Report.md), sections 4, 5 and 9 |
| 12 | CI pipeline | Ali Kaan Demiralp | 0:45 | GitHub Actions, six jobs on every pull request: `lint` (ESLint, Prettier, Spectral for the contract), `test` (unit and integration tests with the 50 % coverage gate, PostgreSQL service), `build`, `docker` (both images), `audit` (`npm audit`, licence list), `e2e` (Compose stack and Playwright). Product on Node.js 20, test jobs on Node.js 24 (ADR-0007). **Say the state as it is:** see section 5, item 1. | `.github/workflows/ci.yml`; the Actions tab of the official repository, if a run exists |
| 13 | Static analysis (SonarQube) | Erol Yağız Gemalmaz | 0:45 | Local SonarQube Community with our own gate "PhishGuard D-08" on the whole code: 0 blocker issues, 0 critical issues, duplication ≤ 3 %, maintainability rating A, debt ratio ≤ 5 %. First scan: **gate failed** (1 blocker, 1 critical; 4 issues, reliability D). All four were fixed in the code, none was marked as false positive. Second scan: **gate passed**, 0 open issues, all ratings A, duplication 1.4 %, technical debt 0 minutes. | [SonarQube Report](SonarQube-Report.md), section 4; [Technical-Debt Report](Technical-Debt-Report.md), section 4; screenshots in `docs/final/sonar/` (they show the first scan) |
| 14 | Deployment and technical debt | Erol Yağız Gemalmaz | 0:30 | *Optional.* One command on a clean machine: healthy in 20 s (limit 180 s), first start with downloads 161 s; the whole end-to-end suite passed against that stack. Debt register: 17 items – 4 fixed, 4 accepted with a reason, 9 planned with an owner. | [Clean-Machine Verification](Clean-Machine-Verification.md), section 1; [Technical-Debt Report](Technical-Debt-Report.md), section 5.3 |
| 15 | Team process | Furkan Berkay Öztürk | 1:00 | Scrum with five fixed roles; three sprints after Sprint 1 (Sprint 2: requirements, design, skeleton; Sprint 3: MVP; Final: quality, reports, release). Work is cut into small tasks with one owner, a dependency list and a "done when" checklist; one task is one commit with the task, story and owner in the message; each task reaches the official repository as a pull request with a fixed reviewer rotation. Stand-up logs and a retrospective per sprint; action items carry one owner. | `docs/process/` (stand-up logs, retrospectives, decision log); pull requests of the official repository |
| 16 | Contributions | Furkan Berkay Öztürk, then each member | 1:15 | One row per member: role, main areas, number of tasks owned (Ali Kaan Demiralp 34, Duhan Kaan Şenol 17, Erol Yağız Gemalmaz 17, Furkan Berkay Öztürk 12, Murat Yatağan 8, plus one personal task per member in each sprint). Each member says one sentence about their own part (section 4). Pull-request and review numbers from the official repository: `TODO(SM)` after the transfer. | Task list of the project; `gh pr list --state all --json number,author,reviews` |
| 17 | Known limits and conclusion | Furkan Berkay Öztürk | 0:45 | What is not done, said before the jury asks: response time under load not measured (NFR-03); usability evaluation and SUS score (NFR-07, NFR-08) – state in section 5; registration is not rate limited (FR-16, accepted); two Could stories not built; no open defect (E2E-D01, Low, was fixed on 17 November). Then one closing sentence: what works, how we know, and the release `v1.0.0`. | [Traceability matrix](Requirements-Traceability.md), section 5; [Architecture – As Built](Architecture-As-Built.md), section 10.4 |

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

The outline was written on 16 November 2026; the deadline of the Final sprint is 27 December 2026. These points are open on that date. A slide must show the state of the defence day, not of this table.

| # | Point | State on 16 November 2026 | Slide | Who updates |
|---|---|---|---|---|
| 1 | CI on GitHub | The workflow is complete and its commands pass locally, but no run on GitHub was seen from the working repository, and the required status checks are a repository setting that nobody could confirm (FR-72 partly met). | 12 | Ali Kaan Demiralp |
| 2 | Usability evaluation | Method and material are ready; **no session was held and there are no results**. NFR-07 and NFR-08 are open. Never show a SUS score that was not measured. | 6, 17 | Duhan Kaan Şenol |
| 3 | Load test | NFR-03 (p95 ≤ 300 ms with 20 users) was never measured; the k6 script does not exist. | 17 | Erol Yağız Gemalmaz |
| 4 | Test plan file names | The security-case table of the test plan names planned files (FR-76 partly met, TD-14). | 5 | Erol Yağız Gemalmaz |
| 5 | Defect E2E-D01 | Was open and Low on 16 November (*Next scenario* button cut off at 1366×768 for 3 of 30 seed scenarios). **Fixed on 17 November 2026** by a fix of T-25: 29 of 29 end-to-end tests pass, no expected failure, no open defect. | 10, 17 | Duhan Kaan Şenol |
| 6 | SonarQube | Gate passed in the scan of 16 November. It is run by hand; scan again before the tag `v1.0.0`. | 13 | Erol Yağız Gemalmaz |
| 7 | Test totals | 1 645 + 29 are the numbers at commit `e4b0c69`. Tasks after it may add tests. | 10 | Erol Yağız Gemalmaz |
| 8 | Restart check and defect query | NFR-16 partly met (record check after a restart not recorded); NFR-17 open until the defect query on the release day. | 17 | Erol Yağız Gemalmaz, Furkan Berkay Öztürk |
| 9 | Contribution numbers | Pull requests and reviews exist only after the transfer to the official repository. | 16 | Furkan Berkay Öztürk |
| 10 | Stand-up logs and retrospectives | The Sprint 2 and Sprint 3 files are drafts with `TODO(SM)` marks; the Final ones (T-52-F) do not exist yet. | 15 | Furkan Berkay Öztürk |

---

## 6 Likely jury questions with short answers

*Answers by* names the member who answers first. The numbers have the same date as section 5.

### 6.1 Problem, scope and requirements

| # | Question | Short answer | Answers | Source |
|---|---|---|---|---|
| Q1 | Who is the user and what is the benefit? | A person without security training. They practise on realistic but invented messages and learn the red flags from the feedback after every verdict; the history shows whether they improve. | Murat Yatağan | Slide 2 |
| Q2 | Why no real brands or real phishing mails? | It is a rule of the project (FR-23): only invented brands and reserved domains such as `example.com`, no logo, no link that works. A training tool must not copy a real company or lead anybody to a real address. A test of the seed file checks the domains. | Murat Yatağan | Traceability, FR-23 |
| Q3 | How did you decide what is Must, Should and Could? | The priorities are those of the refined backlog: 18 Must, 5 Should and 2 Could stories. All Must and Should stories were built; the two Could stories were optional tasks of the Final sprint and were not run. The Product Owner adds the reasoning of the backlog in their own words (T-85). | Murat Yatağan | Refined backlog |
| Q4 | Are all requirements implemented? | No, and we can say exactly which. Must: 66 of 68 met, 2 partly (CI setting, test-plan table), nothing missing in the product code. Should: 11 of 12. Could: 0 of 5. NFRs: 30 of 37. | Duhan Kaan Şenol | Traceability, sections 1 and 5 |
| Q5 | How do you know a requirement is really tested? | Tests carry the acceptance-criterion identifier in their name; the trace-check script reads the SRS, the matrix and 82 test files and fails when a Must FR has no test. It was tried against six broken copies of the matrix and failed each time. | Duhan Kaan Şenol | Traceability, section 6 |
| Q6 | Did real users test it? What is the SUS score? | State of section 5, item 2. If still open: "The method and material are ready, the sessions were not held; we do not report a score we did not measure." | Duhan Kaan Şenol | Usability Evaluation, section 1 |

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
| Q16 | What differs from your Sprint 2 design? | The shape and the database are as designed. 16 differences are recorded, six of them change behaviour, for example: the rate limit counts failed logins only, the API writes no request log, and each route module creates its own database client (up to five connection pools). | Ali Kaan Demiralp | As-Built, section 8 |
| Q17 | Was it penetration-tested? | No. It is a checklist review with automated tests on a local stack; no penetration test and no fuzzing. | Ali Kaan Demiralp | Security Review, section 8 |
| Q18 | Is it deployed somewhere? | No public installation. It is delivered as a local Docker deployment over plain HTTP on `localhost`; the guide lists the rules for a reachable installation (TLS proxy, own secrets), which were not run. | Ali Kaan Demiralp | Deployment Guide, sections 12 and 13 |

### 6.3 Quality, tests, CI and static analysis

| # | Question | Short answer | Answers | Source |
|---|---|---|---|---|
| Q19 | 98 % coverage – does that mean the code is correct? | No. Coverage says which lines ran, not whether the assertions are strong. That is why we also have the operation-coverage check, the tagged security cases and the end-to-end journey that compares three independent screens. The required gate is only 50 %. | Erol Yağız Gemalmaz | Integration Test Report, section 5 |
| Q20 | What does the end-to-end journey prove? | The test does not know the answer key. It answers ten scenarios, then compares the feedback panels, the summary and the history. They agree only if the API judges, counts, rounds and stores correctly on the shipped stack. | Erol Yağız Gemalmaz | E2E Test Report, section 5.1 |
| Q21 | One end-to-end test was an "expected failure". Was that not a failing test? | Not any more: all 29 tests pass. Until the fix of 17 November the test documented the Low defect E2E-D01. It asserted the correct behaviour and was marked with the defect id; the suite reports an error as soon as such a test passes, so the mark could not be forgotten and was removed together with the fix. Nothing was skipped. | Erol Yağız Gemalmaz | E2E Test Report, section 4.1 |
| Q22 | Your first SonarQube scan failed. What happened? | The gate allows 0 blocker and 0 critical issues; the first scan found one of each (a test without a visible assertion, a `sort()` without compare function) and two major smells. We reported the failure as it was, fixed all four in the code and scanned again: gate passed, 0 issues. | Erol Yağız Gemalmaz | SonarQube Report, section 4; Technical-Debt Report, section 3 |
| Q23 | Why your own quality gate and not the default? | The built-in gate looks at new code only and says nothing on a first scan. Ours has the values of our NFRs on the whole code (decision D-08). No rule was switched off. | Erol Yağız Gemalmaz | SonarQube Report, section 4.1 |
| Q24 | "0 minutes of technical debt" – so there is none? | No. SonarQube counts rule violations only. Our register has 13 more items; 4 are accepted with a reason and 9 have an owner. | Ali Kaan Demiralp | Technical-Debt Report, sections 5 and 6 |
| Q25 | Did the CI pipeline ever run? | State of section 5, item 1. If still open: "The workflow is complete and every job's commands pass locally; the first run on GitHub happens after the transfer to the official repository, and we do not claim a green run we have not seen." | Ali Kaan Demiralp | As-Built, L-12 |
| Q26 | What about performance? | The login screen loads in 59 ms (limit 2 s), and the stack starts in 20 s (limit 180 s). The response time under load (NFR-03) was not measured; it is on our list of known limits. | Erol Yağız Gemalmaz | E2E Test Report, section 7; Traceability, section 5.2 |
| Q27 | Does it work in all browsers and on a phone? | The main journey passes in Chromium, Firefox and Edge; all screens pass at 390×844 without horizontal scrolling. Chromium stood for Chrome on the test machine; the demo runs in Chrome. Safari was not tested and not required. | Erol Yağız Gemalmaz | E2E Test Report, sections 3.3 and 8 |

### 6.4 Process and team

| # | Question | Short answer | Answers | Source |
|---|---|---|---|---|
| Q28 | How did you divide the work? | By role and area: each task has exactly one owner, a list of dependencies and a "done when" checklist. Reviews follow a fixed rotation, so nobody reviews their own work. | Furkan Berkay Öztürk | Slide 15 |
| Q29 | One member owns 34 tasks, another 8. Is the contribution balanced? | The count alone is not the effort: the tasks differ in size, and the Lead Architect owns the areas with the most tasks (API, security, Docker, CI). The better measure is the pull requests and reviews in the official repository, which we show on slide 16. Each member can explain their own tasks in detail. | Furkan Berkay Öztürk | Section 5, item 9 |
| Q30 | What went wrong, and what did you change? | From the reports: the test plan named files before they existed and was not corrected (now a tracked item); the load test fell between two tasks and was never written; the example signing key was accepted until the acceptance walkthrough found it and the security review fixed it. The team's own retrospective points: `TODO(SM)` from `docs/process/`. | Furkan Berkay Öztürk | Technical-Debt Report, section 5.2; retrospectives |
| Q31 | What would you do next? | Measure the response time under load, build the registration rate limit or remove it from the contract, put the SonarQube scan into CI, use one database client and add a request log, then the two Could stories. | Ali Kaan Demiralp | As-Built, section 10.4 |
| Q32 | Did you use AI tools? | `TODO(SM)`: the team agrees on one truthful answer before the defence, in line with the course rules. Every member must be able to explain their own code and documents without help. | Furkan Berkay Öztürk | – |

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
