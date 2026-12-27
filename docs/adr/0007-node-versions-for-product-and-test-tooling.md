# ADR-0007 – Node.js 20 for the product, Node.js 24 for the CI jobs

| Field | Value |
|---|---|
| Version | 1.0 |
| Date | 2026-12-26 |
| Owner | Ali Kaan Demiralp (`dalikaan`) – Lead Architect, DevOps |
| Related tasks | T-78 (this record), T-44 (CI workflow), T-47 (end-to-end tests) |
| Related stories | US-19, US-20 |

## Status

Accepted. Narrows one point of [ADR-0001](0001-technology-stack.md) ("Node.js 20 LTS … everywhere"); the rest of ADR-0001 is unchanged.

## Context

- ADR-0001 fixes Node.js 20 LTS for the whole monorepo. `.nvmrc` says `20`, `engines` in the root `package.json` says `>=20`, and both Dockerfiles build from `node:20-alpine`.
- Development dependencies do not run on Node 20: the web test environment (jsdom 31) needs Node 22.22 or newer, `@axe-core/playwright` needs Node 22.12 or newer, and the Prism mock server asks for Node 24.18 or newer.
- The CI workflow therefore sets up Node 24 in the jobs `lint`, `test`, `build`, `audit` and `e2e`. The job `docker` builds the Node 20 images.

## Decision

We will keep **two Node.js versions on purpose** for the release `v1.0.0`.

1. **Product: Node.js 20 LTS.** The API image, the migration image, the build stage of the web image, `.nvmrc` and `engines` stay on Node 20. This is what an operator runs.
2. **Tooling: Node.js 24.** The CI jobs run on Node 24. Developers who run the web tests locally need Node 22.22 or newer.
3. **The shipped product is still tested as shipped.** The CI job `e2e` drives the Docker Compose stack, whose API container runs Node 20.

## Alternatives considered

| Alternative | Why it was rejected |
|---|---|
| **Move the product to Node 24 as well** | A change of the runtime of the shipped images days before the release. It is the planned way to end this exception after `v1.0.0`. |
| **Pin the test tooling to versions that run on Node 20** | Older versions with known advisories; `npm audit` for the development tooling would get worse, not better. |
| **Leave it undocumented** | A reader who sees `.nvmrc` and the CI file disagree must find the reason somewhere. |

## Consequences

**Positive**

- The runtime of the shipped images is unchanged since the acceptance walkthrough of Sprint 3.
- The tooling can use current versions.

**Negative and accepted**

- **Unit and integration tests do not run on the Node version of the product.** A defect that appears only on Node 20 could pass them. The end-to-end tests on the real images are the safety net; they cover the main journeys, not every branch.
- **`npm ci` on Node 20 prints `EBADENGINE` warnings** for development dependencies. They do not affect the images, whose runtime stages contain production dependencies only.
- **A developer on Node 20 cannot run the web tests.** The README names Node 22.22 or newer for development.
- **Follow-up:** move `.nvmrc`, `engines` and both Dockerfiles to one current LTS version after `v1.0.0` and mark this record as superseded.
