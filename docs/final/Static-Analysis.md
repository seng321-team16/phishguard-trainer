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

SonarQube Community Build 26.12, default quality gate "Sonar way", analysis of 26 December 2026 (version 0.3.0, about 7,800 lines of code). Quality gate: **Passed**.

![SonarQube overall code after the fixes](evidence/sonar-overview.png)

| Measure (overall code) | First analysis | After the fixes and triage |
|---|---|---|
| Security issues (rating) | 1 (D) | 0 (A) |
| Reliability issues (rating) | 5 (D) | 0 (A) |
| Maintainability issues (rating) | 0 (A) | 0 (A) |
| Security hotspots | 0 | 0 |
| Coverage | 95.0 % | 95.0 % |
| Duplicated lines | 1.4 % | 1.4 % |

The quality gate passed in both analyses, because "Sonar way" judges new code only. The ratings of the overall code were therefore reviewed separately.

## Findings and their treatment

| Finding (rule) | Location | Treatment |
|---|---|---|
| Sort without a compare function (S2871) | `api/src/services/auditService.ts` | Fixed: `localeCompare` |
| Regular expression with backtracking (S8786) | `api/prisma/seed.ts`, slug | Fixed: simpler expression |
| Regular expression with backtracking (S8786) | `api/prisma/seed.ts`, padding | Fixed: `replaceAll` |
| Regular expression with backtracking (S8786) | `web/src/features/auth/RegisterPage.tsx` | Fixed: unambiguous e-mail pattern |
| Weak hash algorithm (S4790) | `api/prisma/seed.ts` | False positive: SHA-1 only derives name-based UUIDs (version 5, RFC 9562) and protects no secret |
| Label without accessible text (S6853) | `web/src/features/training/VerdictControls.tsx` | False positive: the text is in nested elements; the end-to-end test finds the radio button by its accessible name |

## Technical-debt assessment

SonarQube estimated 65 minutes of remediation effort for code smells in the first analysis (debt ratio 0.0 %, maintainability A). After the fixes and the triage it reports 0 minutes.

This figure does not mean that the project has no technical debt. The analysis does not see the following:

| Debt | Impact | Plan |
|---|---|---|
| Community Build does not analyse injection flows (SQL injection, XSS) | These risks are not covered by this scan | They rely on Prisma's parameterised queries, contract validation and the XSS and safety tests |
| Known advisories in dependencies (`npm audit`: 7 moderate, 6 high on 26 December 2026) | CI blocks only critical advisories in production dependencies | Upgrade Prisma and React Router to their next major versions |
| Registration is not rate-limited (#181) | Accounts can be created without limit | Add the limiter of US-04 |
| Administrator statistics (US-16, #18) are not built | The screen is a placeholder | Planned story |
| Score history has no chart (#182) | Only a table and a trend label | Could-have, deferred |
| Test plan links test files that do not exist (#180) and one acceptance criterion is worded wrongly (#179) | Documentation debt | Correct the two documents |
