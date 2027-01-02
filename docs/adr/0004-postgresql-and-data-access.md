# ADR 0004 — PostgreSQL and data access

**Status** — Approved

## Context

Shared stock needs exact decimal arithmetic, atomic multi-ingredient updates, unique replay keys and checked relationships across household records. The migration path should survive a change of managed provider. [Data invariants](../ARCHITECTURE.md#data-and-invariants) · [Provider comparison](0001-zero-cost-family-infrastructure.md)

## Decision

Use PostgreSQL and **Drizzle ORM with the node-postgres driver**. The project owner approved this stack after reviewing [the Phase 2.2 pull request](https://github.com/joseiherq/meal_manager/pull/4) and its evidence for concurrency, transactions and idempotency. PostgreSQL supports the required transactions, row locks, constraints and numeric types and is available from the two managed candidates. Drizzle's SQL-oriented API keeps locks, joins and generated SQL visible and offers typed schema definitions. Keep repositories behind application ports and review versioned SQL migrations. Database-native constraints or locking can use parameterised SQL inside adapters where the query layer cannot express them clearly.

SQLite is convenient for local single-file prototypes, but a multi-instance container deployment would need a separate durable storage and concurrency model. A document store would make enforcing relational ownership and atomic inventory movements across records harder to inspect. Use disposable PostgreSQL for integration tests so database behaviour is exercised against the production engine.

## ORM alternatives

| Option | Benefit | Trade-off for Meal Manager |
| --- | --- | --- |
| Drizzle | Typed, SQL-oriented queries and explicit schema | Verify decimal mapping, locks, transactional retries and migration generation with the pinned versions. |
| Prisma | Generated client and a consistent schema and migration workflow | Inspect generated SQL and test the escape hatch for database-specific locks and pooler behaviour. |
| TypeORM | Entity mapping and familiar NestJS integration | Set clear domain boundaries around entity classes and review generated migrations and transaction-manager use. |
| Kysely or direct node-postgres | Explicit, reviewable SQL and straightforward control of transactions | Kysely adds typed query building. Direct SQL alone leaves more type mapping and migration plumbing to maintain. |

## Validation and consequences

The local evaluation verified decimal precision, rollback after a partial failure, competing stock deductions, same-key replay and migrations. Provider selection and authorisation are tracked in [ADR 0001](0001-zero-cost-family-infrastructure.md). After authorisation, verify certificate trust and hostname matching on the hosted endpoints, runtime pooler behaviour, session preservation for migrations and provider-specific runtime and migration permissions. The model and schema choices in the evaluation remain experimental. Keep hosted identity APIs, storage APIs and vendor-specific database SDKs outside the core and unnecessary for PostgreSQL access.

## Phase 2.2 evaluation

The spike uses Drizzle ORM 0.45.4, Drizzle Kit 0.31.11 and node-postgres 8.23.1. The [verification record](../PROGRESS.md#phase-22-checks) reports the outcomes on real PostgreSQL 17.10. The adapter exposes a scoped balance query and a single atomic mutation through its application port. The database and ORM types stay inside infrastructure.

| Criterion | Observation |
| --- | --- |
| Decimal mapping | node-postgres and Drizzle return PostgreSQL `numeric` as decimal strings. The use case parses quantities into bigint millionths of a canonical unit and returns canonical decimal strings. PostgreSQL constrains exact values to at most 12 integer digits and six fractional digits, up to 999999999999.999999. The schema uses unconstrained `numeric` with checks so excessive precision is rejected instead of rounded by a column typmod. |
| Units | The spike normalises kg to g and L to mL with a factor of 1,000. Its wire tokens are `kg`, `g`, `l`, `ml` and `each`. Movements must be positive and `each` uses whole counts. It rejects incompatible units and quantities that cannot be represented exactly at the chosen scale. The ingredient's canonical unit is checked by foreign keys. Pack sizes, fractional counts and ingredient-specific conversions require product decisions. |
| Atomicity and locking | The adapter claims the replay key and processes unique ingredients in ascending UUID order inside a `READ COMMITTED` transaction. An insert with conflict handling creates a missing balance safely. The adapter selects each balance `FOR UPDATE` and checks stock while holding the lock. A failure rolls back the claim, any new balances, previous updates and movements. PostgreSQL serialization or deadlock aborts allow up to three total attempts. Other errors surface to the caller. |
| Replay | The unique key comprises household, actor and operation ID for this stock action. The persisted payload uses sorted ingredients, direction and canonical units and quantities. A competing claim waits for the winner, then reads its committed outcome. A different payload conflicts. A failed operation leaves no committed claim and can be retried. |
| Household isolation | The port and all stock queries and writes carry household scope. Movements reference the household in both their operation and balance foreign keys. The runtime role serves all households, so the trusted application scope and future membership check are security boundaries. Database row-level security was outside the spike. |
| Migration tooling | Drizzle Kit generated the schema, constraints and snapshots. Explicit SQL grants and a session advisory lock cover role separation and concurrent migration runners. SQL and snapshots are reviewable. The [migration procedure](../POSTGRESQL.md) records rollback and restore handling and the requirements for a session connection. |
| TypeScript and portability | The locked Drizzle declarations reference unrelated optional drivers and raise declaration errors under the existing CommonJS TypeScript setup. `skipLibCheck` leaves strict checks on repository source and calls into dependencies. Local tests use standard PostgreSQL and node-postgres. The hosted provider, its role permissions and pooler behaviour remain unverified. |
| TLS review | The follow-up exercised Node certificate chain and server identity verification through node-postgres against disposable PostgreSQL. Plaintext is limited to numeric loopback in explicit development or test environments. See the [PostgreSQL connection policy](../POSTGRESQL.md#connection-tls). |

The reusable pieces are the persistence boundary, decimal conversion and checks, scoped locking, atomic ledger and replay pattern, and reviewed migration workflow. Test-only choices include fixture setup, the minimal household and shared catalogue records, the provisional scale and unit set, and UUID actor scope without a membership model. Confirm those choices, audit requirements and replay retention before adopting a product schema.

Drizzle expressed the tested locks, upsert, transaction and mappings directly. Kysely or direct node-postgres remain alternatives if future provider rehearsals expose migration or query limitations. Prisma and TypeORM would require separate evidence on the same SQL controls.
