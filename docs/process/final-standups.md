# Final Sprint Stand-up Log

| Field | Value |
|---|---|
| Project | PhishGuard Trainer – a phishing-awareness simulator |
| Version | 1.0 |
| Date | 2026-12-26 |
| Owner | Furkan Berkay Öztürk (`Areca0`) – Scrum Master |
| Team | SENG 321 – Team 16 |
| Related tasks | T-52-F (this document and the [project retrospective](project-retrospective.md)) |
| Source | GitHub records of this repository: pull requests, reviews, issues and CI runs |

---

## 1 About this log

The Final sprint ran from the release `v0.3.0` on 14 December 2026 to the deadline on 27 December 2026.

The GitHub records contain no notes of stand-up meetings for this sprint. This log therefore reports the progress that the records show, and it does not report what members said. Times are in Turkish time (UTC+3).

---

## 2 Progress log

No pull request was merged between 15 and 25 December. The 11 pull requests below were merged on 26 December.

| Merged | Pull request | Title | Author | Approved by |
|---|---|---|---|---|
| 15:17 | [#176](https://github.com/seng321-team16/phishguard-trainer/pull/176) | chore: pre-phase 4 cleanup | Ali Kaan Demiralp | Erol Yağız Gemalmaz |
| 16:20 | [#183](https://github.com/seng321-team16/phishguard-trainer/pull/183) | fix(api): reject placeholder JWT_SECRET and require it in production | Ali Kaan Demiralp | Erol Yağız Gemalmaz |
| 17:35 | [#185](https://github.com/seng321-team16/phishguard-trainer/pull/185) | docs(requirements): add as-built requirements traceability matrix [T-79] | Duhan Kaan Şenol | Ali Kaan Demiralp |
| 17:40 | [#188](https://github.com/seng321-team16/phishguard-trainer/pull/188) | docs(ux): add usability evaluation plan and test kit [T-80] | Duhan Kaan Şenol | Ali Kaan Demiralp |
| 17:42 | [#186](https://github.com/seng321-team16/phishguard-trainer/pull/186) | test(e2e): add Playwright end-to-end tests and CI job | Ali Kaan Demiralp | Duhan Kaan Şenol |
| 19:07 | [#190](https://github.com/seng321-team16/phishguard-trainer/pull/190) | Static analysis, integration tests in CI and test report | Ali Kaan Demiralp | Duhan Kaan Şenol |
| 20:37 | [#191](https://github.com/seng321-team16/phishguard-trainer/pull/191) | feat(admin): add admin statistics API and screen [T-38, T-39] | Ali Kaan Demiralp | Furkan Berkay Öztürk |
| 20:42 | [#192](https://github.com/seng321-team16/phishguard-trainer/pull/192) | fix(web): wait for the title and focus effects in the screen tests [T-22] | Duhan Kaan Şenol | Ali Kaan Demiralp |
| 20:49 | [#193](https://github.com/seng321-team16/phishguard-trainer/pull/193) | feat: security hardening (T-76) | Ali Kaan Demiralp | Furkan Berkay Öztürk |
| 21:30 | [#194](https://github.com/seng321-team16/phishguard-trainer/pull/194) | test: complete E2E suite, fix high npm advisories | Ali Kaan Demiralp | Furkan Berkay Öztürk |
| 21:40 | [#196](https://github.com/seng321-team16/phishguard-trainer/pull/196) | docs(process): add final stand-ups and project retrospective [T-52-F] | Furkan Berkay Öztürk | Ali Kaan Demiralp |

Pull request [#197](https://github.com/seng321-team16/phishguard-trainer/pull/197) with the final reports and the preparation of `v1.0.0` follows after this log.

### Per member

| Member | Pull requests merged | Pull requests approved |
|---|---|---|
| Ali Kaan Demiralp | 7 | 4 |
| Duhan Kaan Şenol | 3 | 2 |
| Furkan Berkay Öztürk | 1 | 3 |
| Erol Yağız Gemalmaz | 0 | 2 |
| Murat Yatağan | 0 | 0 |

---

## 3 Optional scope

The backlog allows the two Could stories only when all Must and Should work is done ([refined backlog](../sprint-2/03-Refined-Product-Backlog.md), section 7.1).

| Story | State in `v1.0.0` |
|---|---|
| US-24 Forgot-password flow ([#26](https://github.com/seng321-team16/phishguard-trainer/issues/26)) | Not built |
| US-25 Difficulty filter ([#27](https://github.com/seng321-team16/phishguard-trainer/issues/27)) | The API accepts a difficulty; the web application has no control for it |

---

## 4 Blockers

| ID | Blocker | Status |
|---|---|---|
| B-01 | The Figma file of the prototypes was missing. | Closed: the [UI document](../sprint-2/04-UI-UX-Prototypes.md) has the links since version 1.2 |
| B-02 | The CI workflow had not run on GitHub and no check was required. | Closed: CI runs since 13 December; `lint`, `test`, `build`, `docker`, `audit` and `e2e` are required on `develop` and `main` |
| B-03 | The product uses Node 20, but the test tools need a newer version. | Closed by decision: [ADR-0007](../adr/0007-node-versions-for-product-and-test-tooling.md) |
| B-04 | The API started with the placeholder `JWT_SECRET` ([#178](https://github.com/seng321-team16/phishguard-trainer/issues/178)). | Closed with [#183](https://github.com/seng321-team16/phishguard-trainer/pull/183) and [#193](https://github.com/seng321-team16/phishguard-trainer/pull/193) |
| B-05 | No usability session was held, so NFR-07 and NFR-08 are not measured. | Open: known limitation of `v1.0.0`, see the [usability evaluation](../final/Usability-Evaluation.md) |
| B-06 | The response time under load (NFR-03) was not measured. | Closed: measured with 20 learners, see the [test report](../final/Integration-and-E2E-Test-Report.md), section 5 |
