# Final Submission Document

| Field | Value |
|---|---|
| Project | PhishGuard Trainer – a phishing-awareness simulator |
| Team | SENG 321 Software Engineering – Team 16 |
| Phase | Final |
| Date | 27 December 2026 |
| Repository | [seng321-team16/phishguard-trainer](https://github.com/seng321-team16/phishguard-trainer) |
| Release | [`v1.0.0`](https://github.com/seng321-team16/phishguard-trainer/releases/tag/v1.0.0) |

---

## 1 Required deliverables

| Deliverable | Where |
|---|---|
| Live product that starts with one Docker Compose command | Section 2; [deployment guide](Deployment-Guide.md) |
| Automated integration and end-to-end test report | [Integration-and-E2E-Test-Report.md](Integration-and-E2E-Test-Report.md); [CI run](https://github.com/seng321-team16/phishguard-trainer/actions/runs/51986798427) |
| SonarQube and technical-debt report | [Static-Analysis.md](Static-Analysis.md) |
| Live demonstration and architectural defence | In class; basis: [Architecture-As-Built.md](Architecture-As-Built.md), section 10, and the [decision records](../adr/README.md) |

Supporting documents: [requirements traceability](Requirements-Traceability.md), [security review](Security-Review.md), [usability evaluation](Usability-Evaluation.md), [test plan](../qa/Test-Plan.md), [QA verification](QA-Verification.md), [individual contributions](../../CONTRIBUTIONS.md).

---

## 2 Start the product

Only Docker with Docker Compose is needed.

```bash
git clone https://github.com/seng321-team16/phishguard-trainer.git
cd phishguard-trainer
cp .env.example .env
docker compose up --build
```

Before the last command, replace the `change-me` values in `.env`: `JWT_SECRET` needs at least 32 characters, `ADMIN_BOOTSTRAP_PASSWORD` at least 12. The API refuses to start with the example values ([ADR-0006](../adr/0006-fail-closed-startup-configuration.md)).

Open `http://localhost:8080` and log in with the administrator of `.env`, or register a learner.

---

## 3 Results

| Question | Result | Evidence |
|---|---|---|
| Are the Must requirements met? | 68 of 68. Should: 11 of 12. Could: 1 of 5, 1 partly | [Traceability](Requirements-Traceability.md), section 3 |
| Are the quality requirements met? | 35 of 37; the other 2 are not measured (section 4) | Traceability, section 4 |
| Do the tests pass? | 1,337 API, 342 web and 36 end-to-end tests in CI; 38 end-to-end tests with Firefox and Edge | [Test report](Integration-and-E2E-Test-Report.md) |
| Coverage | API 98.82 %, web 98.31 % of the lines; gate 80 % | Test report, section 1 |
| Response time with 20 learners | p95 at most 39 ms; limit 300 ms | Test report, section 5 |
| Open defects of severity Critical or High on 27 December 2026 | 0 (NFR-17) | Traceability, section 4 |
| Static analysis | Quality gate passed, 0 open issues, ratings A | [Static analysis](Static-Analysis.md) |
| Security | 38 of 38 applicable OWASP ASVS Level 1 items; 0 known advisories in production dependencies | [Security review](Security-Review.md) |
| Required checks before a merge | `lint`, `test`, `build`, `docker`, `audit`, `e2e` and one approval | [`ci.yml`](../../.github/workflows/ci.yml), branch rule `protect-main-develop` |

---

## 4 Known limitations

| Limitation | Record |
|---|---|
| The usability evaluation with at least five participants has not been held, so NFR-07 and NFR-08 are not measured. | [Usability evaluation](Usability-Evaluation.md) |
| Registration is not rate-limited (Should, FR-16). | [#181](https://github.com/seng321-team16/phishguard-trainer/issues/181), [ADR-0004](../adr/0004-login-rate-limit-failed-attempts-only.md) |
| The score history has no chart (Could, FR-51). | [#182](https://github.com/seng321-team16/phishguard-trainer/issues/182) |
| Password reset (US-24) is not built; the difficulty filter (US-25) works in the API only (Could). | [#26](https://github.com/seng321-team16/phishguard-trainer/issues/26), [#27](https://github.com/seng321-team16/phishguard-trainer/issues/27) |
| Architectural limits, for example no token revocation and one API process | [Architecture](Architecture-As-Built.md), section 10.4 |

---

## 5 Pull requests of the Final phase

| Pull request | Title | Author | Approved by |
|---|---|---|---|
| [#176](https://github.com/seng321-team16/phishguard-trainer/pull/176) | chore: pre-phase 4 cleanup | Ali Kaan Demiralp | Erol Yağız Gemalmaz |
| [#183](https://github.com/seng321-team16/phishguard-trainer/pull/183) | fix(api): reject placeholder JWT_SECRET and require it in production | Ali Kaan Demiralp | Erol Yağız Gemalmaz |
| [#185](https://github.com/seng321-team16/phishguard-trainer/pull/185) | docs(requirements): add as-built requirements traceability matrix [T-79] | Duhan Kaan Şenol | Ali Kaan Demiralp |
| [#186](https://github.com/seng321-team16/phishguard-trainer/pull/186) | test(e2e): add Playwright end-to-end tests and CI job | Ali Kaan Demiralp | Duhan Kaan Şenol |
| [#188](https://github.com/seng321-team16/phishguard-trainer/pull/188) | docs(ux): add usability evaluation plan and test kit [T-80] | Duhan Kaan Şenol | Ali Kaan Demiralp |
| [#190](https://github.com/seng321-team16/phishguard-trainer/pull/190) | Static analysis, integration tests in CI and test report | Ali Kaan Demiralp | Duhan Kaan Şenol |
| [#191](https://github.com/seng321-team16/phishguard-trainer/pull/191) | feat(admin): add admin statistics API and screen [T-38, T-39] | Ali Kaan Demiralp | Furkan Berkay Öztürk |
| [#192](https://github.com/seng321-team16/phishguard-trainer/pull/192) | fix(web): wait for the title and focus effects in the screen tests [T-22] | Duhan Kaan Şenol | Ali Kaan Demiralp |
| [#193](https://github.com/seng321-team16/phishguard-trainer/pull/193) | feat: security hardening (T-76) | Ali Kaan Demiralp | Furkan Berkay Öztürk |
| [#194](https://github.com/seng321-team16/phishguard-trainer/pull/194) | test: complete E2E suite, fix high npm advisories | Ali Kaan Demiralp | Furkan Berkay Öztürk |
| [#196](https://github.com/seng321-team16/phishguard-trainer/pull/196) | docs(process): add final stand-ups and project retrospective [T-52-F] | Furkan Berkay Öztürk | Ali Kaan Demiralp |
| [#197](https://github.com/seng321-team16/phishguard-trainer/pull/197) | docs: final reports and v1.0.0 preparation | Ali Kaan Demiralp | Furkan Berkay Öztürk |
| [#198](https://github.com/seng321-team16/phishguard-trainer/pull/198) | fix: final process documents and SonarQube reliability findings | Ali Kaan Demiralp | Furkan Berkay Öztürk |
| [#199](https://github.com/seng321-team16/phishguard-trainer/pull/199) | docs(contributions): update Scrum Master contributions | Furkan Berkay Öztürk | Ali Kaan Demiralp |
| [#203](https://github.com/seng321-team16/phishguard-trainer/pull/203) | docs(contributions): add Sprint 2, Sprint 3 and Final work for Duhan Kaan Şenol | Duhan Kaan Şenol | Ali Kaan Demiralp |
| [#204](https://github.com/seng321-team16/phishguard-trainer/pull/204) | docs(contributions): add Murat Sprint 3 and Final work | Murat Yatağan | Ali Kaan Demiralp |
| [#206](https://github.com/seng321-team16/phishguard-trainer/pull/206) | docs(qa): final QA verification and contributions (T-50, T-74, T-47) | Erol Yağız Gemalmaz | Ali Kaan Demiralp |

The work of each member over all sprints is in [CONTRIBUTIONS.md](../../CONTRIBUTIONS.md).
