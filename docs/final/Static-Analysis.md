# Static analysis with SonarQube (US-23)

The analysis runs against a local SonarQube Community server in Docker. Its configuration is `sonar-project.properties` in the repository root. The results and the technical-debt assessment are written from the dashboard of the run.

## How to run

1. Start the server and wait about two minutes: `docker run -d --name sonarqube -p 9000:9000 sonarqube:community`
2. Open `http://localhost:9000`, log in with `admin` / `admin`, set a new password and create a user token (My Account, Security).
3. Produce coverage with the integration tests included (PowerShell):

   ```powershell
   docker compose --profile test up -d db-test
   $env:TEST_DATABASE_URL = "postgres://phishguard_test:phishguard_test@localhost:5433/phishguard_test"
   npm run test:coverage
   ```

4. Scan from the repository root: `npx --yes @sonar/scan -Dsonar.host.url=http://localhost:9000 -Dsonar.token=<token>`

The token is a secret: pass it on the command line or as `SONAR_TOKEN`, never commit it.

## Results

SonarQube Community Build 26.12, default quality gate "Sonar way", last analysis on 26 December 2026 on the release candidate of `v1.0.0` (`develop`, commit `88cd3c1`). Quality gate: **Passed**.

![SonarQube overall code of the release candidate](evidence/sonar-overview.png)

| Measure (overall code) | First analysis (`v0.3.0`) | After the first fixes | Release candidate, before the fix | Release candidate |
|---|---|---|---|---|
| Security issues (rating) | 1 (D) | 0 (A) | 0 (A) | 0 (A) |
| Reliability issues (rating) | 5 (D) | 0 (A) | 6 (C) | 0 (A) |
| Maintainability issues (rating) | 0 (A) | 0 (A) | 0 (A) | 0 (A) |
| Security hotspots | 0 | 0 | 0 | 0 |
| Coverage | 95.0 % | 95.0 % | 96.4 % | 96.4 % |
| Duplicated lines | 1.4 % | 1.4 % | 1.3 % | 1.3 % |

The release candidate contains the admin statistics (US-16), the security hardening (T-76) and the update to React Router 7. This update caused the six new reliability findings: in version 7, `navigate()` can return a promise.

The quality gate passed in every analysis, because "Sonar way" judges new code only. The ratings of the overall code were therefore reviewed separately.

## Findings and their treatment

| Finding (rule) | Location | Treatment |
|---|---|---|
| Sort without a compare function (S2871) | `api/src/services/auditService.ts` | Fixed: `localeCompare` |
| Regular expression with backtracking (S8786) | `api/prisma/seed.ts`, slug | Fixed: simpler expression |
| Regular expression with backtracking (S8786) | `api/prisma/seed.ts`, padding | Fixed: `replaceAll` |
| Regular expression with backtracking (S8786) | `web/src/features/auth/RegisterPage.tsx` | Fixed: unambiguous e-mail pattern |
| Weak hash algorithm (S4790) | `api/prisma/seed.ts` | False positive: SHA-1 only derives name-based UUIDs (version 5, RFC 9562) and protects no secret |
| Label without accessible text (S6853) | `web/src/features/training/VerdictControls.tsx` | False positive: the text is in nested elements; the end-to-end test finds the radio button by its accessible name |
| Promise that is not awaited (S9383), 6 findings | `ScenarioFormPage.tsx` (2), `RegisterPage.tsx`, `SummaryPage.tsx`, `TrainingPage.tsx`, `useStartSession.ts` in `web/src/features/` | Fixed: the navigation calls are marked with `void`, because nothing has to wait for them ([#198](https://github.com/seng321-team16/phishguard-trainer/pull/198)) |

## Technical-debt assessment

SonarQube estimated 65 minutes of remediation effort for code smells in the first analysis (debt ratio 0.0 %, maintainability A). After the fixes and the triage it reports 0 minutes.

This figure does not mean that the project has no technical debt. The analysis does not see the following:

| Debt | Impact | Plan |
|---|---|---|
| Community Build does not analyse injection flows (SQL injection, XSS) | These risks are not covered by this scan | They rely on Prisma's parameterised queries, contract validation and the XSS and safety tests |
| Known advisories in development tooling (`npm audit`: 6 moderate, 2 high on 26 December 2026; production dependencies: 0) | Developer machines only; the Prism mock server pulls the old packages | Update Prism when a fixed version exists |
| Registration is not rate-limited (#181) | Accounts can be created without limit | Add the limiter of US-04 |
| Score history has no chart (#182) | Only a table and a trend label | Could-have, deferred |
| One acceptance criterion is worded wrongly (AC-18.1, #179) | Documentation debt | The traceability matrix, section 5.3, gives the correct reading |
| Up to five Prisma clients in one API process; the admin feature of the web application imports from the training feature | More connections than needed; changes in one feature can affect the other | [Architecture as built](Architecture-As-Built.md), DIFF-04 and DIFF-14; first refactoring after `v1.0.0` |
| No request log and no request id in the API | An error line cannot be matched to a request | Architecture as built, DIFF-02 |
