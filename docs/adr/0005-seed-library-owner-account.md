# ADR-0005 – Seed scenarios are owned by an internal account that cannot log in

| Field | Value |
|---|---|
| Version | 1.0 |
| Date | 2026-12-26 |
| Owner | Ali Kaan Demiralp (`dalikaan`) – Lead Architect, DevOps |
| Related tasks | T-78 (this record), T-16 (seed script), T-40 (first-admin bootstrap), T-65 (domain schema) |
| Related stories | US-06, US-17 |

## Status

Accepted

## Context

- Every scenario row needs a creator: `scenarios.created_by` is `NOT NULL` with a foreign key to `users`, because the contract requires `AdminScenario.createdBy`.
- The 30 seed scenarios are loaded on every start of the stack, right after the migrations (FR-24).
- The first admin is optional. It is created only when `ADMIN_BOOTSTRAP_USERNAME` and `ADMIN_BOOTSTRAP_PASSWORD` are set (FR-62 … FR-64). An installation without these values must still start and must still have scenarios.
- The UML models document left this point open (`docs/sprint-2/07-UML-Models.md`, section 7.2, choice 7): "how the seed gets [an existing account] is settled in tasks T-16 and T-40".
- The seed runs with `prisma db seed` in the image of the one-shot service `migrate`. That image has no `src/` folder, so the seed cannot import application code such as the password hashing of the auth service.

## Decision

We will give the seed library its **own internal owner account** and run the seed **before** the first-admin bootstrap.

1. **Order of the start-up.** The service `migrate` (`api/scripts/migrate.sh`) runs `prisma migrate deploy`, then `prisma db seed`, and exits. Only then does the service `api` run `node dist/server.js`. The server checks its configuration, runs the first-admin bootstrap and only then binds the port.
2. **Owner account.** The seed creates the user `seed-library` (`seed-library@phishguard.test`) with a fixed id when it does not exist, and stores it as `created_by` of the 30 scenarios (`SEED_OWNER` in `api/prisma/seed.ts`).
3. **No login.** The account has the role `learner`. Its password hash is a well-formed Argon2id string built from random bytes, so no password matches it.
4. **Idempotent by stable ids.** The id of a seed scenario is a name-based UUID made from the slug of its subject. A second run finds the same rows and inserts nothing. An existing row is never changed, so a scenario that an admin edited or deleted is not reset by the next start.

## Alternatives considered

| Alternative | Why it was rejected |
|---|---|
| **Bootstrap the admin first and let the admin own the seed** | The admin is optional. Without the two variables there would be no owner and no scenarios, or the seed would have to fail. It would also tie the seed to application code that the image does not contain. |
| **Make `created_by` nullable** | The contract requires `createdBy` in every `AdminScenario`. A nullable column would need a contract change or an invented value in the mapper. |
| **A system admin account as owner** | The bootstrap creates the first admin only when no admin exists. A seeded admin would switch the bootstrap off for every installation. |
| **Seed inside the server process instead of `prisma db seed`** | Mixes data loading into the start of the server and makes the server start slower on every restart. The Prisma seed hook already exists and runs as a separate step that fails loudly. |
| **Upsert that overwrites the seed rows on every start** | Would undo every change an admin made to a seed scenario, including a delete. |

## Consequences

**Positive**

- The stack starts with 30 scenarios whether an admin is configured or not.
- The seed and the bootstrap are independent: each can be changed or tested alone.
- Restarting the stack never duplicates or resets scenarios.

**Negative and accepted**

- **One account in `users` is not a person.** The statistics count registered users with a plain count, so `Stats.totalUsers` includes `seed-library`. The number is one higher than the number of people.
- **The username `seed-library` is taken.** A visitor who tries to register it gets `409`.
- **`updatedBy` of a seed scenario is the seed account** until an admin changes the scenario. The admin table shows an id that belongs to no admin.
- **A change in the seed file does not reach an existing installation.** A corrected text of a seed scenario appears only in a new database (`docker compose down -v`). This is the price of never overwriting an admin's change.
- **The subject is the identity of a seed scenario.** Changing the subject in the seed file creates a new scenario on existing installations instead of renaming the old one.
