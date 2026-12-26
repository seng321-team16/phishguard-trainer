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
