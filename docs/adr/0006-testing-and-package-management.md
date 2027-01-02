# ADR 0006 — Testing and package management

**Status** — Approved

## Context

The first release is one TypeScript/NestJS application with domain tests, adapter tests, real PostgreSQL integration tests and a Docker build. Reproducible installs and straightforward debugging matter more than optimising a large workspace.

## Decision

Use **Jest** for unit, application and NestJS adapter tests and **npm** with one committed lockfile and `npm ci` in CI. Confirm the chosen Node version and compatible test configuration in Phase 2, then use the same versions across development, CI and Docker. Run PostgreSQL integration tests against a disposable database. [Testing layers](../ARCHITECTURE.md#verification-and-delivery)

## Alternatives and consequences

| Area | Option | Assessment |
| --- | --- | --- |
| Tests | Jest | Common NestJS conventions, familiar assertions and mocking. Confirm the selected TypeScript and module configuration and measure setup cost. |
| Tests | Vitest | Attractive for a fast TypeScript or ESM workflow. Revisit if the setup is simpler for the actual module configuration and NestJS tests. |
| Tests | Node test runner | Low extra tooling. Confirm TypeScript handling and test helper needs if keeping dependencies smaller becomes valuable. |
| Packages | npm | Ships with Node distributions typically used for NestJS, keeps setup simple and provides locked CI installs. |
| Packages | pnpm | Shares a content store and checks dependency boundaries more strictly. Consider for workspace growth or material CI improvements. |
| Packages | Yarn | Useful workspaces with additional install strategies. A single package has little need for another runtime setup and related constraints. |

Tests should use real transactions for rollback, contention and idempotency checks. Phase 2.1 validates the locked install, strict type checking, unit and HTTP end-to-end tests and the CI workflow. Add domain tests alongside the first business use cases. The project owner approved npm and Jest after reviewing Phase 2.1. The [Phase 2.1 validation record](../PROGRESS.md#phase-21-checks) retains the results and dependency audit findings.

## Phase 2.1 configuration

Use Node.js 24 LTS (24.24.0) with its bundled npm 11.21.3. Apply the same versions locally, in GitHub Actions and in the digest-pinned container. npm manages one application package with exact direct dependency versions and one committed lockfile. Both CI and Docker use `npm ci`.

Use Jest 30.5.2 with JavaScript emitted by TypeScript 6.0.3. Use NestJS 11.2.16 with CommonJS for both the application and tests. The NestJS 12 trial required Jest's experimental VM modules flag for the HTTP suite. NestJS 11 runs the same suite without the flag. Compiling first keeps NestJS decorator metadata and avoids an additional Jest TypeScript transformer. The Jest end-to-end suite starts the real HTTP adapter on a loopback port and uses Node's built-in HTTP client.
