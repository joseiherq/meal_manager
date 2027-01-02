# Local pantry MCP trial

Phase 2.3 uses the official TypeScript MCP SDK 1.32.3 and Zod 4.6.7. The stable SDK release works with the project's pinned Node.js and CommonJS build and provides both Streamable HTTP and the client used for verification. The local client negotiates MCP revision `2025-11-25`.

## Start a disposable trial

From the repository root, install the locked dependencies and run the local PostgreSQL setup. Use fresh stock fixtures for a walkthrough with predictable balances.

```sh
npm ci
cp -n .env.example .env
docker compose up --build --detach --wait postgres
npm run build
npm run db:migrate
docker compose exec -T -e PGPASSWORD=local-migrator postgres \
  psql -v ON_ERROR_STOP=1 -U meal_migrator -d meal_manager < db/local/mcp-fixtures.sql
(umask 077; set -C; node scripts/mcp-fixture-members.cjs > .env.mcp)
node --env-file=.env --env-file=.env.mcp dist/main.js
```

The server listens on `127.0.0.1:3000` with MCP enabled. Pick a different `PORT` in `.env` and set `MCP_URL` in the client shell to match if needed. The ignored `.env.mcp` stores three freshly generated credentials and stable actor IDs for the lifetime of the trial. Keep the file private and reuse it across server restarts while testing replay. Stop the app with Ctrl+C. For a dedicated disposable project, `docker compose down --volumes` removes the test database and its replay records.

`MCP_LOCAL_MEMBERS` is an array of server-managed records with `token` (64 hex characters from 32 random bytes), `actorId`, `householdId` and `access`. Actors and tokens are individually unique. Assign `write` for reads and eligible writes, `read` for reads only, or `none` to deny access. The server validates configuration on startup. A missing variable leaves the MCP route disabled. Requests carry the credential in `Authorization: Bearer …`. A non-browser local client sends no `Origin` header. The server requires a loopback Host, rejects any Origin, limits JSON bodies to 16 KiB, and caps each actor at 120 accepted POST attempts per minute. This trial uses stateless JSON POST responses, fresh SDK instances per request, and the PostgreSQL replay ledger across requests.

## Exercise it with the SDK client

In a second terminal at the repository root, run the client commands below. Each call creates a new MCP client and initialises it. The helper is included in the repository and requires no account.

```sh
as_member() {
  MCP_CLIENT_TOKEN=$(MCP_MEMBER_INDEX="$1" node --env-file=.env.mcp \
    -p 'JSON.parse(process.env.MCP_LOCAL_MEMBERS)[process.env.MCP_MEMBER_INDEX].token') \
    node scripts/mcp-client.cjs "${@:2}"
}

as_member 0 list
as_member 0 pantry_get_stock '{"ingredient":"rice"}'

purchase_id=$(node -p 'crypto.randomUUID()')
purchase=$(printf '{"ingredient":"rice","quantity":"1.25","unit":"kg","operationId":"%s"}' "$purchase_id")
as_member 0 pantry_add_stock "$purchase"
as_member 1 pantry_get_stock '{"ingredient":"rice"}'
as_member 2 pantry_get_stock '{"ingredient":"rice"}'

usage_id=$(node -p 'crypto.randomUUID()')
as_member 1 pantry_consume_stock "$(printf '{"ingredient":"rice","quantity":"250","unit":"g","operationId":"%s"}' "$usage_id")"
as_member 0 pantry_add_stock "$purchase"
as_member 0 pantry_get_stock '{"ingredient":"rice"}'
```

On fresh stock, the first two members share 1,250 g after the purchase and the third gets a null balance. The second member's consumption leaves 1,000 g. Replaying the purchase returns its original 1,250 g result and a fresh read still shows 1,000 g. To verify a rejected action, try consuming 2,000 g with a fresh UUID. The client prints `insufficient_stock` and exits with status 1. To inspect the database directly, use the local migration role.

```sh
docker compose exec -T -e PGPASSWORD=local-migrator postgres \
  psql -U meal_migrator -d meal_manager \
  -c 'SELECT household_id, actor_id, operation_id, execution_path FROM pantry.operations;'
```

## Tool contract

| Tool | Purpose |
| --- | --- |
| `pantry_get_stock` | Read a fixture ingredient in the caller's household. A null balance indicates there is no stock record for the ingredient. |
| `pantry_add_stock` | Record an explicit purchase or addition of one ingredient. |
| `pantry_consume_stock` | Record explicit use of one ingredient. Insufficient stock asks the client to clarify. |

The trial catalogue consists of `rice` (`g`, `kg`), `milk` (`ml`, `l`) and `eggs` (`each`). Exact names resolve to seeded IDs. The client must clarify ambiguous names, quantities or units before calling a write. The trial accepts decimal strings with a dot separator, and whole counts for eggs. Reads and committed results return decimal strings in canonical units. PostgreSQL retains the Phase 2.2 precision and invariants.

The provisional direct-execution limit is 5,000 g, 5,000 ml or 30 items per action. Above this, the application returns `confirmation_required` without writing. The trial offers no confirmation, catalogue management or destructive tools. An explicitly requested correction can use the opposite movement as a separate action, subject to normal checks and available stock. The ledger records the direct execution path, actor, household and operation ID in the same transaction as the balance and movement.

The client allocates and retains a UUID **before** sending a user action. A fresh action gets a fresh UUID. On timeout, disconnect or an unknown outcome, retry the same action with the same actor, UUID and payload. The JSON-RPC request ID belongs to one connection's protocol traffic and may change or repeat across requests. The pantry ledger keys by household, actor and operation UUID and compares canonical payloads. A committed replay returns the original result, while reusing its key for different arguments returns `operation_conflict`. Rejections that roll back leave no committed claim. If a conversational client loses the UUID, it should reconcile before sending a fresh mutation. A balance read alone may be inconclusive if other household updates have occurred.

Run `npm run test:mcp` against the migrated disposable Compose database for the SDK-to-PostgreSQL check, including a lost response and retry with a different JSON-RPC ID. Run `npm run test:tls -- meal-manager:local` after building the image and application to exercise the production image against a separate disposable PostgreSQL instance with verified TLS.

## Phase 2.4 hosted feasibility

The local experiment proves SDK interoperation and application behaviour with PostgreSQL. The [approved gate](adr/0007-conversational-feasibility-gate.md#acceptance-and-evidence) still requires the actual Muse mobile client. Obtain separate owner authorisation before provisioning, contracting or using trial credentials.

| Verify in the hosted trial | Risk and mitigation |
| --- | --- |
| Muse transport, protocol versions and tool discovery | Verify that actual mobile versions support Streamable HTTP, JSON POST responses and the negotiated protocol revision. Check the treatment of a 405 for standalone GET and whether Muse requires sessions or SSE. Add those at the MCP adapter only if client evidence requires them. |
| HTTPS remote access and OAuth | The local loopback Bearer challenge uses preconfigured secrets. For an authenticated remote MCP integration, evaluate the MCP HTTP authorisation profile, including HTTPS, OAuth 2.1, Protected Resource Metadata and authorisation-server discovery, compatible client registration, PKCE where applicable, audience, scopes and token lifecycle. Verify what Muse can configure and whether it can consume that discovery flow. If it requires OAuth, evaluate an explicitly authorised compatible provider and replace the local identity adapter. |
| Individual adults and shared household | Test individual enrolment and revocation, stable actor identity, server-side membership and the same pantry from both accounts. Verify unauthorised and other-household paths with the actual client. |
| Public endpoint and managed PostgreSQL | Verify HTTPS routing, exact trusted origins and hosts, credential handling, certificate and hostname verification, runtime pooler and migration endpoints and role permissions. The production image test covers a disposable database with a test CA. |
| Interrupted writes | Check whether Muse retains an action UUID and payload across retries, reconnects and app restarts. Simulate a response lost after commit. If the client cannot preserve action identity, evaluate a client-side action store or adapter-supported reconciliation before enabling automatic conversational writes. |
| Voice, warm and cold latency, timeouts | Test real text and spoken pantry changes on mobile. Measure first feedback and completion, host and database wake-up, observed client time limits and both adults' feedback. |
| Costs and dependencies | Measure hosting, PostgreSQL, model, voice/transcription, messaging and any identity costs. Record quota and recurring costs against the €0/month target. Obtain separate approval for paid services. |

Keep [ADR 0005](adr/0005-conversational-integration.md) Proposed pending that evidence. Telegram remains the fallback if Muse fails the gate. The pantry use cases and transaction semantics are shared by either adapter.

[MCP transport specification](https://modelcontextprotocol.io/specification/2025-11-25/basic/transports) · [MCP HTTP authorisation specification](https://modelcontextprotocol.io/specification/2025-11-25/basic/authorization)
