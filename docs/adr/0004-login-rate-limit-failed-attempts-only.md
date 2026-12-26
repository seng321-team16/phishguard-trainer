# ADR-0004 – Rate limit on failed logins only, counted in memory

| Field | Value |
|---|---|
| Version | 1.0 |
| Date | 2026-12-26 |
| Owner | Ali Kaan Demiralp (`dalikaan`) – Lead Architect, DevOps |
| Related tasks | T-78 (this record), T-10 (implementation), T-11 (tests), T-76 (security review, finding O-01) |
| Related stories | US-04 |

## Status

Accepted

## Context

- The Sprint 2 architecture (`docs/sprint-2/06-Architecture-C4.md`, section 5.1, step 6) planned one rate limiter for `login` **and** `registerUser`, placed in the global middleware pipeline.
- Decision D-02 fixes the login rule: at most `LOGIN_RATE_LIMIT_PER_MINUTE` (default 5) failed logins per client address and username in a fixed window of 60 seconds, then `429` with `Retry-After`.
- The registration limit is FR-16, a *Should* requirement. The login limit is FR-14 and FR-15, both *Must*, and it is the control that OWASP ASVS V2.2.1 asks for.
- The contract declares `429` for `registerUser` and for `startSession`. The integration tests and the acceptance walkthrough (DEV-04, issue #181) found that the API never sends these two responses.
- The product runs as one API process in one container (ADR-0001, architecture driver AD-5).

## Decision

We will limit **failed logins only**, and nothing else.

1. **Scope.** The limiter is mounted on the route `POST /auth/login` in `api/src/routes/auth.ts`, between the contract validator and the controller. It is not a global middleware. `registerUser` and `startSession` have no limit.
2. **What counts.** Only a login that ends with `401` counts. A successful login is not counted and does not reset the counter. A request rejected by the contract validator (`400`) never reaches the limiter.
3. **Key.** One counter per pair of client address and submitted username (`loginKey` in `api/src/middleware/loginRateLimit.ts`). An IPv6 address is reduced to its /56 network.
4. **Window.** Fixed, 60 seconds, starting with the first failed attempt of a key (`FixedWindowStore`). After the limit, every further attempt for that key gets `429` until the window ends, also with the correct password, and the password is not checked.
5. **Storage.** The counters live in the memory of the API process. There is no shared store.
6. **Contract.** `api/openapi.yaml` keeps the two unused `429` responses for this release. The security review accepted this (finding O-01).

## Alternatives considered

| Alternative | Why it was rejected |
|---|---|
| **Also limit registration (FR-16), as planned in Sprint 2** | Registration gives only the role `learner`, and an installation holds no real data. The limit would need a second setting, a second limiter and changes in three test suites shortly before the release. It stays the first follow-up after `v1.0.0`. |
| **Count every login, not only failed ones** | A user who types the right password several times (several tabs, a shared classroom address) would be locked out. Counting failures slows down guessing and nobody else. |
| **Key on the address only** | One classroom often shares one address. Five wrong passwords by one learner would lock out the whole class. |
| **Key on the username only** | Anybody could lock any account by sending five wrong passwords for it. |
| **Shared store (Redis) for the counters** | Needed only with more than one API instance. It would add a fourth service to a stack that must start from one command. |
| **Account lock-out in the database** | Makes denial of service against a known username permanent until an admin acts, and the contract has no unlock operation. |
| **Remove the two unused `429` responses from the contract now** | A contract change shortly before the release, with regenerated types and a changed mock. A declared response that is never sent breaks no client. |

## Consequences

**Positive**

- Password guessing against one account from one address is limited to the configured number of attempts per minute, and the expensive Argon2id check is skipped for a limited key.
- A user with the right password is never slowed down by their own successful logins.
- No extra service and no extra table.

**Negative and accepted**

- **Registration is not rate limited.** Mass sign-up is possible. FR-16 is not met; this is recorded in the security review (O-01) and in issue #181.
- **Contract and code disagree on two responses** (`429` of `registerUser` and of `startSession`). The entries stay in `NOT_IMPLEMENTED` of `api/test/integration/operationCoverage.test.ts` and the `todo` test TC-19 stays, so the gap remains visible.
- **Counters are lost when the API restarts**, and they would not be shared between several API instances. A shared store is required before the API is scaled out.
- **The address comes from `X-Forwarded-For`.** The API trusts exactly one proxy (`trust proxy` = 1, nginx). Behind a second proxy every client has the same address part, and the limit works per username only (security review, O-04; deployment guide, section 12).
- An attacker who spreads guesses over many usernames is limited per username, not in total.
