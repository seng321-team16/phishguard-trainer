# Defence Presentation Outline

| Field | Value |
|---|---|
| Project | PhishGuard Trainer – a phishing-awareness simulator |
| Version | 1.3 |
| Date | 2026-12-29 |
| Owner | Furkan Berkay Öztürk (`Areca0`) – Scrum Master |
| Team | SENG 321 – Team 16 |
| Related tasks | T-83 (this outline and the [demo script](Demo-Script.md)), T-84 … T-88 (personal defence notes, one per member), T-74, T-47, T-50, T-75, T-76, T-43, T-77, T-78, T-79, T-80 (the Final reports the slides quote), T-52-F (Final stand-ups and project retrospective), T-89 ([final submission](00-Final-Submission.md)) |
| Related stories | Process |

---

## 1 About this outline


| Question | Answer |
|---|---|
| What is it? | The defence presentation plan, including presenters, timings, evidence and likely jury questions. |
| How is the defence built? | Part A: slides 1 to 7. Part B: slide 8, the live demo of the [demo script](Demo-Script.md). Part C: slides 9 to 14. Then questions. |
| How long? | 20 minutes: 18 minutes of planned presentation, including a 6:40 live demo, and 2 minutes of buffer. |
| Where do the numbers come from? | The official repository, Final reports, release v1.0.0 and the updated team guidance of 29 December 2026. |
| Who presents? | All five members, according to their project roles and actual contributions. |

The outline follows the updated team presentation plan. The team reviews and agrees on the final slide deck before the defence.

---

## 2 Presenters

| Member | Role | Slides | Time on slides | Demo blocks | Demo time |
|---|---|---|---|---|---|
| Furkan Berkay Öztürk | Scrum Master | 1, 12, 13, 14 | 2:35 | 4 | 1:00 |
| Murat Yatağan | Product Owner | 2, 3 | 1:35 | 3 | 0:35 |
| Duhan Kaan Şenol | Requirements & UX Engineer | 4 | 0:55 | 2 | 2:00 |
| Ali Kaan Demiralp | Lead Architect, DevOps | 5, 6, 7, 9 | 4:25 | 1, 5 | 2:15 |
| Erol Yağız Gemalmaz | QA / Test Automation | 10, 11 | 1:50 | 6 | 0:50 |
| | | **Total** | **11:20** | | **6:40** |

Total planned presentation: 18:00.
Buffer: 2:00.
Total presentation slot: 20:00.

---

## 3 Slide-by-slide outline

### Part A – before the demo

| # | Slide | Presenter | Time | Content | Evidence to show or name |
|---|---|---|---|---|---|
| 1 | Title | Furkan Berkay Öztürk | 0:20 | Introduce PhishGuard Trainer, SENG 321, Team 16 and the presentation agenda. | Title slide |
| 2 | Problem and goal | Murat Yatağan | 0:50 | Explain the phishing-awareness problem and how the simulator provides practical training, immediate feedback, scoring and history. No real emails are sent. | Product requirements and learner feedback screen |
| 3 | Scope and backlog | Murat Yatağan | 0:45 | 25 user stories: 18 Must, 5 Should and 2 Could. Explain the learner and administrator roles, scope boundaries and the seed library of 30 scenarios: 18 phishing and 12 legitimate. | Refined backlog, decision log and Requirements-Traceability.md |
| 4 | Requirements | Duhan Kaan Şenol | 0:55 | 85 functional requirements and 37 non-functional requirements. Explain traceability between requirements, user stories, acceptance criteria and tests. 35 of 37 non-functional requirements are satisfied. | Requirements-Traceability.md |
| 5 | Architecture | Ali Kaan Demiralp | 1:05 | React frontend, Express API, PostgreSQL database, Docker Compose and the separation of application layers. | Architecture diagrams and Docker configuration |
| 6 | Request controls | Ali Kaan Demiralp | 1:05 | Explain authentication, authorisation, request validation, rate limiting and response mapping. Show how protected operations and answer keys are handled. | OpenAPI contract, middleware and API tests |
| 7 | Design decisions | Ali Kaan Demiralp | 1:05 | Explain contract-first development, in-memory JWT handling, database persistence and the principal architectural trade-offs. | Decision log and architecture documentation |

### Part B – live demo

| # | Slide | Presenter | Time | Content | Evidence to show or name |
|---|---|---|---|---|---|
| 8 | Live demonstration | All members | 6:40 | Startup and recovery, learner journey, administrator statistics, scenario management, security controls and automated testing. | [Demo script](Demo-Script.md), release v1.0.0 |

### Part C – after the demo

| # | Slide | Presenter | Time | Content | Evidence to show or name |
|---|---|---|---|---|---|
| 9 | Security | Ali Kaan Demiralp | 1:10 | Explain security controls, OWASP ASVS verification, authentication, authorisation and accepted limitations. | Security assessment and API tests |
| 10 | Testing | Erol Yağız Gemalmaz | 1:05 | Present the test plan, unit, integration and end-to-end test results. Distinguish test implementation from QA verification and reporting. | Integration-and-E2E-Test-Report.md |
| 11 | CI and SonarQube | Erol Yağız Gemalmaz | 0:45 | Present the release CI results and static analysis: 96.4% coverage, 1.3% duplication, zero open findings and a passed Quality Gate. Credit Ali for the CI and SonarQube implementation and Erol for QA verification. | [Release CI run](https://github.com/seng321-team16/phishguard-trainer/actions/runs/52115551828), Static-Analysis.md |
| 12 | Team process | Furkan Berkay Öztürk | 0:50 | Explain the five Scrum roles, sprint planning, task ownership, dependencies, pull-request reviews, stand-up logs, retrospectives and lessons learned. | CONTRIBUTIONS.md, GitHub pull requests and process documentation |
| 13 | Use of AI tools | Furkan Berkay Öztürk | 0:40 | Explain the team's use of AI tools throughout the project. The team takes responsibility for the results, and every member must be able to explain their own contribution. | Agreed team answer to Q32 |
| 14 | Known limitations and conclusion | Furkan Berkay Öztürk | 0:45 | Present release v1.0.0, the remaining limitations and the achieved project goals. 35 of 37 non-functional requirements are satisfied; NFR-07 and NFR-08 remain open. NFR-17 is satisfied. | Final submission, requirements traceability and release evidence |

### Timing summary

| Part | Duration |
|---|---|
| Part A – slides 1 to 7 | 6:05 |
| Part B – live demo | 6:40 |
| Part C – slides 9 to 14 | 5:15 |
| Total planned presentation | 18:00 |
| Buffer | 2:00 |
| Total presentation slot | 20:00 |

The presentation follows the updated team guidance. Slide 12 (Team process) is included in the agreed presentation plan but still needs to be aligned with the current slide deck.

Each member presents their own work or clearly identifies the original author when presenting verification results.

---

## 4 Individual contribution statements

Draft statements for personal defence preparation. Each member must verify their statement against CONTRIBUTIONS.md and their actual GitHub contributions before the defence. Final wording requires individual confirmation.

| Member | Sentence |
|---|---|
| Ali Kaan Demiralp | "I designed the architecture and the API contract, built the API with its security controls, the Docker set-up and the CI pipeline, and I did the security review and the technical-debt fixes." |
| Murat Yatağan | "As Product Owner I kept the backlog and the decision log, wrote the indicator vocabulary and the 30 seed scenarios, and built the admin statistics." |
| Furkan Berkay Öztürk | "As Scrum Master I ran the stand-ups, retrospectives and sprint submissions, reviewed the scenario content, and built the admin screens for scenario management." |
| Duhan Kaan Şenol | "I wrote the requirements specification, the quality measures and the user flows, designed the screens, built the learner side of the web application, and traced every requirement to its test." |
| Erol Yağız Gemalmaz | "I wrote the test plan and the story tests, completed the integration and end-to-end suites, ran the SonarQube scan and verified the one-command start on a clean machine." |

---

## 5 Final project status and evidence

The outline was first written on 16 November 2026 and updated on 26 December 2026. This revision incorporates the published release v1.0.0 and the updated team guidance of 29 December 2026. Historical measurements retain their original sources. Any remaining open points must be stated honestly during the defence.

| # | Point | Final status | Slide | Responsible member |
|---|---|---|---|---|
| 1 | CI on GitHub | **Closed.** Six CI jobs: `lint`, `test`, `build`, `docker`, `audit` and `e2e`. FR-72 is met. [Release CI run](https://github.com/seng321-team16/phishguard-trainer/actions/runs/52115551828). | 11 | Ali Kaan Demiralp, Erol Yağız Gemalmaz |
| 2 | Usability evaluation | **Still open.** No usability session was held. NFR-07 and NFR-08 remain open. No SUS score was measured. [Usability evaluation](Usability-Evaluation.md). | 4, 14 | Duhan Kaan Şenol |
| 3 | Load test | **Measured.** 20 learners for 2 minutes: p95 session start 39 ms, answer 31 ms, complete 31 ms; zero failed requests. NFR-03 is met. [Test report](Integration-and-E2E-Test-Report.md), section 5. | 10, 14 | Erol Yağız Gemalmaz |
| 4 | Test plan file names | **Closed.** The test plan was corrected in PR #197. FR-76 is met. [Traceability](Requirements-Traceability.md). | 10 | Erol Yağız Gemalmaz |
| 5 | Defect E2E-D01 | **Fixed on 17 November 2026.** Feedback is visible at 1366×768 for all 30 seed scenarios. NFR-09 is met. [Test report](Integration-and-E2E-Test-Report.md), section 5. | 10, 14 | Duhan Kaan Şenol |
| 6 | SonarQube | **Quality Gate passed.** Coverage 96.4%, duplication 1.3%, zero open findings, all ratings A. Analysis of release candidate commit `88cd3c1`. The scan is still run manually (L-12). [Static analysis](Static-Analysis.md). | 11 | Ali Kaan Demiralp, Erol Yağız Gemalmaz |
| 7 | Test totals | 1,679 unit, component and integration tests passed, 1 todo; 36 end-to-end tests passed in CI and 38 in the all-browser run. API line coverage 98.82%, web line coverage 98.31%, coverage gates 80%. [Test report](Integration-and-E2E-Test-Report.md). | 10 | Erol Yağız Gemalmaz |
| 8 | Restart check and defect query | **NFR-16 and NFR-17 satisfied.** Restart check: zero records lost. NFR-17 is satisfied according to the updated team guidance. API recovery is included in demo block 1. | 8, 14 | Ali Kaan Demiralp, Erol Yağız Gemalmaz |
| 9 | Contribution numbers | Updated PR counts supplied by the team on 29 December 2026: Ali 44, Erol 15, Furkan 13, Duhan 12, Murat 4. Total: 88. Individual statements must be consistent with CONTRIBUTIONS.md and actual GitHub contributions. | 12 | Furkan Berkay Öztürk |
| 10 | Stand-up logs and retrospectives | Sprint 2, Sprint 3 and Final process documents exist. Sprint 3 contains incomplete TODO(SM) fields. Final stand-up and retrospective documentation is based on GitHub records, not meeting minutes. | 12 | Furkan Berkay Öztürk |
| 11 | Release v1.0.0 | **Released.** GitHub release v1.0.0 is published and marked as Latest, verified on 29 December 2026. | 8, 14 | Furkan Berkay Öztürk |
| 12 | Non-functional requirements | **35 of 37 satisfied.** NFR-07 and NFR-08 remain open. NFR-17 is now satisfied. | 4, 14 | Duhan Kaan Şenol |
| 13 | AI tools | The team used AI tools throughout the project, takes responsibility for the results and can explain its own contributions. See Q32. | 13 | All members |

### Updated contribution counts

| Member | Pull requests |
|---|---:|
| Ali Kaan Demiralp | 44 |
| Erol Yağız Gemalmaz | 15 |
| Furkan Berkay Öztürk | 13 |
| Duhan Kaan Şenol | 12 |
| Murat Yatağan | 4 |
| **Total** | **88** |

These counts are the updated team snapshot of 29 December 2026. Pull-request counts are not a complete measure of individual effort.

---

## 6 Likely jury questions with short answers

*Answers by* names the member who answers first. The numbers have the same date as section 5.

### 6.1 Problem, scope and requirements

| # | Question | Short answer | Answers | Source |
|---|---|---|---|---|
| Q1 | Who is the user and what is the benefit? | A person without security training. They practise on realistic but invented messages and learn the red flags from the feedback after every verdict; the history shows whether they improve. | Murat Yatağan | Slide 2 |
| Q2 | Why no real brands or real phishing mails? | It is a rule of the project (FR-23): only invented brands and reserved domains such as `example.com`, no logo, no link that works. A training tool must not copy a real company or lead anybody to a real address. A test of the seed file checks the domains. | Murat Yatağan | Traceability, FR-23 |
| Q3 | How did you decide what is Must, Should and Could? | The priorities are those of the refined backlog: 18 Must, 5 Should and 2 Could stories. All Must stories were built, and the Should stories were implemented with the documented limitations; the two Could stories were optional tasks of the Final sprint: US-24 was not built, and US-25 exists in the API only. The Product Owner adds the reasoning of the backlog in their own words (T-85). | Murat Yatağan | Refined backlog |
| Q4 | Are all requirements implemented? | No, and we can say exactly which. Must: 68 of 68 met. Should: 11 of 12 (FR-16). Could: 1 of 5 met, 1 partly met (FR-84). NFRs: 35 of 37; NFR-07 and NFR-08 remain open. NFR-17 is satisfied. | Duhan Kaan Şenol | Traceability, sections 1 and 5 |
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
| Q25 | Did the CI pipeline ever run? | Yes. CI runs on GitHub since 13 December; the six jobs and one approval are required before a merge into `develop` and `main`. The Final reports cite the CI run of pull request #194. The final release CI run is also available (see section 5, item 1). | Ali Kaan Demiralp | Final stand-up log, B-02; final submission, section 3 |
| Q26 | What about performance? | The login screen loads in 58 ms (limit 2 s). With 20 learners for 2 minutes the p95 was 39 ms for session start, 31 ms for an answer and 31 ms for completion, with 0 failed requests (limit 300 ms). The stack was healthy in 20.4 s with built images (limit 180 s). | Erol Yağız Gemalmaz | Integration and E2E Test Report, section 5; Deployment Guide, section 4 |
| Q27 | Does it work in all browsers and on a phone? | The learner journey passes in Chromium, Firefox and Edge (38 tests in the all-browser run on Windows 11); CI runs Chromium only. All screens pass at 390×844 without horizontal scrolling. Chromium stands for Chrome (same engine); the demo runs in Chrome. Safari was not tested and not required. | Erol Yağız Gemalmaz | Integration and E2E Test Report, sections 5 and 7; Traceability, section 5.3 |

### 6.4 Process and team

| # | Question | Short answer | Answers | Source |
|---|---|---|---|---|
| Q28 | How did you divide the work? | By role and area: each task has exactly one owner, a list of dependencies and a "done when" checklist. Reviews follow a fixed rotation, so nobody reviews their own work: every merged pull request was approved by a member who did not open it. | Furkan Berkay Öztürk | Slide 12; project retrospective, section 4 |
| Q29 | One member owns 34 tasks, another 8. Is the contribution balanced? | No, and our project retrospective says so (N-3): in the snapshot through pull request #196, one member opened 40 of the 80 pull requests and gave 41 of the 88 approvals. In the updated team snapshot of 29 December, the PR counts are Ali 44, Erol 15, Furkan 13, Duhan 12 and Murat 4 (88 in total). The tasks differ in size, and the Lead Architect owns the areas with the most tasks (API, security, Docker, CI). Next time the API and infrastructure work would be split at the first planning. Each member can explain their own tasks in detail. | Furkan Berkay Öztürk | Project retrospective, sections 4 and 6 |
| Q30 | What went wrong, and what did you change? | From the project retrospective, which is based on the repository records and not on meeting minutes: pull requests were transferred late – 22 merged on 24 November, 32 on 14 December and 11 Final sprint pull requests on 26 December in the retrospective snapshot (N-1); reviews were fast but came at the last day and only one pull request had changes requested (N-2); the workload was uneven (N-3); the stand-up records are incomplete – Final stand-up documentation is based on repository records, and the Sprint 3 log has open fields (N-5). From the reports: the example signing key was accepted until the acceptance walkthrough found it and the security review fixed it (W-2). | Furkan Berkay Öztürk | Project retrospective, sections 5 and 6 |
| Q31 | What would you do next? | Hold the usability sessions, build the registration rate limit or remove it from the contract, put the SonarQube scan into CI, use one database client and add a request log, then the two Could stories. | Ali Kaan Demiralp | As-Built, section 10.4; project retrospective, section 7 |
| Q32 | Did you use AI tools? | Yes, we used AI tools throughout the project. We take responsibility for the results, and each team member can explain their own contribution. | Furkan Berkay Öztürk | Slide 13; team guidance of 29 December 2026 |

---

## 7 Check against the task (T-83)

| "Done when" item | Status | Evidence |
|---|---|---|
| Every member has a speaking part about their own work | Pending final verification | Updated presenter allocation in sections 2 and 3. Verify consistency with the revised Demo-Script.md and the final slide deck before merging. |
| Markdown renders; PDF generated where listed | Done for the Markdown | Both files use headings, tables and code blocks only. The task lists no PDF under *Produce*, so none was generated. |

For the defence of this task – *the demo flow and the fallback plan*: demo script, sections 5 and 7.

---

## Revision history

| Version | Date | Author | Change |
|---|---|---|---|
| 1.0 | 2026-11-16 | Furkan Berkay Öztürk | First version for the Final sprint (task T-83). |
| 1.1 | 2026-11-18 | Furkan Berkay Öztürk | Defect E2E-D01 is fixed (2026-11-17): slides 10 and 17, section 5 (point 5) and question Q21 updated to 29 of 29 end-to-end tests passed and no open defect. |
| 1.2 | 2026-12-26 | Furkan Berkay Öztürk | Numbers and links brought to the state of the official repository on 26 December 2026: test totals, coverage and 80 % gate, NFR-03 and NFR-16 measured, requirement counts of traceability version 1.2, static analysis and deployment times from the official reports. Links to the removed reports replaced by `Integration-and-E2E-Test-Report.md`, `Static-Analysis.md` and the Deployment Guide; screenshots from `docs/sprint-3/evidence/`. Section 5 gets a column with the state of 26 December and point 11 (release `v1.0.0` pending). Slides 15 and 16 and questions Q29 and Q30 use the project retrospective (contribution numbers as a snapshot through pull request #196). Slot length and Q32 marked as pending. |
| 1.3 | 2026-12-29 | Furkan Berkay Öztürk | Updated according to the final team presentation plan: 14 slides, 18-minute presentation with a 2-minute buffer, 6:40 live demo, revised presenter allocation, release v1.0.0, SonarQube results, NFR-17 status, contribution counts and the agreed Q32 answer. Individual contribution statements retained pending member confirmation. |
