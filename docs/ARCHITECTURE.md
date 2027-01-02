# Architecture proposal

Meal Manager uses a single NestJS process, a standard Docker image and one PostgreSQL database for the first household. The [approved baseline](adr/0002-approved-technology-baseline.md) fixes the language, framework and development platform. Jest and npm are approved, as are PostgreSQL, Drizzle ORM and node-postgres under the [persistence decision](adr/0004-postgresql-and-data-access.md). The application shape and conversational transport remain proposals in the [decision records](adr/README.md).

## Modules and dependencies

| Module | Owns | Public boundary |
| --- | --- | --- |
| Households | Adult accounts, membership and identity bindings | Resolve an authenticated actor to household membership and authorise actions. |
| Meal Planning | Calendar, five slots per day, recipes and ingredient requirements used by saved menus | Generate a draft, replace a slot at an expected menu version and return servings and ingredient requirements. |
| Pantry | Ingredients, units, balances and stock movements | Read stock and atomically record purchases, consumption or corrections. |
| Shopping | Shopping-list calculation | Derive the outstanding ingredients from the selected menu and a stock snapshot. Regeneration produces a fresh view. |

Each module keeps business rules in TypeScript domain types and use cases. Application services express their dependencies through ports for repositories, transactions, identity and meal suggestions. NestJS modules compose implementations at the edges. HTTP/MCP and Telegram adapters validate incoming data, resolve identity and call the same application ports. Modules call published use cases or queries and keep ORM entities and tables private to the data adapters. The same ingredient identifier and unit contract is used when aggregating requirements across modules. [Architecture decision](adr/0003-modular-hexagonal-backend.md)

A suggestion provider can propose menus or parse natural language. Treat its output as input to validate against typed commands. Prompt content and generated text never confer permissions. The application layer applies the [approved risk policy](adr/0008-risk-based-conversational-execution.md) to typed requests using the current state. Execute eligible commands directly, return a clarification without persisting a mutation when facts are unresolved, or create a short-lived pending action when confirmation is required. Bind pending actions to the actor, household and exact payload. Revalidate permission and relevant data before committing either path. Apply corrections or reversals as new authorised operations, using compensating stock movements or a version-checked menu update as applicable. [Conversation proposal](adr/0005-conversational-integration.md)

### Phase 2.1 scaffold

The root NestJS module composes the liveness controller in `src/http/`. The bootstrap validates the process port in `src/config/` and registers a global HTTP exception filter. Liveness returns a fixed response and has no application or outgoing dependency. Add domain code, use cases and ports when a vertical slice needs them.

The HTTP boundary sends generic error messages and emits JSON events for startup and server errors. Error events exclude request paths, bodies, headers, raw exception messages and stacks. Shutdown hooks handle process termination. The container runs as an unprivileged user.

### Phase 2.2 persistence evaluation

The internal composition starts at `openPantryPersistence`, which provides the `Pantry` use case and a close function. The use case accepts a trusted household and actor scope, normalises stock changes and calls its persistence port. The Drizzle adapter owns SQL, locks and the transaction. The liveness endpoint keeps its process-only dependency. The MCP adapter supplies that scope from server-controlled membership.

### Phase 2.3 local MCP adapter

NestJS composes the optional `/mcp` controller, a replaceable identity provider and one PostgreSQL pantry pool. Each POST authenticates the bearer and resolves its household and permissions before allocating a request-scoped SDK server and a stateless Streamable HTTP transport. The SDK handles bounded body parsing, protocol negotiation, discovery and JSON responses. Local binding, Host and Origin checks apply before dispatch. The SDK transport closes after the response, and Nest closes the shared pool on shutdown.

Tool handlers map the trial catalogue and strict schemas to the existing pantry application. The use case applies the provisional single-action limit to canonical quantities. A write uses the existing atomic stock transaction and records its direct execution path alongside the operation outcome. This audit column is nullable for prior and internal operations. The tool result describes a correction as a new, authorised movement. [Trial contract and hosted checks](MCP.md) [Persistence evaluation](adr/0004-postgresql-and-data-access.md)

## Data and invariants

- **Household scope.** Resolve the household from verified membership before executing a use case. Scope reads and writes by household ID. Include it in unique constraints and cross-record foreign keys where relationships must remain inside a household. Grant the runtime role only the access it needs. Keep migration authority in a separate role. Test access against at least two households.
- **Quantities.** Use decimal arithmetic in the domain and exact PostgreSQL numeric columns. Normalise mass to grams, volume to millilitres and count to the ingredient's count unit. Set explicit precision and input bounds during the persistence spike. Convert only between compatible units using explicit factors. Ask for clarification when cases such as packs or mass-to-volume depend on an ingredient-specific factor. Reject non-positive movement quantities and enforce non-negative balances.
- **Stock mutations.** Record balance changes and movement entries in one database transaction. Lock affected balance rows in ingredient order, with a unique household-and-ingredient key and an atomic insert or upsert for new balances. Validate available stock after acquiring locks, then commit all changes or roll back. Add database constraints as a backstop. Retry expected transient transaction conflicts a bounded number of times.
- **Idempotency and concurrent edits.** Claim an operation key under a unique household, actor and operation scope in the same transaction. Bind it to the canonical payload and stored outcome. Return the original committed result for the same key and payload, and reject key reuse with a different payload. Concurrent slot edits use an expected menu version so a stale request cannot silently replace a newer choice. Set retention for replay records alongside the chosen adapter's retry window.
- **Derived shopping lists.** Fetch the selected menu version and stock in a consistent read, aggregate compatible units and clamp each outstanding quantity at zero. Show unresolved quantities and report the input versions or calculation time in the result. A generated list does not reserve stock.

[Persistence decision and ORM trade-offs](adr/0004-postgresql-and-data-access.md)

## Trust boundaries and operations

Set up adults through invitation or administrative enrolment in the MVP. Validate client credentials at the adapter and look up household membership server-side. Choose a standard token flow compatible with the verified client. For Telegram, verify webhook delivery and map the platform identity to an explicitly linked adult account. Limit request size and rate, verify TLS for hosted traffic, and use scoped secrets supplied by the runtime. Use structured logs with correlation IDs, timings, operation outcomes and sanitised errors. Exclude credentials, speech and free-text household input. Audit all committed conversational mutations with the actor, household, operation ID and execution path. Link any correction to its original mutation when applicable, without retaining raw conversation. Track first-interaction and dependency latency, failed/retried mutations, restore health and spending exposure.

Build and run the same Docker image across candidate hosts. Keep state in PostgreSQL and use a separate migration step against the target database. Review SQL migrations and rehearsal results before release. Deploy backwards-compatible schema changes first where necessary, and assess application rollback and data recovery separately. Use the availability, backup and cost checks in the [infrastructure decision](adr/0001-zero-cost-family-infrastructure.md).

## Verification and delivery

Use domain unit tests for quantity rules, deductions and list calculation. Run application tests with fake adapters for permissions and use-case branching. Use disposable real PostgreSQL for migrations, transaction contention, tenant isolation and replay. Use adapter and end-to-end checks for client authentication, direct writes, clarification without writes, risk-triggered confirmation, retries and end-user timing. Run the [hosted feasibility test](adr/0007-conversational-feasibility-gate.md) before the MVP. [Tooling decision](adr/0006-testing-and-package-management.md)

The workflow checks a locked install, formatting, lint, types, unit and HTTP end-to-end tests, disposable PostgreSQL integration and migration rehearsals, SDK client integration against PostgreSQL, and a production container smoke test with verified PostgreSQL TLS. It runs on pull requests to `main` and pushes to `main` with read-only repository permissions. Approved releases may reuse a checked image by digest. Keep deployment and migrations behind an explicitly authorised release step. The [roadmap](ROADMAP.md) defines when to add these capabilities.

Keep these boundaries in one process while it serves the first family. Add queues or separate services when measured limits or a requirement for durable asynchronous work justify the operating cost.
