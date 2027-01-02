# ADR 0004 — PostgreSQL and data access

**Status** — Proposed

## Context

Shared stock needs exact decimal arithmetic, atomic multi-ingredient updates, unique replay keys and checked relationships across household records. The migration path should survive a change of managed provider. [Data invariants](../ARCHITECTURE.md#data-and-invariants) · [Provider comparison](0001-zero-cost-family-infrastructure.md)

## Decision

Propose PostgreSQL and **Drizzle with the node-postgres driver** for a time-boxed local evaluation. PostgreSQL supports the required transactions, row locks, constraints and numeric types and is available from the two managed candidates. Drizzle's SQL-oriented API would keep locks, joins and generated SQL visible while offering typed schema definitions. Keep repositories behind application ports and review versioned SQL migrations. Database-native constraints or locking can use parameterised SQL inside adapters where the query layer cannot express them clearly.

SQLite is convenient for local single-file prototypes, but a multi-instance container deployment would need a separate durable storage and concurrency model. A document store would make enforcing relational ownership and atomic inventory movements across records harder to inspect. Use disposable PostgreSQL for integration tests so database behaviour is exercised against the production engine.

## ORM alternatives

| Option | Benefit | Trade-off for Meal Manager |
| --- | --- | --- |
| Drizzle | Typed, SQL-oriented queries and explicit schema | Verify decimal mapping, locks, transactional retries and migration generation with the pinned versions. |
| Prisma | Generated client and a consistent schema and migration workflow | Inspect generated SQL and test the escape hatch for database-specific locks and pooler behaviour. |
| TypeORM | Entity mapping and familiar NestJS integration | Set clear domain boundaries around entity classes and review generated migrations and transaction-manager use. |
| Kysely or direct node-postgres | Explicit, reviewable SQL and straightforward control of transactions | Kysely adds typed query building. Direct SQL alone leaves more type mapping and migration plumbing to maintain. |

## Validation and consequences

Prove decimal precision, rollback after a partial failure, competing stock deductions, same-key replay and migration rehearsal before adopting the ORM. Test a pooled URL for runtime and a direct or appropriate session URL for release tools once a managed provider is authorised. Switch to Kysely or direct SQL if the proposed ORM obscures the invariants or complicates safe migrations. Keep hosted identity APIs, storage APIs and vendor-specific database SDKs outside the core and unnecessary for PostgreSQL access.
