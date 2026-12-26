# ADR-0006 – The API refuses to start with missing, short or example secrets

| Field | Value |
|---|---|
| Version | 1.0 |
| Date | 2026-12-26 |
| Owner | Ali Kaan Demiralp (`dalikaan`) – Lead Architect, DevOps |
| Related tasks | T-78 (this record), T-76 (implementation, finding DEV-01, issue #178), T-40 (first-admin bootstrap), T-71 (acceptance walkthrough) |
| Related stories | US-02, US-17, US-18 |

## Status

Accepted. Adds to [ADR-0003](0003-stateless-jwt-auth.md); it does not replace it.

## Context

- ADR-0003 names the signing secret as a single point of failure: "Anyone who has `JWT_SECRET` can create an admin token." It asks for a long, random value but defines no check.
- The repository publishes `.env.example` with placeholder values. The documented first step is `cp .env.example .env`.
- The acceptance walkthrough found (DEV-01) that an installation that kept the example `JWT_SECRET` started normally. A learner could then sign a token with `role: admin` using the published value and read the answer keys.
- The Sprint 2 design only said that configuration is validated at start-up and "fails fast" on a missing or invalid value. It did not say that a present but worthless value must be refused.

## Decision

We will treat an unusable secret like a missing one: **the API does not start**.

1. **Signing key.** `loadServerConfig` in `api/src/config.ts` refuses a `JWT_SECRET` that is not set, is shorter than 32 characters (the 256 bits that HS256 needs, RFC 7518 section 3.2), or still starts with the placeholder text `change-me` of `.env.example`.
2. **First admin.** The bootstrap (`api/src/bootstrap/admin.ts`) refuses an `ADMIN_BOOTSTRAP_PASSWORD` that still starts with the placeholder text or is outside 12 to 128 characters, and a username that registration would not accept. With both variables missing, no admin is created and the API starts.
3. **Order.** `api/src/server.ts` runs these checks before the application is built and before the port is bound. A failed check ends the process with exit code 1.
4. **Message.** The one log line names the variable and the rule. It never contains the value.
5. **Effect in Compose.** The `api` container never becomes healthy, so `web` does not start and `docker compose up --wait` fails. The operator sees the reason in `docker compose logs api`.

## Alternatives considered

| Alternative | Why it was rejected |
|---|---|
| **Start anyway and log a warning** | This was the behaviour that DEV-01 found. A warning in a container log is not read, and the installation is fully open in the meantime. |
| **Generate a random secret when none is usable** | Every restart would invalidate all tokens, and several instances would not agree on the key. It also hides a configuration error from the operator. |
| **Ship no example values in `.env.example`** | The operator would not know which variables exist. Placeholders that are recognised and refused keep the file useful and safe. |
| **Check the secret when the first token is issued** | The API would look healthy and fail on the first login. Failing at start-up shows the error where the operator is looking. |
| **Also refuse the example database password** | The database has no published port; only the API container reaches it. Accepted as finding O-03 of the security review. |

## Consequences

**Positive**

- An installation that follows only `cp .env.example .env` cannot run with a published signing key or a published admin password.
- The check is one function with unit tests (`api/src/config.test.ts`) and a run-time check on the production build (security review, section 7, check 1).

**Negative and accepted**

- **One more step before the first start.** The operator must set `JWT_SECRET` (for example `openssl rand -hex 32`) and a real admin password. The deployment guide and the README say so.
- **Existing installations with a short or example secret stop starting** after this change. Setting a new secret invalidates all issued tokens; users log in again.
- **The check is a pattern, not a measure of randomness.** A value such as 32 times the letter `a` is accepted. The rule stops the copied example, not every weak secret.
- **The example database password is still accepted** (O-03).
- Tests and tools that load the configuration without starting the server use `loadConfig`, which accepts a missing `JWT_SECRET`. Only the server entry point demands it.
