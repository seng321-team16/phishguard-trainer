# PhishGuard Trainer

A web-based phishing-awareness **simulator**. Learners judge fictional emails, receive feedback on the red flags they missed, and track their score over time. Administrators manage the scenario library. The system never sends email and never contacts real targets.

**Course:** SENG 321 Software Engineering · **Team:** Takım 16

## Team

| Member | Role |
|---|---|
| Ali Kaan Demiralp | Lead Software Architect and Technical Lead; DevOps and CI/CD Engineer |
| Murat Yatağan | Product Owner |
| Furkan Berkay Öztürk | Scrum Master and Agile Process Coach |
| Duhan Kaan Şenol | Requirements and UX Engineer |
| Erol Yağız Gemalmaz | Quality Assurance and Test Automation Engineer |

## Repository layout

| Path | Content |
|---|---|
| `api/` | Backend service and the OpenAPI contract (`api/openapi.yaml`) |
| `web/` | Web client |
| `packages/contract/` | TypeScript types generated from the OpenAPI contract |
| `e2e/` | End-to-end tests (Playwright) |
| `deploy/` | Deployment configuration (nginx); the Compose file is `docker-compose.yml` in the repository root |
| `docs/` | Project documentation, one folder per sprint plus `adr/`, `qa/`, `process/` and `product/` |
| `.github/` | Issue and pull request templates, CODEOWNERS, automation |

## Documentation

| Area | Documents |
|---|---|
| Sprint 1 | [Proposal](docs/sprint-1/01-Project-Proposal.md), [vision and boundary](docs/sprint-1/02-System-Vision-and-Boundary.md), [roles and RACI](docs/sprint-1/04-Team-Roles-and-RACI.md), [workflow and Git-Flow](docs/sprint-1/05-Repository-Workflow-and-Git-Flow.md), [initial backlog](docs/sprint-1/06-Initial-Product-Backlog.md) |
| Sprint 2 | [Submission](docs/sprint-2/00-Sprint-2-Submission.md), [SRS](docs/sprint-2/01-Software-Requirements-Specification.md), [NFR](docs/sprint-2/02-Non-Functional-Requirements-and-Quality-Measures.md), [refined backlog](docs/sprint-2/03-Refined-Product-Backlog.md), [UI/UX](docs/sprint-2/04-UI-UX-Prototypes.md), [user flows](docs/sprint-2/05-User-Flows.md), [C4](docs/sprint-2/06-Architecture-C4.md), [UML](docs/sprint-2/07-UML-Models.md) |
| Sprint 3 | [Submission](docs/sprint-3/00-Sprint-3-Submission.md), [MVP acceptance walkthrough](docs/sprint-3/MVP-Acceptance-Walkthrough.md), [unit test and coverage report](docs/sprint-3/Unit-Test-and-Coverage-Report.md) |
| Architecture decisions | [ADR index](docs/adr/README.md) |
| Quality | [Test plan](docs/qa/Test-Plan.md), [acceptance criteria review](docs/qa/Acceptance-Criteria-Review.md), [OpenAPI error review](docs/qa/OpenAPI-Error-Review.md) |
| Process | [Decision log](docs/process/decision-log.md), [Sprint 2 retrospective](docs/process/sprint-2-retrospective.md), [Sprint 3 retrospective](docs/process/sprint-3-retrospective.md) |
| Final | [Final submission](docs/final/00-Final-Submission.md), [Integration and E2E test report](docs/final/Integration-and-E2E-Test-Report.md), [static analysis](docs/final/Static-Analysis.md), [requirements traceability](docs/final/Requirements-Traceability.md), [architecture as built](docs/final/Architecture-As-Built.md), [deployment guide](docs/final/Deployment-Guide.md), [security review](docs/final/Security-Review.md), [usability evaluation](docs/final/Usability-Evaluation.md) |
| Contract | [OpenAPI](api/openapi.yaml) |

## Development

The repository is an npm workspaces monorepo: `api` (Express), `web` (React + Vite), `e2e` (Playwright) and `packages/contract` (TypeScript types generated from `api/openapi.yaml`). The product runs on Node.js 20 LTS (see `.nvmrc`); the web and end-to-end tests need Node.js 22.22 or newer ([ADR-0007](docs/adr/0007-node-versions-for-product-and-test-tooling.md)).

| Step | Command | What it does |
|---|---|---|
| Install | `npm ci` | Installs the dependencies of every workspace from `package-lock.json` |
| Run | `npm run dev` | Starts the API on `http://localhost:3000` and the web client on `http://localhost:5173` (Vite proxies `/api` to the API) |
| Test | `npm test` | Runs the unit tests of every workspace (`npm run test:coverage` also writes `coverage/`) |
| Check | `npm run lint`, `npm run typecheck`, `npm run build` | ESLint, TypeScript and production builds |
| Contract types | `npm run gen:contract` | Regenerates `packages/contract/src/schema.d.ts` after a change to `api/openapi.yaml` |

### API contract: lint and mock server

`api/openapi.yaml` is the single source of truth for the API. Two root scripts work on it directly, so the web client can be built before the real API exists.

| Command | What it does |
|---|---|
| `npm run lint:api` | Lints the contract with Spectral (`.spectral.yaml`). Any error fails the command; warnings are only printed. |
| `npm run mock` | Starts a Prism mock of the contract on `http://localhost:4010`. No database and no API process are needed. |

Rules in `.spectral.yaml`, on top of the standard `spectral:oas` set: every operation has an `operationId`, at least one tag and at least one 4xx response (the liveness probe is the only exception), and every 4xx/5xx response uses `application/problem+json` only.

Frontend development against the mock:

1. Run `npm run mock` in one terminal. The mock serves the same paths as the real API, for example `GET http://localhost:4010/api/v1/health` returns the contract example `{ "status": "ok" }`.
2. Point the web client at it by setting `VITE_API_BASE=http://localhost:4010` (in `web/.env.local`, which is not committed, or in the shell) and run `npm run dev -w @phishguard/web` in a second terminal. `VITE_API_BASE` is the origin that web API calls are built on (`${VITE_API_BASE}/api/v1/...`); when it is not set, calls stay on the same origin and the Vite proxy forwards `/api` to the real API on port 3000. The existing health call in `web/src/api/health.ts` still uses the same-origin path only; new API modules must read the variable.

Notes on the mock:

- Responses are the examples from the contract; where no example exists Prism builds one from the schema. Nothing is stored, so a `POST` does not change a later `GET`.
- Protected operations need any `Authorization: Bearer <text>` header; without it the mock answers 401, as the contract says.
- To see a specific error, send the header `Prefer: code=<status>`, for example `Prefer: code=403`.
- The mock reads a copy of the contract that has the `/api/v1` prefix on every path (written to `node_modules/.cache/phishguard/`). Restart `npm run mock` after a change to `api/openapi.yaml`.

Configuration comes from environment variables; copy `.env.example` to `.env` when a value must differ from the defaults. Health check: `GET http://localhost:3000/api/v1/health` returns `{ "status": "ok" }`.

## Running the project

The whole stack (PostgreSQL, API, web) runs with Docker Compose. Only Docker is required (Docker Desktop, or Docker Engine with the Compose plugin).

```bash
cp .env.example .env          # then replace the change-me values (JWT_SECRET and ADMIN_BOOTSTRAP_PASSWORD; the API refuses to start otherwise)
docker compose up --build
```

Open `http://localhost:8080`. The API is reached through the same origin; `GET http://localhost:8080/api/v1/health` returns `{ "status": "ok" }`.

| Service | Image | Role |
|---|---|---|
| `db` | `postgres:16-alpine` | Database with a named volume (`db-data`); not published to the host |
| `migrate` | built from `api/Dockerfile` (target `migrate`) | One-shot job: migrations and seed, then exits |
| `api` | built from `api/Dockerfile` | Starts when `migrate` has ended without an error; first-admin bootstrap, then the server |
| `web` | built from `web/Dockerfile` | nginx serving the web client on port 8080 and proxying `/api/` to `api`; starts when `api` is healthy |

- Configuration and secrets come only from `.env` (never committed). `POSTGRES_USER`, `POSTGRES_PASSWORD` and `POSTGRES_DB` must match the values inside `DATABASE_URL`.
- Stop with `docker compose down`. Add `-v` to delete the database volume as well and start from an empty database next time.
- Integration tests use a separate, disposable database: `docker compose --profile test up -d db-test` starts PostgreSQL on `localhost:5433` with in-memory (tmpfs) storage; connect with `TEST_DATABASE_URL` from `.env.example`.

- **HTTPS:** the stack speaks plain HTTP and is meant for `http://localhost:8080`. An installation that other machines can reach must be behind a TLS proxy; see the [deployment guide](docs/final/Deployment-Guide.md), section 12.

### First administrator

Registration only creates learners, and the code contains no default administrator password. The first admin account is created by the API at start-up from two values in `.env`:

| Variable | Rule |
|---|---|
| `ADMIN_BOOTSTRAP_USERNAME` | 3 to 32 characters: letters, digits, `_`, `.` or `-` |
| `ADMIN_BOOTSTRAP_PASSWORD` | 12 to 128 characters, chosen by you; a value that still starts with `change-me` (the placeholder of `.env.example`) is refused |

1. Before the first `docker compose up`, set both values in `.env`.
2. Start the stack. The API log shows `First admin account created` with the username (never the password). The password is stored only as an Argon2id hash.
3. Log in with the two values.

What happens at each start:

| Situation | Result |
|---|---|
| No admin account yet, both values set | One admin account is created. |
| An admin account already exists (every restart) | Nothing is created or changed; the two values are not used any more and may be removed from `.env`. Changing them later does not change the account. |
| One or both values missing or empty | No admin account is created; the log says `First-admin bootstrap skipped` and names the missing variable. The rest of the application still starts. |
| No admin account yet and the password is the example value, the password or username breaks the rules above, or the username already belongs to a learner | The API refuses to start. The log line `API failed to start` names the variable to fix; `docker compose logs api` shows it. |

The account needs an email address in the database, but the application never sends mail: the admin gets the placeholder `<username>@phishguard.test` (lower-cased).

## End-to-end tests

The Playwright tests in `e2e/` drive the running Compose stack in Chromium: registration and login, one training session with its history entry, scenario create, edit and delete by the administrator, and the refusal of a learner on the admin screen and API.

```bash
npx playwright install chromium   # once
docker compose up --build -d
npm run e2e
```

The administrator test reads `ADMIN_BOOTSTRAP_USERNAME` and `ADMIN_BOOTSTRAP_PASSWORD` from `.env`. They must be the values the account was created with; `docker compose down -v` resets the database. Set `E2E_BASE_URL` to test another address. Each run leaves its test accounts in the database.

The specs cover the main journeys on a laptop and a phone viewport, keyboard-only use, accessibility (axe), the security headers and the login rate limit. Optional runs against the same stack:

| Command | What it does |
|---|---|
| `npm run e2e` with `E2E_ALL_BROWSERS=1` | Repeats the learner journey in Firefox (`npx playwright install firefox`) and in Microsoft Edge |
| `npm run perf` | Response times with 20 simulated learners for two minutes (NFR-03) |
| `npm run restart-check` | Stored data survives a restart and a stop and start of the stack (NFR-16); stops and starts the containers, keeps the volume |

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md) and [CONTRIBUTIONS.md](CONTRIBUTIONS.md) (individual contributions). Security issues: see [SECURITY.md](SECURITY.md).

## License

Apache License 2.0. See [LICENSE](LICENSE) and [NOTICE](NOTICE).
