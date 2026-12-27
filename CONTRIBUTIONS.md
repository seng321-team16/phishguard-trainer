# Individual Contributions

**Team:** Takım 16 · SENG 321 Software Engineering · Repository: `seng321-team16/phishguard-trainer`

Each member maintains their own section through a pull request, so that every entry is backed by GitHub records (commits, issues, pull requests, reviews). Every item under "Work completed" links to the corresponding GitHub issue, pull request or commit.

## Ali Kaan Demiralp

| Field | Content |
|---|---|
| Student number | 230205034 |
| GitHub username | [`dalikaan`](https://github.com/dalikaan) |
| Role | Lead Software Architect and Technical Lead; DevOps and CI/CD Engineer |
| Responsibilities | Architecture strategy, OpenAPI contract, security design, Git-Flow rules, repository setup, CI/CD, Docker, code review leadership |

**Work completed (Sprint 1)**
- Created the GitHub organization `seng321-team16` and the repository `phishguard-trainer` with the initial structure, Apache-2.0 license, README, issue and pull request templates, and Dependabot configuration. Commit: [`8a18f8a`](https://github.com/seng321-team16/phishguard-trainer/commit/8a18f8a).
- Configured the branch ruleset for `main` and `develop` (pull request required, one approval, stale-approval dismissal, conversation resolution, no force pushes, no deletions) and enabled Dependabot, secret scanning and private vulnerability reporting.
- Authored the system vision and boundary specification, the OpenAPI contract and the repository workflow and Git-Flow rules (`docs/sprint-1/02`, `api/openapi.yaml`, `docs/sprint-1/05`).
- Drafted the base structure of the project proposal, the team roles and RACI matrix and the initial product backlog (`docs/sprint-1/01`, `04`, `06`) so that the document owners could review and extend them.
- Pull requests: authored [#1](https://github.com/seng321-team16/phishguard-trainer/pull/1), [#2](https://github.com/seng321-team16/phishguard-trainer/pull/2); reviewed [#31](https://github.com/seng321-team16/phishguard-trainer/pull/31)
- Issues: [stories assigned to me](https://github.com/seng321-team16/phishguard-trainer/issues?q=is%3Aissue+assignee%3Adalikaan)


**Work completed (Sprint 2)**
Sprint 2: monorepo skeleton, multi-stage Docker and compose stack (db, api, web), Prisma migrate and seed, OpenAPI mock and lint, C4 and UML architecture documents, ADR records.
- Pull requests authored:
  - [#67](https://github.com/seng321-team16/phishguard-trainer/pull/67) feat(db): add users table, initial migration and user repository [T-01]
  - [#65](https://github.com/seng321-team16/phishguard-trainer/pull/65) build(docker): add multi-stage Dockerfiles and nginx config [T-41]
  - [#61](https://github.com/seng321-team16/phishguard-trainer/pull/61) build(contract): add Prism mock server and Spectral contract lint [T-48]
  - [#59](https://github.com/seng321-team16/phishguard-trainer/pull/59) build(compose): add docker compose stack with db, api, web and seeding hook [T-42]
  - [#46](https://github.com/seng321-team16/phishguard-trainer/pull/46) docs(architecture): add UML use case, class, ER, sequence and state diagrams [T-61]
  - [#44](https://github.com/seng321-team16/phishguard-trainer/pull/44) docs(architecture): add C4 architecture documentation [T-55]
  - [#42](https://github.com/seng321-team16/phishguard-trainer/pull/42) build(repo): add npm workspaces skeleton for api, web and contract [T-63]
  - [#40](https://github.com/seng321-team16/phishguard-trainer/pull/40) docs(adr): add ADRs for stack, API-first contract and JWT auth [T-62]
- Pull requests reviewed: [#71](https://github.com/seng321-team16/phishguard-trainer/pull/71), [#70](https://github.com/seng321-team16/phishguard-trainer/pull/70), [#57](https://github.com/seng321-team16/phishguard-trainer/pull/57), [#56](https://github.com/seng321-team16/phishguard-trainer/pull/56), [#54](https://github.com/seng321-team16/phishguard-trainer/pull/54), [#52](https://github.com/seng321-team16/phishguard-trainer/pull/52), [#50](https://github.com/seng321-team16/phishguard-trainer/pull/50), [#49](https://github.com/seng321-team16/phishguard-trainer/pull/49), [#48](https://github.com/seng321-team16/phishguard-trainer/pull/48)
- Issues:
  - [#66](https://github.com/seng321-team16/phishguard-trainer/issues/66) [T-01] Design the users table and first Prisma migration
  - [#64](https://github.com/seng321-team16/phishguard-trainer/issues/64) [T-41] Write multi-stage Dockerfiles for api and web
  - [#60](https://github.com/seng321-team16/phishguard-trainer/issues/60) [T-48] Configure the OpenAPI mock server and contract lint
  - [#58](https://github.com/seng321-team16/phishguard-trainer/issues/58) [T-42] Write docker-compose configuration with database and seeding hook
  - [#45](https://github.com/seng321-team16/phishguard-trainer/issues/45) [T-61] Write the UML models
  - [#43](https://github.com/seng321-team16/phishguard-trainer/issues/43) [T-55] Write the C4 architecture documentation
  - [#41](https://github.com/seng321-team16/phishguard-trainer/issues/41) [T-63] Create the monorepo skeleton (api, web, contract) with tooling
  - [#39](https://github.com/seng321-team16/phishguard-trainer/issues/39) [T-62] Record the technology stack and architecture style (ADR-0001)
  - [#20](https://github.com/seng321-team16/phishguard-trainer/issues/20) [US-18] One-command Docker deployment
  - [#16](https://github.com/seng321-team16/phishguard-trainer/issues/16) [US-14] Scenario data model and CRUD API
  - [#4](https://github.com/seng321-team16/phishguard-trainer/issues/4) [US-02] Log in and out
  - [#3](https://github.com/seng321-team16/phishguard-trainer/issues/3) [US-01] Register an account
- Commits: [all my commits](https://github.com/seng321-team16/phishguard-trainer/commits?author=dalikaan)

**Work completed (Sprint 3)**
Sprint 3: GitHub Actions pipeline with coverage gates, final API contract, API implementation (authentication, roles, rate limit, training sessions, scoring, scenario management, audit events), seed scenarios, one-shot migration service, release `v0.3.0`.
- Pull requests authored:
  - [#84](https://github.com/seng321-team16/phishguard-trainer/pull/84) chore: sync main into develop after v0.2.0
  - [#95](https://github.com/seng321-team16/phishguard-trainer/pull/95) chore(deps): enable npm updates with grouping and PR limit
  - [#114](https://github.com/seng321-team16/phishguard-trainer/pull/114) ci(github): add CI workflow for lint, test, build and docker [T-44]
  - [#119](https://github.com/seng321-team16/phishguard-trainer/pull/119) feat(contract): finalise the OpenAPI contract and regenerate the types [T-12]
  - [#120](https://github.com/seng321-team16/phishguard-trainer/pull/120) feat(content): add indicator vocabulary and shared constants [T-18]
  - [#121](https://github.com/seng321-team16/phishguard-trainer/pull/121) feat(api): add problem+json error handling and contract request validation [T-13, T-12]
  - [#122](https://github.com/seng321-team16/phishguard-trainer/pull/122) feat(auth): domain schema, registration, login, RBAC, rate limit and admin bootstrap [T-65, T-02, T-05, T-08, T-10, T-40]
  - [#123](https://github.com/seng321-team16/phishguard-trainer/pull/123) feat(training): scenario selection, sessions, answers, scoring and results history [T-19, T-20, T-24, T-27, T-30]
  - [#124](https://github.com/seng321-team16/phishguard-trainer/pull/124) feat(admin): scenario CRUD and audit events, plus the review fixes of the stack [T-32, T-33]
  - [#125](https://github.com/seng321-team16/phishguard-trainer/pull/125) chore(quality): drop unused exports and reuse the training error texts in tests [T-27]
  - [#143](https://github.com/seng321-team16/phishguard-trainer/pull/143) ci: enforce api line-coverage gate (T-45)
  - [#145](https://github.com/seng321-team16/phishguard-trainer/pull/145) ci: add dependency audit and licence check (T-49)
  - [#147](https://github.com/seng321-team16/phishguard-trainer/pull/147) fix(docker): run migrations and seed in a one-shot migrate service (T-12)
  - [#156](https://github.com/seng321-team16/phishguard-trainer/pull/156) ci: enforce web line-coverage gate (T-45)
  - [#157](https://github.com/seng321-team16/phishguard-trainer/pull/157) docs(process): add decision log for open acceptance-criteria questions (T-57)
  - [#158](https://github.com/seng321-team16/phishguard-trainer/pull/158) feat(content): add 30 seed scenarios and the idempotent seed script (T-15, T-16)
  - [#169](https://github.com/seng321-team16/phishguard-trainer/pull/169) chore(release): release v0.3.0 [T-73]
  - [#170](https://github.com/seng321-team16/phishguard-trainer/pull/170) chore: sync main into develop after v0.3.0
- Pull requests reviewed: [#81](https://github.com/seng321-team16/phishguard-trainer/pull/81), [#94](https://github.com/seng321-team16/phishguard-trainer/pull/94), [#116](https://github.com/seng321-team16/phishguard-trainer/pull/116), [#127](https://github.com/seng321-team16/phishguard-trainer/pull/127), [#129](https://github.com/seng321-team16/phishguard-trainer/pull/129), [#131](https://github.com/seng321-team16/phishguard-trainer/pull/131), [#133](https://github.com/seng321-team16/phishguard-trainer/pull/133), [#135](https://github.com/seng321-team16/phishguard-trainer/pull/135), [#137](https://github.com/seng321-team16/phishguard-trainer/pull/137), [#139](https://github.com/seng321-team16/phishguard-trainer/pull/139), [#141](https://github.com/seng321-team16/phishguard-trainer/pull/141), [#149](https://github.com/seng321-team16/phishguard-trainer/pull/149), [#151](https://github.com/seng321-team16/phishguard-trainer/pull/151), [#153](https://github.com/seng321-team16/phishguard-trainer/pull/153), [#155](https://github.com/seng321-team16/phishguard-trainer/pull/155), [#160](https://github.com/seng321-team16/phishguard-trainer/pull/160), [#162](https://github.com/seng321-team16/phishguard-trainer/pull/162), [#164](https://github.com/seng321-team16/phishguard-trainer/pull/164), [#166](https://github.com/seng321-team16/phishguard-trainer/pull/166)

**Work completed (Final)**
Final: end-to-end test suite and its CI job, SonarQube analysis, administrator statistics (US-16), security hardening and ASVS review, dependency advisories closed, load and restart checks, as-built architecture, ADR-0004 to ADR-0007, deployment guide, release `v1.0.0`.
- Pull requests authored:
  - [#176](https://github.com/seng321-team16/phishguard-trainer/pull/176) chore: pre-phase 4 cleanup
  - [#183](https://github.com/seng321-team16/phishguard-trainer/pull/183) fix(api): reject placeholder JWT_SECRET and require it in production
  - [#186](https://github.com/seng321-team16/phishguard-trainer/pull/186) test(e2e): add Playwright end-to-end tests and CI job
  - [#190](https://github.com/seng321-team16/phishguard-trainer/pull/190) Static analysis, integration tests in CI and test report
  - [#191](https://github.com/seng321-team16/phishguard-trainer/pull/191) feat(admin): add admin statistics API and screen [T-38, T-39]
  - [#193](https://github.com/seng321-team16/phishguard-trainer/pull/193) feat: security hardening (T-76)
  - [#194](https://github.com/seng321-team16/phishguard-trainer/pull/194) test: complete E2E suite, fix high npm advisories
  - [#197](https://github.com/seng321-team16/phishguard-trainer/pull/197) docs: final reports and v1.0.0 preparation
  - [#198](https://github.com/seng321-team16/phishguard-trainer/pull/198) fix: final process documents and SonarQube reliability findings
- Pull requests reviewed: [#185](https://github.com/seng321-team16/phishguard-trainer/pull/185), [#188](https://github.com/seng321-team16/phishguard-trainer/pull/188), [#192](https://github.com/seng321-team16/phishguard-trainer/pull/192), [#196](https://github.com/seng321-team16/phishguard-trainer/pull/196)
- Commits: [all my commits](https://github.com/seng321-team16/phishguard-trainer/commits?author=dalikaan)

## Murat Yatağan

| Field | Content |
|---|---|
| Student number | 220205005 |
| GitHub username | myatagan |
| Role | Product Owner |
| Responsibilities | Product vision, backlog ownership and prioritisation, acceptance sign-off, scenario content, administrator statistics |
**Work completed (Sprint 1)**
Evaluated the responsibilities and RACI assignments of all team members (`docs/sprint-1/04`) and applied necessary corrections.
- Reviewed and prioritized the initial product backlog (`docs/sprint-1/06`) across Must/Should/Could categories (`US-01` to `US-25`) to define the Sprint 3 MVP scope.
- Defined product vision, scope boundaries, and domain constraints (simulator-only architecture, fictional brands/reserved domains, and seed scenario distribution).

**Work completed (Sprint 2)**
- Reviewed the Software Requirements Specification (`01-Software-Requirements-Specification.pdf`) against product vision and acceptance criteria.
- Resolved open Product Owner specification decisions (`OI-01`, `OI-02`, `OI-04`, `OI-05`, `OI-07`, `OI-08`, `OI-10`, `OI-12`, `OI-18`, `OI-19`) in the Decision Log (`docs/process/decision-log.md`, task `T-57`) covering seed scenario ratios, indicator vocabulary, scoring/trend rules, and admin statistics.
- Prepared and validated the seed scenario library content (30+ phishing and legitimate scenarios with indicators and explanations).
- Pull requests: authored [#32](https://github.com/seng321-team16/phishguard-trainer/pull/32), [#35](https://github.com/seng321-team16/phishguard-trainer/pull/35), [#71](https://github.com/seng321-team16/phishguard-trainer/pull/71)
- Pull requests reviewed and approved: [#67](https://github.com/seng321-team16/phishguard-trainer/pull/67), [#74](https://github.com/seng321-team16/phishguard-trainer/pull/74), [#78](https://github.com/seng321-team16/phishguard-trainer/pull/78)

**Work completed (Sprint 3)**
- Continued Product Owner ownership of the seed scenario library user story [US-06 #8](https://github.com/seng321-team16/phishguard-trainer/issues/8), including the product requirements for a 30-scenario library, the phishing/legitimate mix, difficulty coverage, scenario fields and safe fictional domains.
- Owned the Product Owner decisions recorded in the Decision Log ([docs/process/decision-log.md](https://github.com/seng321-team16/phishguard-trainer/blob/develop/docs/process/decision-log.md)): decisions D-01 to D-19 resolved all 19 open SRS questions (OI-01 to OI-19), including scoring, session completion, trends, audit events, seed distribution, indicator vocabulary and administrator statistics.
- Reviewed and approved [#157](https://github.com/seng321-team16/phishguard-trainer/pull/157), which added the decision log, confirming the documented Product Owner decisions.
- Reviewed [#158](https://github.com/seng321-team16/phishguard-trainer/pull/158), left feedback ("good job") and approved the implementation of the 30 seed scenarios and idempotent seed process (18 phishing, 12 legitimate, with at least 8 per difficulty). The implementation PR was authored by Ali Kaan Demiralp.
- Pull requests authored: none identified for this sprint.
- Pull requests reviewed and approved: [#157](https://github.com/seng321-team16/phishguard-trainer/pull/157), [#158](https://github.com/seng321-team16/phishguard-trainer/pull/158)
- Issues and product scope: [US-06 Seed scenario library](https://github.com/seng321-team16/phishguard-trainer/issues/8); [T-16 seed-script task](https://github.com/seng321-team16/phishguard-trainer/issues/112)

**Work completed (Final)**
- Continued Product Owner ownership of [US-16 Admin statistics #18](https://github.com/seng321-team16/phishguard-trainer/issues/18), a Should-priority story covering aggregate learner performance and the hardest scenarios while excluding personal per-user answer data.
- Defined the detailed statistics rules in Decision D-11 of the [Decision Log](https://github.com/seng321-team16/phishguard-trainer/blob/develop/docs/process/decision-log.md): average score rounded half up to one decimal; up to five hardest scenarios ranked by lowest correct-verdict rate; ties ordered by scenario title; and defined behaviour when fewer than five scenarios have answers.
- Tracked the delivery of the PO-owned statistics story through [#191](https://github.com/seng321-team16/phishguard-trainer/pull/191), which implemented the administrator statistics API and screen (authored by Ali Kaan Demiralp). The related user story [#18](https://github.com/seng321-team16/phishguard-trainer/issues/18) was subsequently closed.
- Final acceptance evidence is recorded in the [as-built Requirements Traceability Matrix](https://github.com/seng321-team16/phishguard-trainer/blob/develop/docs/final/Requirements-Traceability.md), which maps the delivered requirements to implementation and test evidence.
- Pull requests authored or reviewed in the Final phase: none identified under `myatagan`; the contribution in this phase was Product Owner requirements ownership and acceptance-rule definition, not implementation of the statistics feature.

## Furkan Berkay Öztürk

| Field | Content |
|---|---|
| Student number | 210204021 |
| GitHub username | [`Areca0`](https://github.com/Areca0) |
| Role | Scrum Master and Agile Process Coach |
| Responsibilities | Agile process, stand-ups, retrospectives, impediment tracking, GitHub Projects board, review coordination, administrator scenario-management interface |

**Work completed (Sprint 1):**
-Reviewed and verified Document 04 (Team Roles and RACI Matrix), checking role assignments, responsibilities, and consistency across the team. No significant discrepancies were identified.
-Updated Document 05 (Repository Workflow and Git-Flow Rules) by adding a new section on Scrum ceremonies and team coordination, covering stand-up meetings, sprint retrospectives, impediment tracking, GitHub Projects monitoring, and Pull Request review coordination.
-Created and configured the GitHub Projects board for PhishGuard Trainer, including the Sprint Board view for task tracking.
-Reviewed the initial product backlog and GitHub Issues to monitor Sprint 1 progress.
-Added the completed Sprint 1 Issues #28 and #30 to the Done column of the GitHub Projects board.
-Contribution evidence:
-GitHub Projects board: https://github.com/orgs/seng321-team16/projects/1
-Document 05 update: https://github.com/seng321-team16/phishguard-trainer/pull/33
-Sprint 1 issue tracking: Issue #28, Issue #30


**Work completed (Sprint 2):**

- Managed and updated the GitHub Projects Sprint Board, monitoring task progress and moving completed issues to the Done column.
- Coordinated Sprint 2 task progress, pull request reviews, merge operations and team communication.
- Reviewed and approved the T-64 Test Plan pull request (#63).
- Merged the T-61 UML Models pull request (#46) and updated its status on the Sprint Board.
- Created the T-66 Sprint 2 submission issue (#68) and its feature branch.
- Prepared the Sprint 2 submission document in Markdown and PDF formats, including team responsibilities, deliverable links, issue and pull request references, review records, Figma prototype links and the planned v0.2.0 release link.
- Created the T-66 pull request (#75), which was successfully merged into the develop branch.
- Initiated asynchronous stand-up and retrospective discussions to collect team progress, impediments and improvement suggestions for T-52-S2.

**Contribution evidence:**

- GitHub Projects board: https://github.com/orgs/seng321-team16/projects/1
- T-61 UML Models merge: https://github.com/seng321-team16/phishguard-trainer/pull/46
- T-64 Test Plan review: https://github.com/seng321-team16/phishguard-trainer/pull/63
- T-66 Submission Issue: https://github.com/seng321-team16/phishguard-trainer/issues/68
- T-66 Submission PR: https://github.com/seng321-team16/phishguard-trainer/pull/75

**Additional contribution evidence (Sprint 2)**

- T-52-S2 Stand-up Log and Retrospective: [Issue #80](https://github.com/seng321-team16/phishguard-trainer/issues/80), [PR #81](https://github.com/seng321-team16/phishguard-trainer/pull/81).
- T-68-S2 Contributions update: [PR #78](https://github.com/seng321-team16/phishguard-trainer/pull/78).
- Pull requests reviewed: [#63](https://github.com/seng321-team16/phishguard-trainer/pull/63), [#79](https://github.com/seng321-team16/phishguard-trainer/pull/79).

**Work completed (Sprint 3)**

- Coordinated Scrum ceremonies, sprint progress, pull request reviews and team communication.
- Prepared the Sprint 3 stand-up log and retrospective.
- Reviewed seed scenarios for fictional domains and realism.
- Implemented the administrator scenario table view, create/edit scenario form and delete confirmation.
- Prepared the Sprint 3 submission document.
- Monitored task progress through the GitHub Projects Sprint Board.

**Pull requests authored:**

- [#149](https://github.com/seng321-team16/phishguard-trainer/pull/149) T-52-S3 – Sprint 3 stand-up log and retrospective.
- [#160](https://github.com/seng321-team16/phishguard-trainer/pull/160) T-17 – Seed scenario review.
- [#162](https://github.com/seng321-team16/phishguard-trainer/pull/162) T-35 – Administrator scenario table.
- [#164](https://github.com/seng321-team16/phishguard-trainer/pull/164) T-36 – Administrator create/edit scenario form.
- [#166](https://github.com/seng321-team16/phishguard-trainer/pull/166) T-37 – Delete confirmation.
- [#168](https://github.com/seng321-team16/phishguard-trainer/pull/168) T-72 – Sprint 3 submission document.

**Pull requests reviewed:**

- [#151](https://github.com/seng321-team16/phishguard-trainer/pull/151)
- [#153](https://github.com/seng321-team16/phishguard-trainer/pull/153)
- [#155](https://github.com/seng321-team16/phishguard-trainer/pull/155)
- [#170](https://github.com/seng321-team16/phishguard-trainer/pull/170)

**Issues:**

- [#148](https://github.com/seng321-team16/phishguard-trainer/issues/148) T-52-S3
- [#159](https://github.com/seng321-team16/phishguard-trainer/issues/159) T-17
- [#161](https://github.com/seng321-team16/phishguard-trainer/issues/161) T-35
- [#163](https://github.com/seng321-team16/phishguard-trainer/issues/163) T-36
- [#165](https://github.com/seng321-team16/phishguard-trainer/issues/165) T-37
- [#167](https://github.com/seng321-team16/phishguard-trainer/issues/167) T-72

**Work completed (Final)**

- Prepared the Final stand-up log and project retrospective (T-52-F).
- Coordinated final task dependencies, review activities and submission preparation.
- Participated in reviews of administrator statistics, security hardening, end-to-end tests, final reports and process-document corrections.

**Pull requests authored:**

- [#196](https://github.com/seng321-team16/phishguard-trainer/pull/196) T-52-F – Final stand-up log and project retrospective.

**Pull requests reviewed:**

- [#191](https://github.com/seng321-team16/phishguard-trainer/pull/191) Administrator statistics API and screen.
- [#193](https://github.com/seng321-team16/phishguard-trainer/pull/193) Security hardening.
- [#194](https://github.com/seng321-team16/phishguard-trainer/pull/194) E2E test suite and dependency advisories.
- [#197](https://github.com/seng321-team16/phishguard-trainer/pull/197) Final reports and v1.0.0 preparation.
- [#198](https://github.com/seng321-team16/phishguard-trainer/pull/198) Final process-document corrections.

**Issues:**

- [#195](https://github.com/seng321-team16/phishguard-trainer/issues/195) T-52-F – Final stand-up log and project retrospective.

**Additional evidence:**

- [GitHub Projects Sprint Board](https://github.com/orgs/seng321-team16/projects/1)
- [All my commits](https://github.com/seng321-team16/phishguard-trainer/commits?author=Areca0)
- [All my assigned issues](https://github.com/seng321-team16/phishguard-trainer/issues?q=is%3Aissue+assignee%3AAreca0)



## Duhan Kaan Şenol

| Field | Content |
|---|---|
| Student number | 220205054 |
| GitHub username | `ThatsKafiBRO` |
| Role | Requirements and UX Engineer |
| Responsibilities | Requirements specification, user stories and acceptance criteria, non-functional requirements, Figma prototypes, learner interface |
| Work completed | Sprint 1: System vision and boundary (`02`) and user stories with acceptance criteria (`06`); story statements and concrete dependencies added ([task](https://github.com/seng321-team16/phishguard-trainer/issues/28)); user story issues US-01 to US-25 created |
| Issues | [Task](https://github.com/seng321-team16/phishguard-trainer/issues/28), [user stories](https://github.com/seng321-team16/phishguard-trainer/issues?q=is%3Aissue+label%3Atype%3Astory) |
| Pull requests (authored / reviewed) | Authored: [PR](https://github.com/seng321-team16/phishguard-trainer/pull/29); reviewed: [#1](https://github.com/seng321-team16/phishguard-trainer/pull/1) |
| Commits | [My commits](https://github.com/seng321-team16/phishguard-trainer/commits?author=ThatsKafiBRO) |

**Work completed (Sprint 2)**
- Pull requests authored:
  - [#70](https://github.com/seng321-team16/phishguard-trainer/pull/70) docs(backlog): add refined product backlog with Given/When/Then criteria [T-58]
  - [#57](https://github.com/seng321-team16/phishguard-trainer/pull/57) Revert "build(deps): bump react-router and react-router-dom"
  - [#56](https://github.com/seng321-team16/phishguard-trainer/pull/56) docs(ux): add UI prototypes, design tokens and UI specification [T-54]
  - [#54](https://github.com/seng321-team16/phishguard-trainer/pull/54) docs(ux): add user-flow diagrams and site map [T-59]
  - [#52](https://github.com/seng321-team16/phishguard-trainer/pull/52) docs(nfr): add non-functional requirements and quality measures [T-56]
  - [#48](https://github.com/seng321-team16/phishguard-trainer/pull/48) docs(srs): add software requirements specification [T-53]
- Pull requests reviewed: [#40](https://github.com/seng321-team16/phishguard-trainer/pull/40), [#42](https://github.com/seng321-team16/phishguard-trainer/pull/42), [#44](https://github.com/seng321-team16/phishguard-trainer/pull/44), [#46](https://github.com/seng321-team16/phishguard-trainer/pull/46), [#65](https://github.com/seng321-team16/phishguard-trainer/pull/65)
- Issues:
  - [#47](https://github.com/seng321-team16/phishguard-trainer/issues/47) [T-53] Write the Software Requirements Specification (SRS)
  - [#51](https://github.com/seng321-team16/phishguard-trainer/issues/51) [T-56] Write the non-functional requirements and quality-measure specification
  - [#53](https://github.com/seng321-team16/phishguard-trainer/issues/53) [T-59] Draw the user-flow diagrams
  - [#55](https://github.com/seng321-team16/phishguard-trainer/issues/55) [T-54] Design the UI/UX prototypes (HTML screens for Figma) and write the UI specification
  - [#69](https://github.com/seng321-team16/phishguard-trainer/issues/69) [T-58] Produce the refined product backlog with testable acceptance criteria
- Commits: [all my commits](https://github.com/seng321-team16/phishguard-trainer/commits?author=ThatsKafiBRO)

**Work completed (Sprint 3)**
- Pull requests authored:
  - [#94](https://github.com/seng321-team16/phishguard-trainer/pull/94) feat: Sprint 3 tasks T-69,T-03,T-06,T-22,T-23,T-25,T-29,T-31,T-71
- Pull requests reviewed: [#84](https://github.com/seng321-team16/phishguard-trainer/pull/84), [#119](https://github.com/seng321-team16/phishguard-trainer/pull/119)
- Issues:
  - [#85](https://github.com/seng321-team16/phishguard-trainer/issues/85) [T-69] Build the web app shell (layout, routing, API client, auth context)
  - [#86](https://github.com/seng321-team16/phishguard-trainer/issues/86) [T-03] Build the registration form
  - [#87](https://github.com/seng321-team16/phishguard-trainer/issues/87) [T-06] Build the login form and token handling
  - [#88](https://github.com/seng321-team16/phishguard-trainer/issues/88) [T-22] Build the inbox scenario view
  - [#89](https://github.com/seng321-team16/phishguard-trainer/issues/89) [T-23] Make the training layout responsive
  - [#90](https://github.com/seng321-team16/phishguard-trainer/issues/90) [T-25] Build verdict controls and the feedback panel
  - [#91](https://github.com/seng321-team16/phishguard-trainer/issues/91) [T-29] Build the session summary screen
  - [#92](https://github.com/seng321-team16/phishguard-trainer/issues/92) [T-31] Build the score history view
  - [#93](https://github.com/seng321-team16/phishguard-trainer/issues/93) [T-71] MVP acceptance walkthrough against the refined backlog
- Commits: [all my commits](https://github.com/seng321-team16/phishguard-trainer/commits?author=ThatsKafiBRO)

**Work completed (Final)**
- Pull requests authored:
  - [#185](https://github.com/seng321-team16/phishguard-trainer/pull/185) docs(requirements): add as-built requirements traceability matrix [T-79]
  - [#188](https://github.com/seng321-team16/phishguard-trainer/pull/188) docs(ux): add usability evaluation plan and test kit [T-80]
  - [#192](https://github.com/seng321-team16/phishguard-trainer/pull/192) fix(web): wait for the title and focus effects in the screen tests [T-22]
  - [#203](https://github.com/seng321-team16/phishguard-trainer/pull/203) docs(contributions): add Sprint 2, Sprint 3 and Final work for Duhan Kaan Şenol
- Pull requests reviewed: [#186](https://github.com/seng321-team16/phishguard-trainer/pull/186), [#190](https://github.com/seng321-team16/phishguard-trainer/pull/190)
- Issues:
  - [#184](https://github.com/seng321-team16/phishguard-trainer/issues/184) [T-79] Write the as-built requirements traceability matrix
  - [#187](https://github.com/seng321-team16/phishguard-trainer/issues/187) [T-80] Run a small usability evaluation (plan and test kit delivered; sessions not held yet)
- Commits: [all my commits](https://github.com/seng321-team16/phishguard-trainer/commits?author=ThatsKafiBRO)

## Erol Yağız Gemalmaz

| Field | Content |
|---|---|
| Student number | 220204057 |
| GitHub username | `ygzgemalmaz` |
| Role | Quality Assurance and Test Automation Engineer |
| Responsibilities | Test plan, unit, integration and end-to-end tests, defect tracking, coverage monitoring, SonarQube report |
| Work completed | Sprint 1: initial QA test plan, acceptance-criteria testability review and OpenAPI error-response review prepared under [QA task #30](https://github.com/seng321-team16/phishguard-trainer/issues/30) |
| Issues | [QA task #30](https://github.com/seng321-team16/phishguard-trainer/issues/30), [US-20 #22](https://github.com/seng321-team16/phishguard-trainer/issues/22), [US-23 #25](https://github.com/seng321-team16/phishguard-trainer/issues/25), [US-25 #27](https://github.com/seng321-team16/phishguard-trainer/issues/27) |
| Pull requests (authored / reviewed) | Authored: [PR #31](https://github.com/seng321-team16/phishguard-trainer/pull/31); reviewed: pending an available teammate PR |
| Commits | [My commits](https://github.com/seng321-team16/phishguard-trainer/commits?author=ygzgemalmaz) |

**Work completed (Sprint 2)**
- Pull requests authored:
  - [#63](https://github.com/seng321-team16/phishguard-trainer/pull/63) docs(qa): update test plan with tooling and NFR verification matrix [T-64]
- Pull requests reviewed: [#61](https://github.com/seng321-team16/phishguard-trainer/pull/61), [#59](https://github.com/seng321-team16/phishguard-trainer/pull/59)
- Issues:
  - [#62](https://github.com/seng321-team16/phishguard-trainer/issues/62) [T-64] Update the test plan with tooling and NFR verification
- Commits: [all my commits](https://github.com/seng321-team16/phishguard-trainer/commits?author=ygzgemalmaz)

**Work completed (Sprint 3)**
- Pull requests authored:
  - [#153](https://github.com/seng321-team16/phishguard-trainer/pull/153) docs(qa): add Sprint 3 unit-test and coverage report [T-70]
  - [#151](https://github.com/seng321-team16/phishguard-trainer/pull/151) test(qa): write XSS escaping and validation tests [T-14]
  - [#141](https://github.com/seng321-team16/phishguard-trainer/pull/141) test(qa): write role and IDOR tests [T-09]
  - [#139](https://github.com/seng321-team16/phishguard-trainer/pull/139) test(qa): write scoring unit tests [T-28]
  - [#137](https://github.com/seng321-team16/phishguard-trainer/pull/137) test(qa): write admin CRUD tests [T-34]
  - [#135](https://github.com/seng321-team16/phishguard-trainer/pull/135) test(qa): write duplicate-answer and ownership tests [T-26]
  - [#133](https://github.com/seng321-team16/phishguard-trainer/pull/133) test(qa): write answer-key leakage test [T-21]
  - [#131](https://github.com/seng321-team16/phishguard-trainer/pull/131) test(qa): write rate-limit tests [T-11]
  - [#129](https://github.com/seng321-team16/phishguard-trainer/pull/129) test(qa): write authentication tests [T-07]
  - [#127](https://github.com/seng321-team16/phishguard-trainer/pull/127) test(qa): write registration unit and integration tests [T-04]
- Pull requests reviewed: [#147](https://github.com/seng321-team16/phishguard-trainer/pull/147), [#145](https://github.com/seng321-team16/phishguard-trainer/pull/145), [#143](https://github.com/seng321-team16/phishguard-trainer/pull/143), [#125](https://github.com/seng321-team16/phishguard-trainer/pull/125), [#124](https://github.com/seng321-team16/phishguard-trainer/pull/124), [#123](https://github.com/seng321-team16/phishguard-trainer/pull/123), [#122](https://github.com/seng321-team16/phishguard-trainer/pull/122), [#121](https://github.com/seng321-team16/phishguard-trainer/pull/121), [#120](https://github.com/seng321-team16/phishguard-trainer/pull/120), [#114](https://github.com/seng321-team16/phishguard-trainer/pull/114), [#95](https://github.com/seng321-team16/phishguard-trainer/pull/95)
- Issues:
  - [#152](https://github.com/seng321-team16/phishguard-trainer/issues/152) [T-70] Write the Sprint 3 unit-test and coverage report
  - [#150](https://github.com/seng321-team16/phishguard-trainer/issues/150) [T-14] Write XSS escaping and validation tests
  - [#140](https://github.com/seng321-team16/phishguard-trainer/issues/140) [T-09] Write role and IDOR tests
  - [#138](https://github.com/seng321-team16/phishguard-trainer/issues/138) [T-28] Write scoring unit tests
  - [#136](https://github.com/seng321-team16/phishguard-trainer/issues/136) [T-34] Write admin CRUD tests
  - [#134](https://github.com/seng321-team16/phishguard-trainer/issues/134) [T-26] Write duplicate-answer and ownership tests
  - [#132](https://github.com/seng321-team16/phishguard-trainer/issues/132) [T-21] Write answer-key leakage test
  - [#130](https://github.com/seng321-team16/phishguard-trainer/issues/130) [T-11] Write rate-limit tests
  - [#128](https://github.com/seng321-team16/phishguard-trainer/issues/128) [T-07] Write authentication tests
  - [#126](https://github.com/seng321-team16/phishguard-trainer/issues/126) [T-04] Write registration unit and integration tests
  - [#22](https://github.com/seng321-team16/phishguard-trainer/issues/22) [US-20] Test suite and test plan
- Commits: [all my commits](https://github.com/seng321-team16/phishguard-trainer/commits?author=ygzgemalmaz)

**Work completed (Final)**

- T-50: Repeated the SonarQube scan and checked S4790 against the UUID v5 implementation in the seed script.
- T-74: Reproduced the API test results locally with PostgreSQL 16 and checked the integration totals against CI.
- T-47: Verified the 36 Chromium tests in the Playwright CI log. See the [QA verification note](docs/final/QA-Verification.md).
- Reviews: [#176](https://github.com/seng321-team16/phishguard-trainer/pull/176) and [#183](https://github.com/seng321-team16/phishguard-trainer/pull/183).
