# Final QA verification

The [develop run](https://github.com/seng321-team16/phishguard-trainer/actions/runs/52101941297) tested commit `17751fb937c68964cb86c4b29c048fb3beb38a87` on 27 December 2026. The results below extend the [release candidate report](Integration-and-E2E-Test-Report.md) after the web changes. Repeat the checks if the release changes the tested code.

| Check | Evidence | Result |
|---|---|---|
| T-74 | [API and web job](https://github.com/seng321-team16/phishguard-trainer/actions/runs/52101941297/job/161104812181) | 648 integration tests passed across 16 files. One registration rate-limit case remains todo. The API total includes 689 other passing tests, giving 1,337 passes. |
| T-47 | [Playwright job](https://github.com/seng321-team16/phishguard-trainer/actions/runs/52101941297/job/161104812131) | 36 Chromium tests passed in 49.3 seconds. The 38-test multi-browser result belongs to the earlier local run. |
| Coverage | Vitest line coverage in the test job | API 98.82%, web 98.31%. All 342 web tests passed. |

Local verification on Windows with Node 24.22.0 and a fresh PostgreSQL 16 Alpine test container reproduced the CI totals and line percentages with `npm run test:coverage`. The browser results above come from CI only.

## T-50 measurement scope

The [earlier SonarQube report](Static-Analysis.md) records a reduction from 65 to 0 minutes of estimated remediation effort before admin statistics and security hardening.

Two fresh local scans passed the quality gate on the commit above. SonarQube Community 26.12.0.136340 used the repository configuration and both LCOV files from the linked CI run. The second scan measured 8,179 lines of code, 96.4% coverage, 1.3% duplication, 0 bugs, 0 code smells, 0 minutes of estimated remediation effort for smells and 0 security hotspots.

The one reported vulnerability (S4790, SHA-1 in `api/prisma/seed.ts`) is a false positive. See [Static-Analysis.md](Static-Analysis.md).

The verification scan flagged line 52 of [seed.ts](../../api/prisma/seed.ts#L52). The seed script derives a repeatable UUID v5 from a namespace and a name. The hash protects no secret. The scanner counted one finding before manual classification.

The team's Overall Code dashboard shows zero open security issues, 96.4% coverage and 1.3% duplication. The rule and file above come from the local SonarQube issue record.

![SonarQube Overall Code dashboard with a passing quality gate](evidence/sonar-final-overview.jpeg)
