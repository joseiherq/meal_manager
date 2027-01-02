# ADR 0002 — Approved technology baseline

**Status** — Approved

## Context

The Phase 1 brief explicitly approves TypeScript, NestJS, GitHub and Codex Cloud. This record preserves that authority for future sessions.

## Decision

Use TypeScript for production application code and NestJS for HTTP, dependency composition and lifecycle management. Use GitHub for version control and pull request delivery, and Codex Cloud as the autonomous development environment.

## Consequences

The common language covers domain, adapters and tests. NestJS supplies the composition and HTTP entry points. GitHub and Codex Cloud support the development workflow. Hosting, managed persistence, the client, the ORM, testing tools and package management have separate records and approval paths.
