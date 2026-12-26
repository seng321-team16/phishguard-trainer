# Architecture – As Built

| Field | Value |
|---|---|
| Project | PhishGuard Trainer – a phishing-awareness simulator |
| Version | 1.0 |
| Date | 2026-12-26 |
| Owner | Ali Kaan Demiralp (`dalikaan`) – Lead Architect, DevOps |
| Team | SENG 321 – Team 16 |
| Related tasks | T-78 (this document and ADR-0004 … ADR-0007), T-55 (C4 design), T-61 (UML models), T-62 (ADR-0001 … ADR-0003), T-65 (domain schema), T-76 (security review), T-77 (deployment guide) |
| Related stories | Process (the architecture serves every story) |
| Notation | C4 model, drawn as Mermaid flowcharts with C4 labels and colours, as in the Sprint 2 document; Mermaid `erDiagram` for the database |

---

## 1 Summary

| Question | Answer |
|---|---|
| What is this document? | The architecture of PhishGuard Trainer **as it is in the code**, read from the branch `develop` on 26 December 2026. It replaces nothing: the Sprint 2 documents stay unchanged as the design; this document says what was built and where it differs. |
| Did the overall shape change? | **No.** The four runtime containers, the single published port, the stateless API, the layering and the six tables are as designed. |
| Did the database change? | **No.** The schema in `api/prisma/schema.prisma` and its two migrations have the same six tables, columns, keys and check constraints as the planned ER diagram (section 6). |
| What did change? | 19 differences, listed with their reasons in section 8. Most are names and module boundaries; one adds a one-shot container for the migrations and the seed (DIFF-17). Seven change behaviour or a design rule: the rate limit covers failed logins only (DIFF-01), the API writes no request log (DIFF-02), there are several database clients instead of one (DIFF-04), the API refuses to start with example secrets (DIFF-09), the admin feature of the web application imports from the training feature (DIFF-14), the CI jobs run on a newer Node.js version than the product (DIFF-16), and two modules besides `config.ts` read the environment themselves (DIFF-19). |
| Are there new decisions? | **Four new ADRs** (ADR-0004 … ADR-0007) record decisions that were made during the build and were not written down before (section 9). ADR-0001 … ADR-0003 still hold. |
| Where is the short version for the defence? | Section 10: one page with the key decisions, the trade-offs, how the non-functional requirements are met, and the known limits. |

---

## 2 Method and reading guide

- **Source of every statement:** the files under `api/src/`, `api/prisma/`, `web/src/`, `docker-compose.yml`, `deploy/nginx.conf`, the two Dockerfiles, `api/scripts/migrate.sh` and `.github/workflows/ci.yml`. A box in a diagram of sections 4 and 5 carries the name of the file or the exported function it stands for. Section 11 lists the checks that were run to confirm that these names exist.
- **Numbers** (tests, coverage, scan results, start-up time) are quoted from the Final reports in `docs/final/` and are marked with their source. They were not measured again for this document.
- **Not repeated here:** the system context (level 1) and the deployment view. The context of [`06-Architecture-C4.md`](../sprint-2/06-Architecture-C4.md), section 3, is still correct, with one remark: the optional *local email stub* does not exist, because the Could-have story US-24 is not built at the date of this document. The deployment as built is described in the [Deployment and Run Guide](Deployment-Guide.md); section 7 below only gives the start-up sequence, because the differences depend on it.
- **Colours and labels** are those of the Sprint 2 document: blue for containers, light blue for components, grey for everything outside the element in focus. Dashed arrows are relationships that are not requests.

---

## 3 Level 2 – Containers (as built)

```mermaid
flowchart TB
    user["<b>Visitor / Learner / Admin</b><br/>[Person]<br/>Uses a current desktop or mobile browser."]:::person

    subgraph pg["PhishGuard Trainer [Software system]"]
        spa["<b>Web application (SPA)</b><br/>[Container: TypeScript, React 18, Vite 7]<br/>Runs in the browser. Screens SCR-01 … SCR-11.<br/>Keeps the access token in memory only."]:::container
        nginx["<b>Web server</b><br/>[Container: nginx 1.30, user nginx]<br/>Serves the built SPA, sets the one set of<br/>security headers, proxies /api/ to the API.<br/>The only published port (8080)."]:::container
        api["<b>API</b><br/>[Container: TypeScript, Node.js 20, Express 4]<br/>Stateless REST API under /api/v1, 14 operations.<br/>On start: secret checks,<br/>first-admin bootstrap, then the server."]:::container
        migrate["<b>Migration job</b><br/>[Container: Prisma CLI 6, tsx, Node.js 20]<br/>Runs once per start and exits:<br/>migrations, then seed.<br/>The API starts only after exit code 0."]:::container
        db[("<b>Database</b><br/>[Container: PostgreSQL 16]<br/>users, scenarios, training_sessions,<br/>session_items, answers, audit_events.<br/>Reachable only from the API.")]:::container
    end

    subgraph dev["Development and delivery - not part of the running product"]
        contract["<b>API contract</b><br/>[OpenAPI 3.1, version 0.2.0]<br/>api/openapi.yaml is the source of truth;<br/>packages/contract holds the generated types."]:::tool
        prism["<b>API mock</b><br/>[Prism, port 4010]<br/>Serves example responses<br/>from the contract."]:::tool
        dbtest[("<b>Test database</b><br/>[PostgreSQL 16, profile test]<br/>db-test on 127.0.0.1:5433, tmpfs storage.<br/>Developer machine; CI uses its own<br/>PostgreSQL service container.")]:::tool
        ci["<b>CI pipeline</b><br/>[GitHub Actions, 6 jobs]<br/>lint, test, build, docker,<br/>audit, e2e."]:::tool
        sonar["<b>Static analysis</b><br/>[SonarQube Community in Docker]<br/>Run by hand, not in CI."]:::tool
    end

    user -->|"Opens http://localhost:8080<br/>[HTTP; HTTPS behind a TLS proxy]"| nginx
    nginx -->|"Delivers the static files<br/>[HTML, JS, CSS]"| spa
    spa -->|"Calls /api/v1/*<br/>[JSON over HTTP, Bearer token]"| nginx
    nginx -->|"Forwards /api/ requests<br/>[HTTP, api:3000, X-Forwarded-For]"| api
    api -->|"Reads and writes<br/>[Prisma 6, SQL over TCP 5432]"| db
    migrate -->|"Applies migrations and seed<br/>[Prisma 6, SQL over TCP 5432]"| db
    api -.->|"Loads at start-up<br/>for validation"| contract
    prism -.->|"Serves as mock"| contract
    ci -.->|"Lints with Spectral"| contract
    spa -.->|"Calls instead of the API<br/>(development only)"| prism

    classDef person fill:#08427b,stroke:#052e56,color:#ffffff
    classDef container fill:#1168bd,stroke:#0b4884,color:#ffffff
    classDef tool fill:#666666,stroke:#4d4d4d,color:#ffffff
```

### 3.1 Runtime containers

| Container | Technology as built | Responsibility as built | Docker service |
|---|---|---|---|
| Web server | `nginx:1.30-alpine`, runs as `nginx`, configuration `deploy/nginx.conf` | Serves the Vite build with a single-page-app fallback. Sets **the one set** of security headers for every answer, including proxied API answers: `Content-Security-Policy`, `X-Content-Type-Options`, `Referrer-Policy`, `X-Frame-Options`, `Strict-Transport-Security`. Forwards `/api/` to `api:3000` and passes the client address in `X-Forwarded-For`. Limits a request body to 100 kB. | `web` |
| Web application (SPA) | TypeScript, React 18, React Router 7, TanStack Query 5, CSS Modules, built with Vite 7 | The user interface. Holds the access token in a React ref, calls the API through one typed client with the relative base path `/api/v1`. | delivered by `web`, runs in the browser |
| API | TypeScript, Node.js 20 (`node:20-alpine`, user `node`), Express 4, `express-openapi-validator` 5, Prisma 6, `argon2`, `jsonwebtoken`, `express-rate-limit` 8, `helmet` 8, `pino` 10, `zod` 4 | All business rules and all security decisions. Stateless except for the login counters, which live in the memory of the process. | `api` |
| Database | `postgres:16-alpine`, named volume `db-data` | Durable storage with foreign keys, unique constraints, check constraints and transactions. No published port. | `db` |
| Migration job | Target `migrate` of `api/Dockerfile` (`node:20-alpine`, user `node`), Prisma CLI 6, `tsx`, script `api/scripts/migrate.sh` | Runs once per start of the stack, before the API: applies the pending migrations, loads the seed, exits. Serves no request and is not running while the product is used. | `migrate` |

### 3.2 What is different at this level

One thing in the structure: the migrations and the seed run in a one-shot container of their own and no longer inside the start of the API container (DIFF-17). Three details were added during the build: the API checks its secrets before it starts (DIFF-09, ADR-0006), nginx is the only place that sets the browser-facing security headers (DIFF-10), and the jobs of the CI pipeline run on a newer Node.js version than the product (DIFF-16, ADR-0007).

---

## 4 Level 3 – Components of the API (as built)

Every box names a real file under `api/src/` (the folder prefix `api/src/` is left out in the diagram).

```mermaid
flowchart TB
    nginx["<b>Web server</b><br/>[Container: nginx]<br/>Forwards /api/ requests"]:::ext

    subgraph api["API [Container: Express 4, Node.js 20]"]
        server["<b>server.ts</b><br/>Entry point: loadServerConfig,<br/>bootstrapAdmin, createApp, listen"]:::component
        boot["<b>bootstrap/admin.ts</b><br/>bootstrapAdmin: creates the first<br/>admin when none exists"]:::component

        subgraph global["app.ts - createApp: global middleware, every request, in this order"]
            direction LR
            edge["<b>helmet, cors,<br/>express.json</b><br/>Headers, one allowed<br/>origin, 100 kB body limit,<br/>trust proxy = 1"]:::component
            validator["<b>middleware/validation.ts</b><br/>createContractValidator<br/>[express-openapi-validator]<br/>Request not in the<br/>contract: 400 or 404"]:::component
            edge --> validator
        end

        subgraph routes["routes/ - v1Router (index.ts), mounted under /api/v1"]
            direction LR
            rhealth["<b>health.routes.ts</b><br/>getHealth"]:::component
            rauth["<b>auth.ts</b><br/>registerUser, login"]:::component
            rme["<b>me.ts</b><br/>getCurrentUser,<br/>listMyResults"]:::component
            rsess["<b>sessions.ts</b><br/>startSession, submitAnswer,<br/>completeSession"]:::component
            radmin["<b>admin.ts,<br/>admin/scenarios.ts,<br/>admin/stats.ts</b><br/>six admin operations"]:::component
        end

        subgraph guards["Route middleware - only on the routes that need it"]
            direction LR
            ratelimit["<b>middleware/loginRateLimit.ts</b><br/>createLoginRateLimit<br/>login only: 429 with<br/>Retry-After"]:::component
            authn["<b>middleware/requireAuth.ts</b><br/>Verifies the bearer token,<br/>sets req.user: 401"]:::component
            authz["<b>middleware/requireRole.ts</b><br/>requireRole('admin') on<br/>/admin: 403"]:::component
        end

        ctrl["<b>controllers/</b><br/>authController.ts, sessionController.ts,<br/>health.controller.ts<br/>(admin and results handlers are in the route files)"]:::component

        subgraph svc["services/ - business rules"]
            direction LR
            authsvc["<b>authService.ts</b><br/>register, login, getProfile<br/>Argon2id<br/><b>tokenService.ts</b><br/>issue, verify (HS256, 60 min)"]:::component
            trainsvc["<b>trainingService.ts</b><br/>startSession, submitAnswer,<br/>completeSession<br/><b>ownership.ts</b> requireOwned<br/><b>scenarioSelector.ts</b>"]:::component
            scoresvc["<b>answerEvaluator.ts</b><br/>evaluateAnswer<br/><b>scoringService.ts</b><br/>scoreSession<br/>pure functions"]:::component
            ressvc["<b>resultsService.ts</b><br/>listMyResults,<br/>calculateTrend"]:::component
            scensvc["<b>scenarioService.ts</b><br/>admin CRUD, soft delete<br/><b>auditService.ts</b><br/>one event per change"]:::component
            statsvc["<b>statsService.ts</b><br/>getStats, five hardest<br/>scenarios"]:::component
        end

        mappers["<b>mappers/</b><br/>scenarioMapper.ts toScenarioPublic,<br/>sessionMapper.ts toSessionDto<br/>Build the learner view without the answer key"]:::component

        repos["<b>repositories/</b> [Prisma client]<br/>userRepository.ts, scenarioRepository.ts, sessionRepository.ts,<br/>auditEventRepository.ts, statsRepository.ts"]:::component

        errors["<b>errors/</b><br/>http-error.ts (HttpError classes), problem.ts,<br/>error-handler.ts: notFoundHandler, createErrorHandler<br/>plus contractErrorHandler of validation.ts<br/>Every error leaves as application/problem+json"]:::component
        config["<b>config.ts, logger.ts</b><br/>[zod, pino]<br/>Validated environment;<br/>logger with redaction"]:::component
    end

    db[("<b>Database</b><br/>[Container: PostgreSQL 16]")]:::ext

    nginx -->|"HTTP request [JSON]"| edge
    validator --> routes
    rauth -->|"login"| ratelimit
    rme --> authn
    rsess --> authn
    radmin --> authn
    radmin --> authz
    routes -->|"calls"| ctrl
    ctrl -->|"calls"| svc
    authn -.->|"verify"| authsvc
    trainsvc -->|"uses"| scoresvc
    trainsvc -->|"uses"| mappers
    scensvc -->|"uses"| mappers
    svc --> repos
    server -.->|"before listen"| boot
    boot --> repos
    repos -->|"SQL [TCP 5432]"| db
    global -.->|"rejections"| errors
    guards -.->|"rejections"| errors
    svc -.->|"thrown HttpError"| errors

    classDef component fill:#85bbf0,stroke:#5d82a8,color:#000000
    classDef ext fill:#666666,stroke:#4d4d4d,color:#ffffff
```

### 4.1 Request pipeline as built

The order is the order of the `app.use` calls in `createApp` (`api/src/app.ts`) and of the handlers on each route.

| # | Step | Code | Rejects with | Scope |
|---|---|---|---|---|
| 1 | Hide `X-Powered-By`; trust exactly one proxy hop | `app.disable`, `app.set('trust proxy', 1)` | – | every request |
| 2 | Security headers | `helmet()` | – | every request |
| 3 | CORS with a list of one origin (`CORS_ORIGIN`) | `cors` | no allow header for any other origin | every request |
| 4 | Body parser, limit 100 kB | `express.json` | 400 (not JSON), 413 | every request |
| 5 | Contract validation of the request; of the response too, except when `NODE_ENV=production` | `createContractValidator` | 400 with `errors[]`; **404** for a path or a method that is not in the contract; 415 | every request |
| 6 | Login rate limit | `createLoginRateLimit` in `routes/auth.ts` | 429 with `Retry-After` | `login` only |
| 7 | Authentication | `requireAuth` on the route, or once on the router for `/admin` (`routes/admin.ts`) | 401 with `WWW-Authenticate: Bearer` | every operation except `getHealth`, `registerUser`, `login` |
| 8 | Authorisation by role | `requireRole('admin')` in `routes/admin.ts`, repeated in `routes/admin/scenarios.ts` and `routes/admin/stats.ts` | 403; 401 when no user was set (fails closed) | every path under `/admin` |
| 9 | Handler → service → repository | controllers or inline handlers, wrapped in `asyncHandler` | 403 (not the owner), 404, 409, 422 | – |
| 10 | Unknown path under the prefix | `notFoundHandler` | 404 | – |
| 11 | Contract errors become `HttpError` | `contractErrorHandler` | – | – |
| 12 | The one place that writes an error response | `createErrorHandler` | 500 for anything unexpected, logged with method and path | – |

Steps 1 to 5 are the same for every request. Steps 6 to 8 are attached to routes, not to the application: this is the main difference from the planned pipeline (DIFF-01, DIFF-06).

### 4.2 Component responsibilities

| Component | File(s) under `api/src/` | Responsibility as built | Built in |
|---|---|---|---|
| Entry point | `server.ts` | Loads the server configuration, runs the first-admin bootstrap, builds the app and listens. Any failure before `listen` ends the process with exit code 1 and one log line. | T-63, T-40, T-76 |
| App factory | `app.ts` (`createApp`, `API_PREFIX`) | Builds the Express app without a port, so tests drive it in-process. Options replace the logger, the CORS origin, the response validation and the router. | T-63, T-12, T-13 |
| Configuration | `config.ts` (`loadConfig`, `loadServerConfig`) | Validates the environment with a `zod` schema. Names an invalid variable, never its value. The server variant demands a usable `JWT_SECRET` (ADR-0006). | T-63, T-76 |
| Logger | `logger.ts` (`createLogger`, `REDACTED_PATHS`) | One `pino` logger, JSON lines, silent in tests. Removes password, token, hash and authorisation fields before a line is written. | T-13, T-76 |
| Errors | `errors/http-error.ts`, `errors/problem.ts`, `errors/error-handler.ts`, `errors/index.ts` | `HttpError` and its subclasses for 400, 401, 403, 404, 409, 422 and 429; `problemFromHttpError`, `sendProblem`; `createErrorHandler`, `notFoundHandler`. | T-13 |
| Contract validator | `middleware/validation.ts` | `createContractValidator` loads `api/openapi.yaml`; `contractErrorHandler` turns validator errors into `HttpError` with `errors[]` (`field`, `message`). | T-12 |
| Login rate limit | `middleware/loginRateLimit.ts` | `createLoginRateLimit`, `FixedWindowStore`, `loginKey`: failed logins per address and username in a fixed 60-second window (ADR-0004). | T-10 |
| Authentication | `middleware/requireAuth.ts` | `createRequireAuth`: reads `Authorization: Bearer`, verifies the token with the token service, sets `req.user` (id and role). | T-05, T-08 |
| Authorisation | `middleware/requireRole.ts` | `requireRole(...roles)`: compares `req.user.role` with the allowed roles. | T-08 |
| Routes | `routes/index.ts` (`v1Router`), `routes/health.routes.ts`, `routes/auth.ts`, `routes/me.ts`, `routes/sessions.ts`, `routes/admin.ts`, `routes/admin/scenarios.ts`, `routes/admin/stats.ts` | Connect path and method to middleware and a handler. **They are also the composition root:** each route module builds its service on the real database at the first request (lazy), from the factory functions of the services and repositories. | per feature task |
| Controllers | `controllers/authController.ts`, `controllers/sessionController.ts`, `controllers/health.controller.ts` | Read the validated input, call one service function, choose the status code. | T-02, T-05, T-20, T-24, T-27 |
| Auth service | `services/authService.ts` | `register` (unique username and email, role `learner`), `login` (same answer for an unknown user and a wrong password), `getProfile`; `hashPassword`, `verifyPassword` with Argon2id. | T-02, T-05 |
| Token service | `services/tokenService.ts` | `issue` and `verify` of the HS256 access token, lifetime 3600 s (`ACCESS_TOKEN_TTL_SECONDS`); only `HS256` is accepted. | T-05 |
| First-admin bootstrap | `bootstrap/admin.ts` | `bootstrapAdmin`: creates one admin from `ADMIN_BOOTSTRAP_USERNAME` and `ADMIN_BOOTSTRAP_PASSWORD` when no admin exists; refuses example values. | T-40 |
| Training service | `services/trainingService.ts` | `startSession`, `submitAnswer`, `completeSession`. Order of the checks: 404 session, 403 owner, 409 completed, 404 scenario not in the session, 409 duplicate. | T-20, T-24, T-27 |
| Ownership guard | `services/ownership.ts` | `requireOwned`, `assertOwnedBy`: the IDOR check, used before anything else of a session is read. | T-08 |
| Scenario selector | `services/scenarioSelector.ts` | `createScenarioSelector`, `pickDistinct`: random selection without repeats from the pool; the random source is a parameter (`systemRandom`, `createSeededRandom`). | T-19 |
| Answer evaluator | `services/answerEvaluator.ts` | `evaluateAnswer`, `missedIndicators`, `correctVerdictOf`: pure functions; one point per correct verdict. | T-24 |
| Scoring service | `services/scoringService.ts` | `scoreSession`, `calculateScore`, `countUnanswered`: pure functions; score 0 to 100. | T-27 |
| Results service | `services/resultsService.ts` | `listMyResults` with paging and the trend per session (`calculateTrend`). | T-30 |
| Scenario service | `services/scenarioService.ts` | Admin list, create, read, replace, soft delete. Each write and its audit event run in one interactive transaction. `toAdminScenario` builds the response from an explicit list of fields. | T-32, T-33 |
| Audit service | `services/auditService.ts` | `createAuditService().record`, `changedFields`, `fieldsSet`: one event with actor, action, scenario and the names of the changed fields. | T-33 |
| Stats service | `services/statsService.ts` | `getStats`: totals, `averageScore`, `rankHardestScenarios` (at most five). Aggregates only. | T-38 |
| Mappers | `mappers/scenarioMapper.ts`, `mappers/sessionMapper.ts` | `toScenarioPublic`, `toSessionDto`: the learner view of a scenario, built field by field, without `isPhishing`, `indicators`, `explanation`. | T-20 |
| Repositories | `repositories/userRepository.ts`, `scenarioRepository.ts`, `sessionRepository.ts`, `auditEventRepository.ts`, `statsRepository.ts` | All queries. Each is a factory that takes a Prisma client or a transaction client. `statsRepository` holds the one raw SQL statement of the product: a constant text without parameters. | T-01, T-19, T-20, T-33, T-38 |
| Domain constants | `domain/indicators.ts` | The nine indicators with names and descriptions; a unit test compares the list with the contract. | T-18 |
| Async wrapper | `utils/async-handler.ts` | `asyncHandler`: a rejected promise of a handler reaches the error handler. | T-13 |
| Seed | `api/prisma/seed.ts`, `api/prisma/seed/scenarios.json` | Loads the 30 seed scenarios with stable ids, owned by the internal account `seed-library` (ADR-0005). | T-15, T-16 |

### 4.3 Operation → component map as built

| operationId | Route file | Guards | Handler | Service | Repositories |
|---|---|---|---|---|---|
| `getHealth` | `health.routes.ts` | – | `health.controller.ts` | – | – |
| `registerUser` | `auth.ts` | – | `authController.ts` | `authService` | user |
| `login` | `auth.ts` | login rate limit | `authController.ts` | `authService`, `tokenService` | user |
| `getCurrentUser` | `me.ts` | `requireAuth` | `authController.ts` | `authService` | user |
| `listMyResults` | `me.ts` | `requireAuth` | inline | `resultsService` | session (filtered by the caller's id) |
| `startSession` | `sessions.ts` | `requireAuth` | `sessionController.ts` | `trainingService`, `scenarioSelector` | scenario, session |
| `submitAnswer` | `sessions.ts` | `requireAuth`; owner check in the service | `sessionController.ts` | `trainingService`, `answerEvaluator` | session |
| `completeSession` | `sessions.ts` | `requireAuth`; owner check in the service | `sessionController.ts` | `trainingService`, `scoringService` | session |
| `adminListScenarios` | `admin/scenarios.ts` | `requireAuth`, `requireRole('admin')` | inline | `scenarioService` | scenario, audit event |
| `adminCreateScenario` | `admin/scenarios.ts` | as above | inline | `scenarioService`, `auditService` | scenario, audit event (one transaction) |
| `adminGetScenario` | `admin/scenarios.ts` | as above | inline | `scenarioService` | scenario, audit event |
| `adminUpdateScenario` | `admin/scenarios.ts` | as above | inline | `scenarioService`, `auditService` | scenario, audit event (one transaction) |
| `adminDeleteScenario` | `admin/scenarios.ts` | as above | inline | `scenarioService`, `auditService` | scenario, audit event (one transaction) |
| `adminGetStats` | `admin/stats.ts` | as above | inline | `statsService` | stats |

All 14 operations of `api/openapi.yaml` are in the table.

---

## 5 Level 3 – Components of the web application (as built)

Every box names a real file or folder under `web/src/`.

```mermaid
flowchart TB
    user["<b>Visitor / Learner / Admin</b><br/>[Person]"]:::person

    subgraph spa["Web application [Container: React 18, Vite - runs in the browser]"]
        main["<b>main.tsx</b><br/>QueryClientProvider, BrowserRouter,<br/>global styles"]:::component
        shell["<b>App.tsx, routes.ts</b><br/>AppProviders (AuthProvider, ToastProvider),<br/>route table ROUTES: one route per screen"]:::component
        guards["<b>auth/guards.tsx</b><br/>RequireAuth, RequireRole, PublicOnly<br/>For display only; the server decides."]:::component
        layout["<b>layout/</b><br/>AppLayout, AuthLayout, Header<br/>(navigation by role)"]:::component

        subgraph feat["features/ - one folder per screen group"]
            direction LR
            fauth["<b>features/auth</b><br/>LoginPage, RegisterPage,<br/>useLogin<br/>SCR-01, SCR-02"]:::component
            ftrain["<b>features/training</b><br/>HomePage, TrainingPage,<br/>ScenarioMessage, VerdictControls,<br/>FeedbackPanel, SummaryPage<br/>SCR-03 … SCR-06"]:::component
            fhist["<b>features/history</b><br/>HistoryPage, TrendBadge<br/>SCR-07"]:::component
            fadmin["<b>features/admin</b><br/>ScenarioListPage, ScenarioFormPage,<br/>DeleteScenarioDialog, StatsPage<br/>SCR-08 … SCR-10"]:::component
        end

        ui["<b>components/, styles/</b><br/>Button, Input, Card, Modal, Notice, Toast, Spinner,<br/>StateBlock (SCR-11 states), tokens.css, global.css"]:::component
        query["<b>Server-state cache</b><br/>[TanStack Query]<br/>Loading and error states;<br/>cleared when the session ends"]:::component
        client["<b>api/client.ts, api/problem.ts</b><br/>createApiClient: request(operationId, options)<br/>typed from packages/contract;<br/>ApiError from problem+json"]:::component
        auth["<b>auth/AuthContext.tsx</b><br/>AuthProvider, useAuth, useApi<br/>Token in a ref, profile in state.<br/>login(), logout()"]:::component
    end

    api["<b>API</b><br/>[Container: Express, reached through nginx /api/]"]:::ext

    user -->|"Uses [browser]"| main
    main --> shell
    shell -->|"wraps routes"| guards
    shell --> layout
    guards -->|"routes to"| feat
    guards -.->|"reads the user"| auth
    feat -->|"built from"| ui
    feat -->|"queries and mutations"| query
    fadmin -.->|"imports the message preview<br/>and the indicator list"| ftrain
    query -->|"calls"| client
    auth -->|"creates, gives the token,<br/>handles 401 and 403"| client
    client -->|"JSON over HTTP<br/>[Bearer token]"| api

    classDef person fill:#08427b,stroke:#052e56,color:#ffffff
    classDef component fill:#85bbf0,stroke:#5d82a8,color:#000000
    classDef ext fill:#666666,stroke:#4d4d4d,color:#ffffff
```

### 5.1 Component responsibilities

| Component | File(s) under `web/src/` | Responsibility as built | Built in |
|---|---|---|---|
| Bootstrap | `main.tsx` | Creates the query client and the browser router and renders `AppProviders` and `App`. Tests supply their own router and query client. | T-69 |
| App shell and route table | `App.tsx`, `routes.ts` | `AppProviders` (session and toast), the `Routes` tree and the constant `ROUTES` with one path per screen. Screens link through `ROUTES`, never with a hand-written path. Unknown paths show `NotFoundState`. | T-69 |
| Route guards | `auth/guards.tsx` | `RequireAuth` sends a visitor to the login screen; `RequireRole` shows `ForbiddenState` in place of an admin screen, so the screen is never rendered and calls nothing; `PublicOnly` sends a logged-in user away from login and registration. | T-69 |
| Auth context | `auth/AuthContext.tsx` | Holds the token in a React ref and the profile in state; never writes to browser storage. `login` calls `login` and then `getCurrentUser`. A 401 of a protected operation clears the session and the query cache; a 403 opens the forbidden screen. | T-69, T-06 |
| API client | `api/client.ts`, `api/problem.ts` | One generic function `request(operationId, options)`, typed with the generated `operations` type. Adds `Authorization: Bearer` except for public operations, sends and reads JSON, turns every failure into an `ApiError` with `status`, `detail`, field errors and the `Retry-After` value. | T-69 |
| Layout | `layout/AppLayout.tsx`, `layout/AuthLayout.tsx`, `layout/Header.tsx` | Page frame, header and navigation; `navEntriesFor(role)` decides the entries. | T-69, T-23 |
| Feature: auth | `features/auth/` | Login and registration forms with a message per field; wait message with seconds after a 429. | T-03, T-06 |
| Feature: training | `features/training/` | Home, inbox view, verdict controls with the indicator checklist, feedback panel, summary. Scenario text and links are text nodes; a link shows label and target and is never an anchor. The running session is kept in the query cache (`trainingSession.ts`). | T-22, T-23, T-25, T-29 |
| Feature: history | `features/history/` | Paged list of completed sessions with the trend. | T-31 |
| Feature: admin | `features/admin/` | Scenario table, create and edit form with preview, delete dialog, statistics. | T-35, T-36, T-37, T-39 |
| Shared UI and tokens | `components/`, `styles/tokens.css`, `styles/global.css` | Base components and the design tokens; the SCR-11 states in `StateBlock.tsx`. | T-69 |

### 5.2 Rules of the web application – status

| Rule of the Sprint 2 design (section 6.2) | Status as built |
|---|---|
| A feature never calls `fetch` itself. | **Holds.** `fetch` is called in `api/client.ts` and in the unused helper `api/health.ts` only. |
| A feature does not import from another feature. | **Broken in one place** (DIFF-14): `features/admin` imports `ScenarioMessage`, the indicator list and the `ScenarioPublic` type from `features/training`. |
| No `dangerouslySetInnerHTML`. | **Holds.** Not used anywhere in `web/src/`; the word appears in one comment only. |
| The role only decides what is shown. | **Holds.** The guards read the profile; every admin operation is refused by the API for a learner. |

---

## 6 Entity-relationship diagram (as built)

Read from `api/prisma/schema.prisma` and the two migrations in `api/prisma/migrations/`. Table and column names are the `@map` names in the database.

```mermaid
erDiagram
    users ||--o{ training_sessions : "runs"
    users ||--o{ scenarios : "creates"
    users ||--o{ audit_events : "performs"
    scenarios ||--o{ audit_events : "is subject of"
    scenarios ||--o{ session_items : "is used in"
    training_sessions ||--|{ session_items : "contains"
    session_items ||--o| answers : "is answered by"

    users {
        uuid id PK
        varchar(32) username UK
        varchar(254) email UK "stored lower-cased"
        text password_hash "Argon2id hash"
        Role role "learner or admin"
        timestamptz created_at
        timestamptz updated_at
    }

    scenarios {
        uuid id PK
        varchar(200) subject
        varchar(100) sender_name
        varchar(254) sender_address
        varchar(254) reply_to "nullable"
        varchar(5000) body
        jsonb displayed_links "0 to 5 label and target pairs"
        boolean is_phishing "answer key"
        IndicatorCode[] indicators "answer key"
        Difficulty difficulty
        varchar(2000) explanation "answer key"
        uuid created_by FK
        timestamptz created_at
        timestamptz updated_at
        timestamptz deleted_at "nullable, soft delete"
    }

    training_sessions {
        uuid id PK
        uuid user_id FK "owner"
        SessionStatus status
        int scenario_count "1 to 20"
        int correct_count "nullable until completed"
        int score "nullable until completed, 0 to 100"
        timestamptz started_at
        timestamptz completed_at "nullable until completed"
    }

    session_items {
        uuid id PK
        uuid session_id FK
        uuid scenario_id FK
        int position "1 to scenario_count"
    }

    answers {
        uuid id PK
        uuid session_item_id FK, UK "one answer per item"
        Verdict verdict
        IndicatorCode[] flagged_indicators
        boolean is_correct
        int points_awarded
        timestamptz answered_at
    }

    audit_events {
        uuid id PK
        uuid actor_id FK "acting admin"
        uuid scenario_id FK
        AuditAction action
        text[] changed_fields "names only"
        timestamptz created_at
    }
```

### 6.1 Comparison with the planned schema

| Point | Planned (UML models, section 4) | As built | Same? |
|---|---|---|---|
| Tables | 6 | 6: `users`, `scenarios`, `training_sessions`, `session_items`, `answers`, `audit_events` | Yes |
| Enumerated types | `Role`, `Difficulty`, `Verdict`, `IndicatorCode` (9 values), `SessionStatus`, `AuditAction` | The same six, with the same values | Yes |
| Foreign keys | 7, all `ON DELETE RESTRICT` | 7, all `onDelete: Restrict` | Yes |
| Unique constraints | `users.username`, `users.email`, `session_items (session_id, scenario_id)`, `session_items (session_id, position)`, `answers.session_item_id` | The same five | Yes |
| Check constraints (written by hand in the migrations) | lower-case email; `scenario_count` 1 to 20; `score` 0 to 100; result fields set exactly when `status = 'completed'`; `points_awarded` ≥ 0 | `users_email_lowercase_check`, `training_sessions_scenario_count_check`, `training_sessions_score_check`, `training_sessions_result_check`, `answers_points_awarded_check` | Yes |
| Other indexes | `training_sessions (user_id, completed_at)`, `session_items (scenario_id)`, `audit_events (scenario_id)`, `scenarios (difficulty)` | The same four | Yes |

The schema is the planned one. Three facts about the **data** are new and cannot be seen in the diagram:

- **One row of `users` is not a person.** The seed creates the account `seed-library` as owner of the 30 seed scenarios (ADR-0005).
- **`AdminScenario.updatedBy` has no column.** The contract gained `updatedAt` and `updatedBy` in Sprint 3 (T-33). `updatedAt` is the column `scenarios.updated_at`; `updatedBy` is read from the newest row of `audit_events` for the scenario, and is the creator when there is none (`toAdminScenario`, `findLastActorIds`).
- **Seed scenarios have predictable ids.** Their ids are name-based UUIDs made from the subject, so a second seed run finds the same rows. All other ids are random UUIDs generated by Prisma.

The state machine of a session (`created`, `in_progress`, `completed`) is built as designed: the first answer moves the session to `in_progress` in the same transaction as the insert of the answer (`saveAnswer`), and completion is one guarded update that only one of two simultaneous requests can win (`markCompleted`).

---

## 7 Start-up sequence (as built)

The differences DIFF-08 and DIFF-09 depend on this order, so it is given here. Everything else about the deployment is in the [Deployment and Run Guide](Deployment-Guide.md).

| # | Step | Where | Fails with |
|---|---|---|---|
| 1 | `db` becomes healthy (`pg_isready`) | `docker-compose.yml` | Compose waits |
| 2 | Container `migrate`: `prisma migrate deploy` | `api/scripts/migrate.sh` | `migrate` exits with an error; `api` is not started |
| 3 | Container `migrate`: `prisma db seed` (account `seed-library` and the missing seed scenarios), then exit code 0 | `api/scripts/migrate.sh`, `api/prisma/seed.ts` | `migrate` exits with an error; `api` is not started |
| 4 | Container `api`: `node dist/server.js`: `loadServerConfig` checks the environment and `JWT_SECRET` | `api/src/server.ts`, `api/src/config.ts` | exit code 1, one log line |
| 5 | `bootstrapAdmin`: first admin when none exists and both variables are set | `api/src/bootstrap/admin.ts` | exit code 1 for unusable values |
| 6 | `createApp` and `listen` on port 3000; `api` becomes healthy (`GET /api/v1/health`) | `api/src/server.ts` | – |
| 7 | `web` starts and publishes port 8080 | `docker-compose.yml` | – |

Measured first start on a fresh Ubuntu runner, image build included: 56 s (CI job `e2e`, [run](https://github.com/seng321-team16/phishguard-trainer/actions/runs/51986798427)). Start with the images already built: 20.4 s ([walkthrough](../sprint-3/MVP-Acceptance-Walkthrough.md), AC-18.1; limit of NFR-15: 180 s).

---

## 8 Differences from the Sprint 2 design, and why

*Design* means [`06-Architecture-C4.md`](../sprint-2/06-Architecture-C4.md) and [`07-UML-Models.md`](../sprint-2/07-UML-Models.md), version 1.0. *Kind*: **B** changes behaviour or breaks a design rule; **S** changes structure or names only; **A** is an addition.

| ID | Kind | Design | As built | Why | Record |
|---|---|---|---|---|---|
| DIFF-01 | B | One rate limiter in the global pipeline for `login` and `registerUser`, counting requests. | A limiter on the `login` route only. It counts failed logins (401) only; a successful login is taken back. `registerUser` and `startSession` have no limit, although the contract declares 429 for them. | The login limit is the Must requirement and the ASVS control. The registration limit (FR-16, Should) was not built before the release; the security review accepted this. | ADR-0004; security review O-01; issue #181 |
| DIFF-02 | B | `pino-http` writes one log line per request with a request id; `warn` lines for rejected logins and rate-limit hits. | **The API writes no request log and has no request id.** `pino-http` is not a dependency. The API logs start-up steps, the bootstrap result and unexpected errors (with method and path). Requests are visible in the access log of nginx only. | No task built the request log, and no test asked for it. It was found while this document was written. It does not break a numbered requirement: NFR-18 asks that secrets are not logged, which holds. | Known limit L-05 (section 10.4) |
| DIFF-03 | S | A controller file for every resource; routes only connect. | Controllers exist for auth, sessions and health. The handlers of `listMyResults` and of the six admin operations are written inline in the route files. They do the same work: read input, call one service function, choose the status. | The inline handlers are three to ten lines long; a controller file for each would only move them. The rule that matters – no business rule and no query in a handler – holds. | – |
| DIFF-04 | B | "Prisma is used only in repositories"; one database client is implied. | All **queries** are in repositories, with one exception: `hasAdmin` in `bootstrap/admin.ts`. But the route modules are the composition root: `routes/auth.ts`, `me.ts`, `sessions.ts`, `admin/scenarios.ts` and `admin/stats.ts` each create their own `PrismaClient` at the first request, so the running API holds up to **five clients with five connection pools**. | Each feature task wired its own service so that tasks did not collide and so that importing the routes in a test opens no connection. Nobody merged the clients afterwards. For one small installation the extra connections do no harm. | Known limit L-06 |
| DIFF-05 | S | Files named `auth.service.ts`, `middleware/authenticate.ts`, `middleware/openapi.ts`, `middleware/rate-limit.ts`, `middleware/require-role.ts`, `middleware/error-handler.ts`, `utils/logger.ts`, `auditRepository`. | `services/authService.ts`, `middleware/requireAuth.ts`, `middleware/validation.ts`, `middleware/loginRateLimit.ts`, `middleware/requireRole.ts`, `errors/error-handler.ts`, `logger.ts`, `auditEventRepository.ts`. Only the two oldest files keep the dotted style (`health.routes.ts`, `health.controller.ts`). | The names follow the first feature task (T-02); the design names were marked "planned". | – |
| DIFF-06 | S | Authentication and authorisation as global pipeline steps. | `requireAuth` is attached to each protected route. For `/admin` it is mounted once on a router together with `requireRole('admin')`, and the role check is repeated in the two admin route files. | A route-level guard needs no list of public paths. The repeated role check makes an admin router that is mounted alone answer 401 instead of being open. | – |
| DIFF-07 | A | Six services: Auth, Training, Scoring, Scenario, Audit, Stats. Four repositories. The first-admin bootstrap is part of the Auth service. | Eleven service modules and five repositories: the token service, the scenario selector, the answer evaluator, the ownership guard and the results service are modules of their own; `mappers/` builds the public views; `statsRepository` is new. The first-admin bootstrap is a module of its own outside the services, `bootstrap/admin.ts`. | Smaller modules with one reason to change, each with its own unit tests. The pure parts (selection, evaluation, scoring) are tested without a database. | – |
| DIFF-08 | A | Open: "how the seed gets an existing admin account … is settled in T-16 and T-40". | The seed runs before the bootstrap and owns the scenarios through the internal account `seed-library`, which cannot log in. | The admin is optional; the scenarios are not. | ADR-0005 |
| DIFF-09 | B | Configuration "fails fast" on a missing or invalid value. | The API also refuses a `JWT_SECRET` that is short or still the example value, and an example admin password. | Finding DEV-01: with the published example key a learner could sign an admin token. | ADR-0006; security review section 3 |
| DIFF-10 | S | "`helmet` … the same headers in nginx." | Both still set headers, but nginx hides the five headers of a proxied API answer and sends its own, so the browser gets each header once. `Strict-Transport-Security` was added. CORS uses a list of one origin, so a foreign origin gets no allow header at all. | Two different policies on one answer; ASVS V14.5.3 for the CORS list. | Security review section 3 |
| DIFF-11 | S | Typed domain errors `NotFoundError`, `ForbiddenError`, `ConflictError`, `UnprocessableError`. 404 or 405 for an unknown path or method. | One hierarchy under `HttpError`; the 422 class is `UnprocessableEntityError`. An unknown method answers **404**, never 405. | One base class lets the error handler treat every safe error the same way. The contract documents no 405. | – |
| DIFF-12 | A | The contract of Sprint 2: `AdminScenario` with `createdAt`, `createdBy`; results without a trend. | Contract version 0.2.0 has `updatedAt` and `updatedBy` in `AdminScenario` and a `trend` per history item. Still 14 operations. | Decisions D-05 and D-06, built in T-30, T-32 and T-33 by the owner of the contract. No table changed (section 6.1). | Contract history |
| DIFF-13 | S | Web: `routes/` folder, `RequireAuth.tsx` and `RequireRole.tsx`, features `admin-scenarios` and `admin-stats`, an API client with "one function per `operationId`". | `routes.ts`, one file `auth/guards.tsx` (with a third guard, `PublicOnly`), one feature folder `features/admin`, and one generic `request(operationId, options)`. | One generic function is typed from the generated `operations` type, so a new operation needs no new client code. Scenario table and statistics share the admin layout and helpers. | – |
| DIFF-14 | B | "A feature module does not import from another feature module." | `features/admin/ScenarioFormPage.tsx` and `scenarioForm.ts` import `ScenarioMessage`, `INDICATORS` and the `ScenarioPublic` type from `features/training`. | The admin form shows a preview of the message exactly as a learner will see it. Reusing the real component guarantees that; a copy could drift. The clean fix is to move the three items to shared code. | Known limit L-09 |
| DIFF-15 | S | – | Left-over files of the shell task: three re-exports in `web/src/pages/` (one is used by one test) and `web/src/api/health.ts` (not imported anywhere). | Placeholders of T-69 that the feature tasks replaced but did not delete. They are not part of the route table. | Known limit L-09 |
| DIFF-16 | B | Node.js 20 everywhere. | The product runs on Node.js 20; the CI jobs run on Node.js 24. | Development dependencies need Node 22 or 24. | ADR-0007 |
| DIFF-17 | S | Three services; "migrations, seed and first-admin bootstrap run inside the API start-up" (AD-1). | Four services. A one-shot service `migrate` (target `migrate` of `api/Dockerfile`) runs the migrations and the seed and exits; `api` starts only after it ended with exit code 0 (`service_completed_successfully`) and runs the bootstrap and the server. Still one command and the same order of the steps. | The Prisma CLI and `tsx` are needed for these two steps only. Without them the API image is smaller and holds less code that could be attacked. | – |
| DIFF-18 | S | "No `dangerouslySetInnerHTML` anywhere (lint rule)." | The rule holds, but no lint rule checks it: `eslint.config.js` has no such rule. A test in `web/test/xss.test.tsx` reads every source file of the web application and fails when it finds `dangerouslySetInnerHTML` or another way to render raw HTML. | The test was written with the XSS tests of T-14 and covers more than the one React property. It runs with `npm test` and in CI, so the check is as automatic as a lint rule. | – |
| DIFF-19 | B | "The rest of the code receives a typed `Config` object and never reads `process.env`." | Two modules besides `config.ts` read the environment themselves: `logger.ts` reads `NODE_ENV` to stay silent in tests, and `bootstrap/admin.ts` reads `ADMIN_BOOTSTRAP_USERNAME` and `ADMIN_BOOTSTRAP_PASSWORD` (`process.env` is the default of its `env` parameter). | The logger is created when its module is imported, before any configuration is loaded. The two admin variables are optional and not in the schema of `config.ts`; the bootstrap checks them itself, and tests pass their own `env`. | – |

**Not different, although one might expect it:** the layering order, the stateless token with a 60-minute life in memory only, the answer key withheld by an explicit mapper, soft delete of scenarios, the audit event in the same transaction as the change, the state machine with its guarded completion, the single published port and the order of the start-up steps are all built as designed.

---

## 9 ADR index

All records are in [`docs/adr/`](../adr/README.md). The first three are unchanged since Sprint 2. The last four were written with this document: they record decisions that were taken while the product was built.

| ADR | Title | Status | Date | Still true in the code? |
|---|---|---|---|---|
| [ADR-0001](../adr/0001-technology-stack.md) | Technology stack | Accepted; one point narrowed by ADR-0007 | 2026-11-15 | Yes, except "Node.js 20 everywhere" (see ADR-0007). |
| [ADR-0002](../adr/0002-api-first-contract.md) | API-first contract | Accepted | 2026-11-15 | Yes. Requests are validated from `api/openapi.yaml`; responses too outside production; both sides use the generated types. Two declared 429 responses are never sent (ADR-0004). |
| [ADR-0003](../adr/0003-stateless-jwt-auth.md) | Stateless JWT authentication | Accepted; extended by ADR-0006 | 2026-11-15 | Yes. HS256, 3600 s, in memory only, no revocation. |
| [ADR-0004](../adr/0004-login-rate-limit-failed-attempts-only.md) | Rate limit on failed logins only, counted in memory | Accepted | 2026-12-26 | New – DIFF-01. |
| [ADR-0005](../adr/0005-seed-library-owner-account.md) | Seed scenarios are owned by an internal account that cannot log in | Accepted | 2026-12-26 | New – DIFF-08. |
| [ADR-0006](../adr/0006-fail-closed-startup-configuration.md) | The API refuses to start with missing, short or example secrets | Accepted | 2026-12-26 | New – DIFF-09. |
| [ADR-0007](../adr/0007-node-versions-for-product-and-test-tooling.md) | Node.js 20 for the product, Node.js 24 for the CI jobs | Accepted | 2026-12-26 | New – DIFF-16. |

The other differences of section 8 are names, module boundaries or omissions, not decisions between alternatives. They are recorded in this document and have no ADR.

---

## 10 Architectural defence – one page

### 10.1 Key decisions

| # | Decision | In one sentence | Record |
|---|---|---|---|
| 1 | One language, one repository | TypeScript on both sides in an npm-workspaces monorepo, so every member can review every change and the contract types are shared. | ADR-0001 |
| 2 | Contract first | `api/openapi.yaml` is the single source of truth: the API validates every request against it at run time, and both sides compile against types generated from it. | ADR-0002 |
| 3 | nginx in front, one port | The browser sees one origin on port 8080; the API and the database have no host port. | C4 4.3 |
| 4 | Stateless token | A 60-minute HS256 access token with the role as a claim, kept in browser memory only; no session table. | ADR-0003 |
| 5 | Three server-side checks | Contract validation for the shape, middleware for token and role, the service for ownership. The browser decides nothing. | C4 8.1 |
| 6 | Answer key withheld by construction | A learner response is built field by field by a mapper that does not know the answer key; response validation in tests fails on an extra field. | Section 4.2 |
| 7 | The database is the last line | Unique and check constraints make "one answer per scenario" and "one result per session" hold under simultaneous requests. | Section 6 |
| 8 | Fail closed | The API does not start with a missing or example secret; a role check without a user answers 401. | ADR-0006 |
| 9 | Limit password guessing only | Failed logins are limited per address and username; nothing else is limited. | ADR-0004 |

### 10.2 Trade-offs we accepted

| We chose | We gave up | Why it is acceptable here |
|---|---|---|
| Stateless token | Logout on the server; a copied token works for up to 60 minutes | Short life, in memory only, no real data in an installation. |
| Token in memory | Staying logged in after a page reload | An injected script cannot read the token from storage; submitted answers are already on the server. |
| One API process, one database | Scaling out and high availability | The load is one class on one machine; a restart loses only the login counters. |
| Run-time contract validation | A few milliseconds per request and a start-up dependency on the contract file | No hand-written schema can drift from the contract. |
| In-memory login counters | Counters that survive a restart or are shared between instances | No fourth service in a stack that must start with one command. |
| Soft delete of scenarios | A table that only grows | Old results and audit events keep a valid reference. |
| Feature tasks wire their own service | One shared database client | Five people could work in parallel without touching the same file. |

### 10.3 How the non-functional requirements are met

| Quality | Requirements | Mechanism in the architecture | Evidence (source report) |
|---|---|---|---|
| Functional suitability | NFR-01, NFR-02, NFR-05 | One service function per operation; request validation at run time, response validation in every test app; Spectral lint in CI. | 14 of 14 operations tested with response validation on (`operationCoverage.test.ts`). |
| Performance | NFR-03, NFR-04 | Token check without a database query; one transaction per write; static build with gzip and long-lived hashed assets. | NFR-04 passes (test report, section 5). NFR-03: p95 at most 39 ms with 20 learners (limit 300 ms). |
| Compatibility, portability | NFR-06, NFR-35 … NFR-37 | One published port; standard web APIs; everything runs in containers. | NFR-35 passes in Chromium, Firefox and Edge; NFR-36 at 1366×768 and 390×844 (test report, section 5); one-command start on Windows 11 and on Ubuntu (CI job `e2e`). |
| Usability, accessibility | NFR-07 … NFR-14 | Shared components on native controls; colours and focus style only as tokens; feedback returned by `submitAnswer` itself. | 46 axe scans with 0 violations; NFR-09, NFR-11, NFR-13, NFR-14 pass (test report, section 5). **NFR-07 and NFR-08 are not measured yet** ([usability evaluation](Usability-Evaluation.md)). |
| Reliability | NFR-15 … NFR-17 | Health checks and ordered start; all state in PostgreSQL on a named volume; idempotent migrations and seed. | Healthy in 20.4 s; limit 180 s (walkthrough, AC-18.1). No record lost after a restart (NFR-16). |
| Security | NFR-18 … NFR-28 | Argon2id in one service; logger redaction; fixed pipeline of section 4.1; ownership check in the service; one error handler; text-only rendering plus CSP; secrets only from `.env` and checked at start. | 38 of 38 applicable ASVS Level 1 items pass; 5 items accepted (Security Review, sections 1 and 5). |
| Maintainability | NFR-29 … NFR-34 | App factory without a port; pure scoring functions; injected clock and random source; repositories as factories that tests replace; one toolchain. | Line coverage 98.82 % (API, with integration tests) and 98.31 % (web); quality gate passes with 0 open issues, duplication 1.4 % (test report; [static analysis](Static-Analysis.md)). |

### 10.4 Known limitations

| ID | Limitation | Consequence | Source |
|---|---|---|---|
| L-01 | A token cannot be revoked before it expires. | A copied token works for up to 60 minutes after logout. Emergency measure: change `JWT_SECRET`. | ADR-0003 |
| L-02 | A page reload ends the login; there is no refresh token. | The learner logs in again; stored answers are kept. | ADR-0003 |
| L-03 | Registration and session start are not rate limited; the contract declares 429 for both. | Mass sign-up is possible; contract and code disagree on two responses. | ADR-0004, issue #181 |
| L-04 | Login counters are in the memory of one process. | Lost on restart; not shared between instances; per username only behind a second proxy. | ADR-0004 |
| L-05 | The API has no request log and no request id. | A request can be followed in the nginx access log only; an error line cannot be matched to it by an id. | DIFF-02 |
| L-06 | Up to five Prisma clients in one API process. | Five connection pools instead of one; a sixth, short-lived one during the bootstrap. Harmless at this load, wasteful under more. | DIFF-04 |
| L-07 | The usability requirements NFR-07 and NFR-08 (first session time, SUS score) are not measured yet. | Two requirements have no evidence. | [Usability evaluation](Usability-Evaluation.md) |
| L-08 | The CI tests run on Node.js 24, the product on Node.js 20. | A defect that appears only on Node 20 could pass the unit and integration tests. | ADR-0007 |
| L-09 | Small structural debts in the web application: the admin feature imports from the training feature; left-over re-export files; the indicator list exists in the API and in the web application. | More care needed when the training view changes; a text change in two files. | DIFF-14, DIFF-15 |
| L-10 | `Stats.totalUsers` counts the internal account `seed-library` and the admins. | The number is higher than the number of learners. | ADR-0005 |
| L-11 | Plain HTTP on `localhost`; single instance; no backup automation. | A real deployment needs a TLS proxy and the manual backup of the deployment guide. | Deployment Guide, sections 9 and 12 |
| L-12 | The SonarQube scan is run by hand, not in CI. | A change can lower the quality without a red check until the next scan. | Static analysis |

---

## 11 Consistency checks

| Check | How | Result |
|---|---|---|
| Every file and folder path named in this document and in ADR-0004 … ADR-0007 exists in the working copy. | A script tested every back-quoted path and every Markdown link for existence. | Pass. The only names it did not find are the planned Sprint 2 names quoted in DIFF-05 and DIFF-13, which are quoted because they do not exist. |
| Every exported name used as a component name exists in the code. | The same script searched 92 names (`createApp`, `createContractValidator`, `createLoginRateLimit`, `requireAuth`, `requireRole`, `bootstrapAdmin`, `toScenarioPublic`, `RequireAuth`, `PublicOnly`, `createApiClient`, `AuthProvider`, …) in `api/src/`, `api/prisma/` and `web/src/`. | Pass – 92 of 92 found |
| The operation map has all operations of the contract. | 14 `operationId` values in `api/openapi.yaml`, 14 rows in section 4.3. | Pass |
| The ER diagram equals the Prisma schema. | Tables, columns, types and keys compared with `api/prisma/schema.prisma`; check constraints and indexes compared with the two migration files. | Pass – section 6.1 |
| Every ADR of the index exists, and the index of `docs/adr/README.md` has the same seven rows. | File list of `docs/adr/`. | Pass |

## Appendix – Revision history

| Version | Date | Author | Change |
|---|---|---|---|
| 1.0 | 2026-12-26 | Ali Kaan Demiralp | First version for the Final sprint (task T-78). |
