# Security Review (OWASP ASVS 4.0.3 Level 1)

| Field | Value |
|---|---|
| Project | PhishGuard Trainer – a phishing-awareness simulator |
| Version | 1.0 |
| Date | 2026-12-26 |
| Owner | Ali Kaan Demiralp (`dalikaan`) – Lead Architect, DevOps |
| Team | SENG 321 – Team 16 |
| Related tasks | T-76 (this review and the fixes), T-56 (non-functional requirements, Appendix A), T-74 (integration tests), T-47 (end-to-end tests), T-49 (dependency audit), T-77 (deployment guide), T-78 (as-built architecture) |
| Related stories | US-01 … US-05 (security stories), US-17, US-18, US-22 |
| Related requirements | NFR-28 (this checklist), NFR-18 … NFR-26 |

---

## 1 Summary

| Question | Answer |
|---|---|
| What was reviewed? | The 38 applicable items of the OWASP ASVS 4.0.3 Level 1 checklist in Appendix A of the non-functional requirements, on the code of `develop` plus the changes of this task. |
| Result | **38 of 38 applicable items pass** (NFR-28, QM-28: 100 %). 31 passed as found. 7 had a gap and were fixed; they pass now. |
| Accepted gaps | 5 Level 1 items are not met and are accepted, 3 groups are not applicable (section 5). They are the rows of Appendix A.2. |
| Most important fix | The API no longer starts with the published example `JWT_SECRET` (issue #178). Before the fix a learner could sign an admin token in an installation that kept the example value. |
| Other fixes | Four high advisories in production dependencies are closed. A foreign origin gets no CORS allow header at all. Proxied API answers carry each security header once, not twice. `Strict-Transport-Security` is sent on every response. HTML is sent with `charset=utf-8`. The README states the HTTPS rule. |
| Tests | All suites pass: 1,337 API tests (648 of them integration tests on PostgreSQL), 342 web tests, 36 end-to-end test runs. |
| What stays open? | The registration rate limit (FR-16, Should, issue #181) is not built; the decision is in section 6. Two settings of the GitHub repository must be checked by a person (section 8). |

Statuses used in this document:

| Status | Meaning |
|---|---|
| **Pass** | The pass criterion of Appendix A was met when the review started. The evidence is a test or a configuration line. |
| **Fixed** | The criterion was not met, or was met only in part. The gap was closed in this task, and the item passes now. |
| **Accepted** | The item is not met. The team keeps the gap for the reason given. |
| **Not applicable** | The product has no such function. |

---

## 2 Scope and method

| Topic | Value |
|---|---|
| Standard | OWASP Application Security Verification Standard 4.0.3, Level 1. Two Level 2 items (V2.4.1, V3.5.3) are included because Appendix A includes them. |
| Checklist | `docs/sprint-2/02-Non-Functional-Requirements-and-Quality-Measures.md`, Appendix A.1 (38 items with a pass criterion) and A.2 (items outside the MVP). |
| Reviewed parts | `api/src` (Express API), `api/openapi.yaml` (contract), `web/src` (React client), `deploy/nginx.conf`, the two Dockerfiles, `docker-compose.yml`, `.env.example`, `.github/` (CI and dependency updates). |
| Kind of review | A checklist review on the local stack: each item is checked by an automated test or by inspection, and the evidence is written down. It is not a penetration test (test plan, section "out of scope"). |
| Steps | 1. Read each item and its pass criterion. 2. Find the test or the configuration line that proves it. 3. Where no test existed, write one. 4. Where the criterion failed, fix the code or the configuration and test again. 5. Run all suites. 6. Check the running stack with `curl` and `docker`. |
| Stack used for the run-time checks | The production build of the API and of the web client behind nginx with `deploy/nginx.conf`, on Linux with PostgreSQL 16. Only the upstream address was changed, because the check ran without Docker. The Compose stack itself is tested by the CI job `e2e`. |

Short names for the evidence in section 4:

| Short name | Path | Run with |
|---|---|---|
| IT | `api/test/integration/` | `npm run test:coverage` with `TEST_DATABASE_URL` set (needs `docker compose --profile test up -d db-test`) |
| UT | `api/src/**/*.test.ts` | `npm test` |
| WEB | `web/src/**/*.test.tsx`, `web/test/` | `npm test` |
| E2E | `e2e/tests/` | `docker compose up --build -d`, then `npm run e2e` |

---

## 3 Gaps found and fixed

| No. | Gap | ASVS item | Earlier finding | Fix | Proof |
|---|---|---|---|---|---|
| F-01 | The API started with the example `JWT_SECRET` of `.env.example`. The value is public, so anybody could sign a token with the role `admin`. A key of 16 characters was also accepted, and a missing key showed up only as a 500 on the first login. | V3.5.3 | DEV-01 (High), issue #178 | `api/src/config.ts`: `JWT_SECRET` must have at least 32 characters (256 bits, the minimum for HS256) and must not start with `change-me`. `loadServerConfig()` also refuses a missing key. `api/src/server.ts` calls it first, before the database and before the port. The error names the variable, never the value. | UT `config.test.ts` (7 cases); run-time check 1 in section 7 |
| F-02 | A request with a foreign `Origin` got `Access-Control-Allow-Origin: <web origin>`. A browser would still block the foreign page, but the criterion asks for no allow header. | V14.5.3 | – | `api/src/app.ts`: the allowed origin is given to `cors` as a list. The header is now sent only when the `Origin` of the request is on the list. | IT `securityHeaders.test.ts` "does not allow a foreign origin" (4 probes), IT `validation.test.ts`, E2E `security-headers.spec.ts` |
| F-03 | API answers that passed through nginx carried `Content-Security-Policy`, `X-Content-Type-Options`, `Referrer-Policy` and `X-Frame-Options` twice, with two different policies (helmet and nginx). | V14.4.3 | – | `deploy/nginx.conf`: `proxy_hide_header` removes the five headers of the API on proxied answers. The browser gets the values of nginx once, on every response. | E2E `security-headers.spec.ts` "one Content-Security-Policy"; run-time check 2 |
| F-04 | `Strict-Transport-Security` was sent by the API only. The page and the static files had none. | V14.4.5 | – | `deploy/nginx.conf` adds the header to every response of the web server. The API still sends its own (helmet) when it is reached without nginx. | IT `securityHeaders.test.ts` (4 probes), E2E `security-headers.spec.ts` |
| F-05 | nginx sent the page as `Content-Type: text/html` without a character set. | V14.4.1 | – | `deploy/nginx.conf`: `charset utf-8;`. | E2E `security-headers.spec.ts`; run-time check 2 |
| F-06 | `npm audit` reported four high advisories in production dependencies (`react-router`, and `effect` below the Prisma CLI), and the CI gate failed only on critical ones, although NFR-26 asks for 0 high or critical. | V14.2.1 | – | `react-router-dom` 7.18.8, `effect` 3.22.6 (override in the root `package.json`), `audit:prod` now uses `--audit-level=high`. | `npm run audit:prod`: 0 vulnerabilities; CI job `audit` |
| F-07 | No document required HTTPS. | V9.1.1 | – | An installation that other machines can reach must be behind a TLS proxy; `localhost` is the stated exception. | `README.md`, section *Running the project*, and `docs/final/Deployment-Guide.md`, section 12 |

Three smaller changes belong to the fixes above and close no item of their own:

- `api/src/server.ts` loads the routes only after the configuration check. A wrong value is therefore reported as one log line (`API failed to start`) and not as an uncaught error with a stack trace.
- `api/src/logger.ts` exports `createLogger()` and the list of removed fields, so that the removal of passwords and tokens can be tested (UT `logger.test.ts`). The behaviour of the logger is unchanged.
- `api/src/bootstrap/admin.ts` uses the same placeholder marker (`change-me`) as the new check, from one constant.

---

## 4 Checklist

One row per item of Appendix A.1. "Criterion" is the pass criterion of the appendix, shortened. Test names are given as they appear in the test report.

### 4.1 V2 Authentication

| Item | Criterion | Status | Evidence |
|---|---|---|---|
| V2.1.1 | 11-character password answers 400 | Pass | Contract: `RegisterRequest.password` `minLength: 12` (`api/openapi.yaml`). IT `register.test.ts` TC-03 "answers 400 for an 11-character password"; IT `asvs.test.ts` "V2.1.1 … refuses 11 characters with 400 and accepts 12" |
| V2.1.2 | 128 characters accepted, 129 answer 400 | Pass | Contract `maxLength: 128`. IT `register.test.ts` TC-01 "accepts the shortest and the longest allowed username and password", TC-03 "a 129-character password"; IT `asvs.test.ts` "V2.1.2 … accepts 64 and 128 characters, lets both log in, and refuses 129 with 400" |
| V2.1.3 | First 127 of 128 characters answer 401 | Pass | IT `asvs.test.ts` "V2.1.3 … answers 401 for the first 127 characters of a 128-character password", "… for the first 72 characters too", "does not trim: a password with a space at the end is another password" |
| V2.1.9 | 12 lower-case letters, and a password with spaces and Unicode, are accepted | Pass | The contract has no `pattern` for the password. IT `asvs.test.ts` "V2.1.9 … accepts 12 lower-case letters / 12 digits / spaces inside a passphrase / Unicode letters and an emoji and logs in with it" |
| V2.2.1 | QM-22: sixth failed login in 60 s answers 429 with `Retry-After` | Pass | IT `rateLimit.test.ts` TC-15 "answers the 6th attempt in the window with a 429 problem and Retry-After", TC-16, TC-17, TC-18; E2E `login-rate-limit.spec.ts` E2E-02. Limiter: `api/src/middleware/loginRateLimit.ts` |
| V2.4.1 *(L2)* | QM-18: Argon2id hashes | Pass | `api/src/services/authService.ts`: Argon2id, 19 MiB, 2 passes, 1 thread (OWASP minimum). IT `register.test.ts` TC-04 "stores two different Argon2id hashes for two accounts with the same password", "stores the password nowhere in the account row" |

### 4.2 V3 Session management

| Item | Criterion | Status | Evidence |
|---|---|---|---|
| V3.1.1 | No token in a URL | Pass | Contract: the only query parameters are `limit` and `offset` (`api/openapi.yaml`); path parameters are UUIDs. `api/src/middleware/requireAuth.ts` reads the token from the `Authorization` header only. IT `auth.test.ts` TC-08 "does not read a token from the query string". A search of `web/src` for `token=` in a URL finds nothing |
| V3.5.3 *(L2)* | Changed payload, algorithm `none` or another key answer 401 | **Fixed** (F-01) | IT `auth.test.ts` TC-08 "answers 401 when the payload was changed (role raised to admin)", "… for a token signed with another secret", "… for an unsigned token (alg none)", "… signed with the right secret but another algorithm". The signature only protects when the key is secret: UT `config.test.ts` "refuses the example value of .env.example and does not repeat it", "refuses a key below the minimum length …", "refuses to start without a signing key …"; run-time check 1 |

### 4.3 V4 Access control

| Item | Criterion | Status | Evidence |
|---|---|---|---|
| V4.1.1 | QM-20 with requests sent directly to the API | Pass | IT `authorization.test.ts` TC-11, for each of the 6 admin operations: "answers 403 problem+json to a learner and reads or changes nothing", "answers 401 without a token and reads or changes nothing" |
| V4.1.2 | `role` in the registration body answers 400; role only from the signed token | Pass | IT `register.test.ts` TC-03 "answers 400 for an unknown field" (body with `role: 'admin'`); IT `authorization.test.ts` TC-12 "still answers 403 with the header …: admin", "refuses a role in the query string", "refuses a role cookie", "takes the role from the signed token"; UT `requireRole.test.ts` "takes the role only from req.user, not from a header, the query or the body" |
| V4.1.3 | Learner token gets 403 on all 6 admin operations | Pass | IT `authorization.test.ts` TC-11 "tests every admin operation of the contract" (the list is read from the contract, 6 operations) and the 403 test of each |
| V4.1.5 | Missing, malformed or expired token answers 401; an error never grants access | Pass | IT `auth.test.ts` TC-08 "gives a missing, an expired and a tampered token the same answer", "answers 401 when the account of a still valid token no longer exists"; UT `requireRole.test.ts` "fails closed with 401 when no user was authenticated"; UT `requireAuth.test.ts` "passes a server fault on unchanged instead of hiding it behind a 401" (the request ends as 500, not as allowed) |
| V4.2.1 | QM-21: 0 requests of user B that reach data of user A | Pass | IT `authorization.test.ts` TC-13 (11 cases, for example "answers 403 when A submits a verdict for B and stores no answer") and TC-14 "never pages into the results of another user"; IT `answers.test.ts` TC-38; IT `complete.test.ts` TC-46. Code: `api/src/services/ownership.ts` |
| V4.2.2 | Authentication only by the `Authorization` header; no authentication cookie | Pass | `api/src/middleware/requireAuth.ts`. A search of `api/src` for `cookie(` and `Set-Cookie` finds nothing. IT `authorization.test.ts` "refuses a role cookie"; IT `securityHeaders.test.ts` "does not allow a foreign origin" checks that `Access-Control-Allow-Credentials` is absent |

### 4.4 V5 Validation, sanitisation and encoding

| Item | Criterion | Status | Evidence |
|---|---|---|---|
| V5.1.2 | Unknown field answers 400 | Pass | Contract: `additionalProperties: false` on every request schema (7 places). `api/src/middleware/validation.ts` (`removeAdditional: false`). IT `validation.test.ts` "rejects an unknown property with 400 and names it"; IT `safety.test.ts` TC-20 "unknown field" |
| V5.1.3 | Path, query and body validated; wrong type and over-length value answer 400 | Pass | IT `safety.test.ts` TC-20 "wrong type", "over-length value"; IT `validation.test.ts` "rejects a query parameter outside its range", "rejects an unknown query parameter", "rejects a path parameter that is not a UUID", "rejects a body over 100 kB with 413". Limits: `express.json({ limit: '100kb' })` (`api/src/app.ts`), `client_max_body_size 100k` (`deploy/nginx.conf`) |
| V5.1.4 | As V5.1.3, plus an unknown indicator code answers 400 | Pass | IT `answers.test.ts` TC-36 case "an unknown indicator"; IT `adminScenarios.test.ts` TC-58 case "unknown indicator code" |
| V5.3.3 | QM-24: 0 elements and 0 scripts from payload text; 0 uses of `dangerouslySetInnerHTML` | Pass | WEB `web/test/xss.test.tsx` TC-22 "AC-05.3 writes the markup into the page escaped, not as tags", "NFR-24 the web code has no way to render raw HTML"; IT `safety.test.ts` TC-22 (API side) |
| V5.3.4 | Data access through the ORM; no query built from strings; `' OR '1'='1` answers 401 | Pass | All repositories use the Prisma client. The one raw query (`api/src/repositories/statsRepository.ts`) is a constant text in a `Prisma.sql` template without any input. A search of `api/src` for `$queryRawUnsafe` and `$executeRawUnsafe` finds nothing. IT `asvs.test.ts` "V5.3.4 … answers 401 for the password ' OR '1'='1 and leaves the accounts alone", "… for the username …" (6 cases) |

### 4.5 V7 Error handling and logging

| Item | Criterion | Status | Evidence |
|---|---|---|---|
| V7.1.1 | QM-18 for passwords; the log of a login contains no token | Pass | IT `register.test.ts` TC-05 "finds the known password in no response body and in no log line", "finds no stored hash …"; IT `asvs.test.ts` "V7.1.1 … finds the access token in no log line of a login and of a failing request that carries it"; UT `logger.test.ts` (4 cases) : fields named `password`, `passwordHash`, `accessToken`, `token`, `authorization` and the request headers `authorization` and `cookie` are removed (`api/src/logger.ts`). Run-time check 4 |
| V7.4.1 | QM-23, including the forced 500 | Pass | IT `safety.test.ts` TC-21 "AC-05.2 … is a safe problem" for every error status, "forced internal error", "keeps the cause for the log only: the logged error has what the answer hides". Code: `api/src/errors/error-handler.ts` |

### 4.6 V8 Data protection and V9 Communication

| Item | Criterion | Status | Evidence |
|---|---|---|---|
| V8.2.2 | After login no token in `localStorage`, `sessionStorage` or cookies | Pass | WEB `guards.test.tsx` "keeps the token in memory only: nothing is written to browser storage or cookies"; WEB `LoginPage.test.tsx` "discards the token without a request and shows an empty login form". Code: `web/src/auth/AuthContext.tsx` (ADR-0003) |
| V8.3.1 | Credentials only in the body of `POST` requests | Pass | Contract: `registerUser` and `login` are `POST` with a JSON `requestBody`; no operation has a credential parameter. The login answer is sent with `Cache-Control: no-store` (IT `auth.test.ts` TC-06 "returns no password and no hash, and forbids caching the answer") |
| V9.1.1 | HTTPS required for any deployment that is not `localhost` | **Fixed** (F-07) | `README.md`, section *Running the project*, and `docs/final/Deployment-Guide.md`, section 12. `Strict-Transport-Security` is already sent (V14.4.5). |

### 4.7 V10 Malicious code and V13 API

| Item | Criterion | Status | Evidence |
|---|---|---|---|
| V10.3.2 | Scripts and styles only from the own origin; no third-party source in the CSP | Pass | Built page (`index.html`): one script and one style sheet, both under `/assets/`. CSP `script-src 'self'` (`deploy/nginx.conf`). E2E `security-headers.spec.ts` "no inline or evaluated scripts". Run-time check 3 |
| V13.1.3 | No token, password or email address in a path or query parameter | Pass | Contract inspection, as V3.1.1: parameters are `sessionId`, `scenarioId` (UUID), `limit`, `offset` |
| V13.2.1 | A method the contract does not define answers 405 or 404, never 200 | Pass | IT `validation.test.ts` "answers 404 problem+json for a method the contract does not have". CORS allows `GET, POST, PUT, DELETE` only (`api/src/app.ts`). Run-time check 2: `TRACE` answers 405, `DELETE /auth/login` answers 404 |
| V13.2.2 | Schema validation before input is accepted | Pass | As V5.1.3. IT `safety.test.ts` TC-20 "checks the contract before the token: an invalid body is 400 for a visitor too, and stores nothing" |

### 4.8 V14 Configuration

| Item | Criterion | Status | Evidence |
|---|---|---|---|
| V14.2.1 | QM-26 passes; dependency-update checks switched on | **Fixed** (F-06) | `npm run audit:prod` on 26 December 2026: 0 vulnerabilities. CI job `audit` (`.github/workflows/ci.yml`) is a required check. `.github/dependabot.yml`: `npm` and `github-actions`, weekly |
| V14.3.2 | Production images run with `NODE_ENV=production`; no source maps, no debug route | Pass | `api/Dockerfile` sets `NODE_ENV=production`; both Dockerfiles switch to an unprivileged user (`node`, `nginx`); run-time check 3 (0 `.map` files). The API serves only the operations of the contract; any other path answers 404 |
| V14.3.3 | No `X-Powered-By`; no version number from the web server | Pass | `api/src/app.ts`; `deploy/nginx.conf` (`server_tokens off`). IT `securityHeaders.test.ts` "does not reveal the server technology"; E2E `security-headers.spec.ts` (`Server` header without a digit) |
| V14.4.1 | JSON as `application/json` or `application/problem+json`; HTML as `text/html; charset=utf-8` | **Fixed** (F-05) | IT `securityHeaders.test.ts` "declares a JSON content type with the character set UTF-8"; E2E `security-headers.spec.ts` (`text/html; charset=utf-8`); `deploy/nginx.conf` |
| V14.4.3 | CSP present; scripts only from the own origin | **Fixed** (F-03) | `deploy/nginx.conf`; API: helmet (`api/src/app.ts`). IT `securityHeaders.test.ts` "carries the four required headers (QM-25: 4 of 4)"; E2E `security-headers.spec.ts` "one Content-Security-Policy" |
| V14.4.4 | `X-Content-Type-Options: nosniff` on every response | Pass | Same two tests; `deploy/nginx.conf` |
| V14.4.5 | `Strict-Transport-Security` on API responses | **Fixed** (F-04) | IT `securityHeaders.test.ts` "carries Strict-Transport-Security with a lifetime of at least one year"; E2E `security-headers.spec.ts`; `deploy/nginx.conf`. The header takes effect only behind HTTPS |
| V14.4.6 | `Referrer-Policy` that sends no full URL to other origins | Pass | `Referrer-Policy: no-referrer` (`deploy/nginx.conf`). Same two tests |
| V14.4.7 | `X-Frame-Options` or CSP `frame-ancestors` | Pass | `X-Frame-Options: DENY` and `frame-ancestors 'none'` (`deploy/nginx.conf`). Same two tests |
| V14.5.3 | A foreign `Origin` gets no allow header; `*` and `null` are never sent | **Fixed** (F-02) | IT `securityHeaders.test.ts` "does not allow a foreign origin", "allows the web origin", "answers the preflight of a foreign origin without allowing it"; E2E `security-headers.spec.ts` "a foreign origin is not allowed (CORS)" |

### 4.9 Result

| Chapter | Items | Pass | Fixed | Fail |
|---|---|---|---|---|
| V2 Authentication | 6 | 6 | 0 | 0 |
| V3 Session management | 2 | 1 | 1 | 0 |
| V4 Access control | 6 | 6 | 0 | 0 |
| V5 Validation | 5 | 5 | 0 | 0 |
| V7 Errors and logging | 2 | 2 | 0 | 0 |
| V8 Data protection, V9 Communication | 3 | 2 | 1 | 0 |
| V10 Malicious code, V13 API | 4 | 4 | 0 | 0 |
| V14 Configuration | 10 | 5 | 5 | 0 |
| **Total** | **38** | **31** | **7** | **0** |

QM-28 = (31 + 7) ÷ 38 × 100 = **100 %**. NFR-28 is met.

---

## 5 Accepted gaps and items that are not applicable

These are the rows of Appendix A.2. The review confirmed each of them on the code; none became worse and none was closed.

| ASVS item | Requirement (short) | Status | Reason | What was checked |
|---|---|---|---|---|
| V2.1.5, V2.1.6 | Users can change their password | Accepted | The contract has no change-password operation. US-24 (Could) was not built. | `api/openapi.yaml` has 14 operations, none for a password change |
| V2.1.7 | New passwords are checked against breached passwords | Accepted | Needs an external service or a large local list (C-05, C-09). | No such check in `api/src/services/authService.ts` |
| V2.5.x | Credential recovery | Not applicable | US-24 was not built; the product sends no mail. | No reset operation in the contract |
| V3.3.1 | Logout ends the session on the server | Accepted | ADR-0003: stateless token; logout discards it in the browser; a token lives 60 minutes at most. | IT `auth.test.ts` "accepts the token one second before it expires and refuses it at expiry" |
| V4.3.1 | Multi-factor authentication for administrators | Accepted | Local accounts only (C-09); the installation holds no real data (DR-10). | – |
| V12.x | File upload and download | Not applicable | The product handles no files. | No file operation in the contract; request bodies are JSON, at most 100 kB |
| V13.3.x, V13.4.x | SOAP and GraphQL | Not applicable | The API is REST only. | – |

---

## 6 Other findings and decisions

These points are not items of Appendix A. They were sent to this review by earlier reports, or were seen during it.

| No. | Finding | Decision | Reason |
|---|---|---|---|
| O-01 | The contract declares `429` for `registerUser` and `startSession`, but no limit is built (DEV-04, issue #181). FR-16 (registration limit) is a Should requirement. | **Accepted for the release. Contract and code stay as they are.** | The password-guessing control that ASVS V2.2.1 asks for is the login limit, and it works. A registration limit would protect against mass sign-up, which has little value for an attacker here: registration gives only the learner role, and the installation holds no real data (DR-10). Building it now means a new setting, a new limiter and changes in three test suites shortly before the release. A declared `429` that is never sent breaks no client. The two entries stay in `NOT_IMPLEMENTED` of `operationCoverage.test.ts` and the `todo` test TC-19 stays, so the gap remains visible. Follow-up: build FR-16 or remove the two responses after `v1.0.0` (owner: Lead Architect). |
| O-02 | `npm audit` with development tooling reports 2 high and 6 moderate advisories (for example `@faker-js/faker` below `@stoplight/prism-cli`). | Accepted | The tooling is never part of the images; CI reports it without failing. The production dependencies have 0 advisories (F-06). |
| O-03 | The example database password (`POSTGRES_PASSWORD=change-me`) is not refused. | Accepted | The database is not published to the host or the network (`docker-compose.yml`: no `ports` for `db`). Only the API container reaches it. The README tells the user to replace every `change-me` value. |
| O-04 | Behind a second proxy (the TLS proxy of V9.1.1) the API sees the address of that proxy as the client address (`trust proxy` is 1, for nginx only). | Documented | The login limit still works per username; only the address part of the key becomes the same for everybody. The deployment guide, section 12, says how to pass the client address on (`X-Forwarded-For` from the TLS proxy, `set_real_ip_from` in nginx). |
| O-05 | Repository secrets (NFR-19). | Pass by inspection | `git ls-files .env` is empty; `.env` and `.env.*` are ignored (`.gitignore`); the secrets of the CI run are generated per run. A search of the working tree for private keys, access keys and signed tokens finds nothing. `.env.example` holds placeholders only, and the two that protect the application (`JWT_SECRET`, `ADMIN_BOOTSTRAP_PASSWORD`) are now both refused at start-up. GitHub secret scanning must be confirmed by a person (section 8). |

---

## 7 Run-time checks on the running system

Run on 26 December 2026 on the system of section 2.

| No. | Check | Result |
|---|---|---|
| 1 | Start the production build with the example key, with a 19-character key and without `JWT_SECRET` | Exit code 1 each time, one log line: `"reason":"Invalid environment configuration – JWT_SECRET: still has the example value from .env.example - set a long random value in .env","msg":"API failed to start"` (or `must be at least 32 characters long`, or `is not set; …`). The value is not printed. |
| 2 | Headers of a page, a static file, a proxied API answer and the error answers (`security-headers.spec.ts`) | Each of `Content-Security-Policy`, `X-Content-Type-Options`, `Referrer-Policy`, `X-Frame-Options`, `Strict-Transport-Security` exactly once. `Server: nginx` without a version, no `X-Powered-By`. `TRACE` answers 405. A foreign `Origin` gets no `Access-Control-Allow-Origin`. |
| 3 | Content of the web build | 0 source-map files; one script and one style sheet, both under `/assets/`. |
| 4 | Log of the API after the complete end-to-end run (logins of learners and of the admin, a rate-limited login), searched for tokens and for `password` | 0 lines. |

Test runs on the same code ([CI run](https://github.com/seng321-team16/phishguard-trainer/actions/runs/51986798427)):

| Suite | Command | Result |
|---|---|---|
| Lint, format, type check | `npm run lint`, `npm run format:check`, `npm run typecheck` | No finding |
| API unit and integration tests | `npm run test:coverage` with `TEST_DATABASE_URL` | 1,337 passed, 1 todo (TC-19, registration limit) |
| Web tests | `npm run test:coverage` | 342 passed |
| End-to-end tests | `npm run e2e` | 36 passed |

---

## 8 Limits and follow-ups

| No. | Point | Owner | When |
|---|---|---|---|
| 1 | **Repository settings cannot be checked from the code.** Secret scanning with push protection (NFR-19) and Dependabot alerts (V14.2.1) are settings of the GitHub repository. A person must confirm that they are on. | Ali Kaan Demiralp | Before the tag `v1.0.0` |
| 2 | **Existing installations.** An API with a `JWT_SECRET` shorter than 32 characters, or with the example value, does not start any more. Set a new value (for example `openssl rand -hex 32`); all issued tokens become invalid and users log in again. | Every team member with a local `.env` | Next `docker compose up` |
| 3 | **Kind of review.** This is a checklist review with automated tests on a local system. No penetration test, no fuzzing and no review of the third-party packages beyond `npm audit` were done. | – | – |

---

## 9 Three controls and where they are tested

For the defense of this task.

| Control | Where it is built | Where it is tested |
|---|---|---|
| **Signed, short-lived access token with a role claim.** The role is trusted only because the signature is checked on every request, and the signing key cannot be the published example. | `api/src/services/tokenService.ts` (HS256 only, 60 minutes), `api/src/middleware/requireAuth.ts`, `api/src/middleware/requireRole.ts`, `api/src/config.ts` (key rules) | IT `auth.test.ts` TC-08, IT `authorization.test.ts` TC-11 and TC-12, UT `tokenService.test.ts`, UT `config.test.ts` |
| **Contract validation in front of every route.** A request that does not match `api/openapi.yaml` (type, length, unknown field, unknown path) never reaches a controller. | `api/src/middleware/validation.ts`, `api/openapi.yaml` | IT `validation.test.ts`, IT `safety.test.ts` TC-20, IT `asvs.test.ts` (password limits) |
| **Login rate limit per address and username.** Five failures in 60 seconds, then 429 with `Retry-After`, for an existing and an unknown user alike. | `api/src/middleware/loginRateLimit.ts`, `LOGIN_RATE_LIMIT_PER_MINUTE` | IT `rateLimit.test.ts` TC-15 … TC-18, E2E `login-rate-limit.spec.ts` |

---

## 10 Revision history

| Version | Date | Author | Change |
|---|---|---|---|
| 1.0 | 2026-12-26 | Ali Kaan Demiralp | First version for the Final sprint (task T-76). |
