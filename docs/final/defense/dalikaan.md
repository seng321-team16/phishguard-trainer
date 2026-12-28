# Personal Defence Notes – Ali Kaan Demiralp

| Field | Content |
|---|---|
| Task | T-84 |
| Role | Lead Software Architect; DevOps and CI/CD Engineer |
| Product state | `v1.0.0` |
| My slides | Architecture, request checks, decisions, security |
| My demo parts | Start and recovery, security |

My own preparation for the defence on 30 December 2026. The project reports remain the reference; every section links to them.

## 1 What I worked on

| Area | Pull requests | Where to look |
|---|---|---|
| Architecture, contract, decision records | [#40](https://github.com/seng321-team16/phishguard-trainer/pull/40), [#44](https://github.com/seng321-team16/phishguard-trainer/pull/44), [#46](https://github.com/seng321-team16/phishguard-trainer/pull/46), [#119](https://github.com/seng321-team16/phishguard-trainer/pull/119) | [`api/openapi.yaml`](../../../api/openapi.yaml), [`docs/adr/`](../../adr/README.md) |
| Docker stack | [#59](https://github.com/seng321-team16/phishguard-trainer/pull/59), [#65](https://github.com/seng321-team16/phishguard-trainer/pull/65), [#147](https://github.com/seng321-team16/phishguard-trainer/pull/147) | [`docker-compose.yml`](../../../docker-compose.yml) |
| API: login, roles, training, administration | [#121](https://github.com/seng321-team16/phishguard-trainer/pull/121), [#122](https://github.com/seng321-team16/phishguard-trainer/pull/122), [#123](https://github.com/seng321-team16/phishguard-trainer/pull/123), [#124](https://github.com/seng321-team16/phishguard-trainer/pull/124) | [`api/src/`](../../../api/src) |
| CI and end-to-end tests | [#114](https://github.com/seng321-team16/phishguard-trainer/pull/114), [#186](https://github.com/seng321-team16/phishguard-trainer/pull/186), [#190](https://github.com/seng321-team16/phishguard-trainer/pull/190), [#194](https://github.com/seng321-team16/phishguard-trainer/pull/194) | [`.github/workflows/ci.yml`](../../../.github/workflows/ci.yml), [`e2e/tests/`](../../../e2e/tests) |
| Security hardening | [#183](https://github.com/seng321-team16/phishguard-trainer/pull/183), [#193](https://github.com/seng321-team16/phishguard-trainer/pull/193) | [Security Review](../Security-Review.md) |
| Administrator statistics | [#191](https://github.com/seng321-team16/phishguard-trainer/pull/191) | [`statsService.ts`](../../../api/src/services/statsService.ts) |

- The API pull requests #121 to #124 were built together with Duhan Kaan Şenol on his computer, so the commits carry his name. I owned the tasks and opened the pull requests.
- The rules of the statistics come from Murat Yatağan (decision D-11). I implemented them.
- I used AI assistants, mainly Claude, throughout my work on code, tests and documents. I answer for the result and can explain it.

## 2 The system in one minute

Browser → nginx (port 8080, the only open port) → API → PostgreSQL. The one-shot service `migrate` prepares the database and loads the 30 scenarios. The API starts only if `migrate` succeeded.

A request passes up to five checks, all on the server:

| Check | Question | Refusal | Code |
|---|---|---|---|
| Contract | Is the request well formed? | 400 | [`validation.ts`](../../../api/src/middleware/validation.ts) |
| Token | Who are you? | 401 | [`requireAuth.ts`](../../../api/src/middleware/requireAuth.ts) |
| Role | May you use this operation? | 403 | [`requireRole.ts`](../../../api/src/middleware/requireRole.ts) |
| Ownership | Is this session yours? | 403 | [`ownership.ts`](../../../api/src/services/ownership.ts) |
| Database | Has this already been answered? | 409 | Unique constraint |

Each check relies on the one before it. Ownership, for example, needs the user id from the token. The database comes last because two identical requests at the same moment can both pass the code.

## 3 Decisions and what they cost

| Decision | Reason | Cost |
|---|---|---|
| Contract first ([ADR-0002](../../adr/0002-api-first-contract.md)) | API and web application are compiled against types from one file | Every API change starts in the contract |
| Stateless token, 60 minutes ([ADR-0003](../../adr/0003-stateless-jwt-auth.md)) | No session table; nothing kept in browser storage | No logout on the server; a copied token works until it expires |
| Failed logins counted in memory ([ADR-0004](../../adr/0004-login-rate-limit-failed-attempts-only.md)) | No extra container | A restart clears the counters; two API processes would need Redis |
| Fail closed ([ADR-0006](../../adr/0006-fail-closed-startup-configuration.md)) | The API never signs tokens with the published example key | A plain copy of `.env.example` does not start |

## 4 Questions I expect

**Why does an end-to-end test call the admin API directly?** The web application only hides the admin pages. An attacker can skip it and send the request with their own valid token. The test does the same and expects 403. The risk is broken access control ([`access-control.spec.ts`](../../../e2e/tests/access-control.spec.ts)).

**What was your most serious defect?** [#178](https://github.com/seng321-team16/phishguard-trainer/issues/178): the API started with the example `JWT_SECRET` from the public repository, so anyone could have signed an administrator token. All tests were green; a check of the running system found it. The API now refuses a missing, short or example key.

**What if I change the role inside my token?** The signature no longer matches and the answer is 401. The accepted algorithm is fixed in [`tokenService.ts`](../../../api/src/services/tokenService.ts), so the token cannot choose it.

**Why count failed logins per address and username together?** By address alone, one student could lock out a whole classroom. By username alone, anyone could lock out anyone.

**What happens if the API crashes?** Docker starts it again. Users and results are in PostgreSQL on a named volume, so only the login counters are lost.

**Does 98 % coverage mean the code is correct?** No. It shows which lines ran, not whether the checks are strong. Defect #178 is the proof.

**Why did you open half of the pull requests?** Architecture, Docker and CI were my role, and I took on more in the last weeks. The load was uneven. Next time I would split the API work at the first planning.

## 5 Limits I state myself

- Registration has no rate limit ([#181](https://github.com/seng321-team16/phishguard-trainer/issues/181)). It is the first change I would make.
- The API keeps no request log, so an error cannot be matched to a request.
- SonarQube is run by hand, not in CI.
- Restoring a database backup is documented but was not tried on this release.
- The security review followed a checklist (OWASP ASVS Level 1). It was not a penetration test.
