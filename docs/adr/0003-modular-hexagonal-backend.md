# ADR 0003 — Modular monolith with hexagonal boundaries

**Status** — Proposed

## Context

The first household needs reliable combined changes to meal plans, stock and shopping lists. The conversational interface is uncertain, and the hosting target favours one small deployable.

## Decision

Use a modular monolith with explicit Households, Meal Planning, Pantry and Shopping modules. Use hexagonal boundaries where the application depends on persistence, identity or a conversational provider. Write plain TypeScript for domain rules and use cases and compose concrete adapters in NestJS. Begin with coarse-grained ports for meaningful boundaries and shared contracts only for concepts used by several modules. [Module ownership](../ARCHITECTURE.md#modules-and-dependencies)

## Alternatives and consequences

A conventional controller-to-ORM structure is quick for simple CRUD, with a higher risk of embedding stock rules in transport or database code. Microservices isolate deployment and failures but would introduce network coordination, inter-service authorisation, extra observability and harder atomic inventory updates. A single process and database allow transactional use cases and simple local tests. The trade-off is that module boundaries rely on code review and import discipline, and the process scales as a unit.

Check the boundaries on the first vertical slice. Keep abstractions that let a second adapter or test exercise the same behaviour. Review separate deployment only when measured workloads or durable asynchronous tasks require it.
