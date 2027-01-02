# ADR 0006 — Testing and package management

**Status** — Proposed

## Context

The first release is one TypeScript/NestJS application with domain tests, adapter tests, real PostgreSQL integration tests and a Docker build. Reproducible installs and straightforward debugging matter more than optimising a large workspace.

## Decision

Propose **Jest** for unit, application and NestJS adapter tests and **npm** with one committed lockfile and `npm ci` in CI. Confirm the chosen Node version and compatible test configuration in Phase 2, then use the same versions across development, CI and Docker. Run PostgreSQL integration tests against a disposable database. [Testing layers](../ARCHITECTURE.md#verification-and-delivery)

## Alternatives and consequences

| Area | Option | Assessment |
| --- | --- | --- |
| Tests | Jest | Common NestJS conventions, familiar assertions and mocking. Confirm the selected TypeScript and module configuration and measure setup cost. |
| Tests | Vitest | Attractive for a fast TypeScript or ESM workflow. Revisit if the setup is simpler for the actual module configuration and NestJS tests. |
| Tests | Node test runner | Low extra tooling. Confirm TypeScript handling and test helper needs if keeping dependencies smaller becomes valuable. |
| Packages | npm | Ships with Node distributions typically used for NestJS, keeps setup simple and provides locked CI installs. |
| Packages | pnpm | Shares a content store and checks dependency boundaries more strictly. Consider for workspace growth or material CI improvements. |
| Packages | Yarn | Useful workspaces with additional install strategies. A single package has little need for another runtime setup and related constraints. |

Tests should use real transactions for rollback, contention and idempotency checks. The local scaffold must prove the locked install, type checking, domain test execution and CI workflow before these choices become approved.
