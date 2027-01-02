# Progress

## Current state

Phase 1 was merged in [pull request #2](https://github.com/joseiherq/meal_manager/pull/2). Phase 2.1 added the NestJS scaffold in [pull request #3](https://github.com/joseiherq/meal_manager/pull/3). The owner approved npm and Jest after reviewing Phase 2.1. Phase 2.2 added the local persistence evaluation, with an internal stock use case and disposable data. The owner approved PostgreSQL, Drizzle ORM and node-postgres after reviewing [pull request #4](https://github.com/joseiherq/meal_manager/pull/4). The schema choices remain experimental and the hosting provider decision remains open.

The approved baseline is TypeScript, NestJS, GitHub and Codex Cloud. The project owner also approved the [Phase 2 hosted feasibility gate](adr/0007-conversational-feasibility-gate.md) and [risk-based conversational execution](adr/0008-risk-based-conversational-execution.md). See the [decision register](adr/README.md) for proposals awaiting review.

Phase 2.3 adds a local Streamable HTTP MCP adapter for pantry reads, purchases and consumption. It uses the official SDK, individual test credentials and PostgreSQL. [Local walkthrough and hosted checklist](MCP.md)

## Open decisions and blockers

| Item | Evidence or decision needed |
| --- | --- |
| Conversational client | In Phase 2, test mobile Muse against cloud-hosted NestJS and PostgreSQL with two authenticated adults sharing a pantry. Record MCP reads and writes, voice, observed costs and response timings. If Muse fails, validate Telegram before starting Phase 3. |
| First interaction | Measure host and database wake-up through the chosen client and obtain both adults' feedback. User acceptance of a long first request remains unresolved. |
| Hosting and cost | Recheck current plans, eligible regions, suspension, quotas and overage behaviour. Confirm the full recurring cost of any external model, transcription, messaging, identity or backup dependency before approving them. |
| Persistence | Verify the provider certificate chain and endpoint identities, runtime pooler behaviour, migration session preservation and role permissions in an authorised hosted trial. |
| Recovery | Identify an independent backup location and approved runner, then agree acceptable loss and recovery times and verify a restore before the hosted pilot. |

## Next action

Request separate owner approval for the [hosted feasibility test](adr/0007-conversational-feasibility-gate.md) before provisioning, contracting or using trial credentials. Phase 3 remains gated on a validated conversational client.

## Phase 2.3 checks

| Acceptance criterion | Result |
| --- | --- |
| SDK and transport | The pinned SDK 1.32.3 client negotiated `2025-11-25` and discovered the three tools with strict schemas. A separate initialisation accepted revision `2025-03-26`. MCP tests exercised body limits, malformed requests, unsupported headers and methods, local Host and Origin checks, and shutdown. |
| Identity and stock | Two individually authenticated adults shared an exact PostgreSQL balance. A third had independent stock. Missing and invalid credentials, denied membership, read-only writes and spoofed scope were rejected. |
| Safe execution | Invalid units, ingredients and quantities, insufficient stock and out-of-scope changes had no persistent effect. Successful direct changes recorded actor, household, operation ID and execution path. The provisional limits are 5 kg, 5 l or 30 items per action. |
| Retry and contention | A dropped response after commit replayed the stored result with a different JSON-RPC ID and applied no second change. Conflicting arguments were rejected. Concurrent duplicate purchases applied once and competing deductions preserved a non-negative balance. |
| Locked verification | Node.js 24.24.0 and npm 11.21.3 passed locked install, formatting, lint, type checks, compilation, 27 existing unit and HTTP tests, 13 PostgreSQL pantry tests, 7 SDK integration tests and 1 migration rehearsal. Drizzle generation found no schema drift. The production dependency audit reported zero findings. |
| Manual walkthrough | The repository SDK client discovered tools, showed shared stock and isolation, recorded a purchase and consumption, and replayed the purchase without changing the current balance. |
| Container and TLS | All three certificate checks passed locally and in CI. The production image built from the committed Dockerfile, discovered all three tools, persisted a write over verified PostgreSQL TLS and exited cleanly on SIGTERM in GitHub Actions. Cloud built the image with a temporary Dockerfile that mounted the proxy CA and combined build steps to save disk space. The Cloud disk limit prevented running both containers there. [CI run](https://github.com/joseiherq/meal_manager/actions/runs/53229144197) |

The local identity mechanism and SDK replay test are evidence for the adapter only. The real Muse authentication flow, public HTTPS, managed database, client action identity after interruptions, voice, latencies, timeouts and costs still need the authorised mobile trial. [Phase 2.4 checklist](MCP.md#phase-24-hosted-feasibility)

## Phase 2.2 checks

The database checks use the digest-pinned PostgreSQL 17.10 Compose image, isolated runtime and migration credentials, and disposable fixtures.

| Acceptance criterion | Result |
| --- | --- |
| Local infrastructure | The Compose database initialised and accepted both role-specific connections. Configuration tests verified URL validation, sanitised errors, TLS mode and pool limits. Integration tests verified the runtime role's restricted privileges. |
| Persistence boundary | The internal pantry query and mutation use the application port. The Drizzle adapter owns SQL types and transactions. The HTTP end-to-end suite still exercises process liveness. |
| Persistence after reconnect | A stock update and its movement survived closing the application pool and opening a new pool. |
| Decimal quantities and units | The tests verified exact fractional mass and volume, the smallest supported movement, the upper bound, overflow, unit compatibility, whole counts and SQL constraints. |
| Concurrent deductions and first insert | Two deductions of seven from ten left three with one rejection. Two affordable deductions both committed, leaving zero. Two first additions produced one balance and two movements. PostgreSQL lock waits confirmed both clients overlapped in these tests. |
| Atomicity and retry | Failure after an earlier ingredient write rolled back the first update, movement, new balance row and replay claim. A database-injected serialization abort retried and produced one committed effect. |
| Idempotency | Overlapping equivalent requests produced one committed movement and returned the same outcome. Later replay returned the stored outcome after the balance changed. Key reuse with a different payload failed. |
| Household isolation | The same actor and operation ID could be used in two households with separate balances. Reads and writes stayed within their scopes. SQL rejected cross-household links to stock and operation rows. |
| Migration rehearsal | The CLI created the schema in an empty database. The upgrade test migrated from the first revision with seeded stock, verified the pending revision, and reapplied the full bundle without changing the saved quantity or duplicating history rows. |
| Repository checks | `npm ci`, format, lint, type checks and production compilation passed. Jest passed 23 unit and HTTP end-to-end cases, 13 PostgreSQL pantry cases and one migration rehearsal. Drizzle Kit reported no schema changes after generation. `actionlint` and 57 local documentation links passed. |
| Docker | The local production image ran as a non-root user, returned the liveness response and exited cleanly on SIGTERM. Cloud required a temporary build file to mount its proxy CA for the npm steps. TLS verification remained enabled. GitHub Actions uses the committed Dockerfile. |

The production dependency audit reported zero findings. The full audit reported 22 moderate findings across the development-only Jest and Drizzle Kit trees. Drizzle Kit pulls an older esbuild via its deprecated loader. Only migration generation runs that tooling, and the production image excludes it.

## Phase 2.2 TLS review

`npm run test:tls` passed three cases against disposable PostgreSQL 17.10. Node accepted an encrypted connection for `localhost` with a trusted root and the server-supplied intermediate. It rejected the chain without the trusted root and rejected the same certificate for `127.0.0.1`, which was absent from the certificate. The connection uses node-postgres and Node's standard trust and identity checks. GitHub Actions runs the same fixture.

URL tests also passed for runtime and migration connections. `sslmode=disable` is limited to explicit development or test environments on literal loopback addresses. The regression pass included 27 unit and HTTP end-to-end cases, 13 pantry integration cases and the migration rehearsal. The locked install, formatting, lint, type checks, compilation and workflow lint passed. The [connection policy](POSTGRESQL.md#connection-tls) documents hosted TLS, pooler and permissions checks still pending.

## Phase 2.1 checks

| Check | Result |
| --- | --- |
| Locked installation | `npm ci` passed with Node.js 24.24.0 LTS and npm 11.21.3. |
| Format, lint and strict types | `npm run format:check`, `npm run lint` and `npm run typecheck` passed. |
| Tests | `npm test` passed 12 unit cases and two HTTP end-to-end cases. |
| Production build and health | `npm run build` passed. The compiled service returned HTTP 200 and `{"status":"ok"}`. Invalid `PORT` stopped startup with a sanitised JSON error. |
| Docker | The production image built and ran as UID 1000 and served the liveness response. It shut down on SIGTERM. The default local build hit the Cloud proxy's certificate trust error. A temporary copy of the Dockerfile mounted the Cloud CA for the two npm install steps. TLS verification stayed enabled. |
| GitHub Actions | `actionlint` passed for the workflow. The hosted check runs on the pull request. |
| Scope and configuration | The diff contains the scaffold and its delivery files. The liveness route has no business or external dependency. The example environment file contains only a port and local environment files are ignored. |

`npm audit --omit=dev` reported zero vulnerabilities. The full audit reported 18 moderate findings in the Jest development dependency tree, stemming from `glob` and `minimatch`. npm also reported deprecated `glob` releases and an unapproved install script for Jest's file watcher. The locked install and both test suites passed without approving that script. Track patched Jest dependencies before adopting the tooling baseline.


## Phase 1 checks

Reviewed the foundations against the original brief and infrastructure addendum. Checked 20 Markdown files, 80 local links, five Skill definitions and eight ADR statuses. Verified the documented Phase 2 acceptance criteria and conversational execution controls against the owner-approved revisions. Checked the diff for whitespace errors and confirmed that the Python implementation and tests are removed. All seven historical prototype tests passed when rerun from the original commit in a temporary directory. Hosted interface checks are pending Phase 2. No client compatibility, latency or cost results have been recorded yet.
