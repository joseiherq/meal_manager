# PostgreSQL migrations and recovery

## Local environment

The [local procedure](../README.md#local-postgresql-feasibility-test) uses the official PostgreSQL 17.10 Debian image pinned by digest. PostgreSQL 17 is a supported major with upstream support through November 2029. It supports the required numeric, row locking and foreign-key features and leaves several years for security maintenance. Update the patch tag and digest together. Any future host must be checked for a compatible major and connection mode.

The local image initialises `meal_migrator` and `meal_runtime` with disposable credentials. The migration role owns the database and application objects. The runtime role can read the shared ingredient catalogue, read and change household-scoped balances and operation outcomes, and append movements. It cannot change the schema, edit the catalogue, access migration history or delete ledger rows. The Compose administrator is used to bootstrap the local database. Application code and its tests exercise normal reads and writes with the runtime role. The integration harness uses the migration role to load and inspect synthetic fixtures.

The runtime and migration commands read their own PostgreSQL URLs. Supply a host, user, password and database explicitly. Percent-encode reserved characters in credentials. The runtime pool has at most five connections. The migration command has one connection. Both use a five-second connection acquisition timeout and a 30-second idle timeout. The calling process closes its pool on shutdown.

## Connection TLS

Both the runtime and migration connection paths default to `sslmode=verify-full`. node-postgres enables Node's standard TLS verification with `rejectUnauthorized: true`, passes the configured host to Node, and uses the DNS name for SNI. Node verifies the certificate chain against its trust store and checks the configured DNS name or IP address against the certificate. If an authorised provider uses a private CA, add its trusted CA to the Node process at startup with `NODE_EXTRA_CA_CERTS` and keep `verify-full` enabled.

The disposable Compose configuration sets `NODE_ENV=development` and explicitly uses `sslmode=disable` with `127.0.0.1`. The loader accepts plaintext only with `NODE_ENV=development` or `test` and the literal loopback address `127.0.0.1` or `::1`. All other configurations require verified TLS, including when `NODE_ENV` is unset. Run hosted processes and migrations with `NODE_ENV=production`.

Run `npm run test:tls` with Docker and OpenSSL to start a separate disposable PostgreSQL instance. The test generates a private root, an intermediate and a server certificate for `localhost`. It verifies an encrypted connection when the client trusts the root and accepts the intermediate sent by PostgreSQL. It checks rejection of an untrusted chain and rejection of the trusted certificate when connecting to the IP address, which the certificate does not cover. The fixture removes the container, test database and temporary certificates. Pass a built application image as the argument to also verify an MCP discovery and write from that image with the same trusted CA and runtime role.

The local tests verify the driver and Node TLS behaviour. An authorised hosted rehearsal still needs to verify the actual trust chain and endpoint names, TLS on the runtime pooler and migration endpoint, session preservation for migrations and the configured role permissions.

## Applying migrations

1. Change the private Drizzle schema and run `npm run db:generate -- --name <description>`. Review and commit the SQL, journal and snapshots together. Keep applied migrations immutable. Add a new migration to correct an earlier one.
2. Rehearse on an empty database with `npm run build` and `npm run db:migrate`. Run the migration integration suite with a separate empty disposable upgrade database. The suite applies the first committed migration and inserts exact stock data, then seeds a replay result at the pre-MCP revision. It applies the pending migration and reruns the migrator to verify history and data preservation.
3. For an authorised release, provision a dedicated migration role with ownership of the application objects and a separate `meal_runtime` role before applying SQL. Point `DATABASE_MIGRATION_URL` at a direct or session-preserving connection. Run the command from the matching repository checkout or release bundle with `dist/`, runtime dependencies and `db/migrations/`. Run migrations explicitly before deploying code that needs the new schema, and prefer backward-compatible changes when both application versions may run.
4. The runner takes a PostgreSQL advisory lock on its migration session before Drizzle reads the migration ledger. Competing runners wait up to ten seconds for locks. Drizzle applies the pending DDL and records migration history in a transaction. The Node process startup path does not run schema changes.

## Recovering from a failed migration

Review the reported failure and PostgreSQL diagnostics. Pending DDL and its history rows roll back together on transaction failure. The empty migration ledger and its schema may already exist, because Drizzle prepares them before that transaction. Verify the migration history and schema, resolve the underlying problem and rerun the release migration. Track the release commit alongside the applied history, since the current migrator uses ordering and does not reject edited applied files.

For a migration that committed, first assess whether the previous application image works with the new schema. Use a reviewed forward correction where data can be retained. Before an irreversible change, take an independent backup and rehearse a restore into a separate database. If recovery requires a point-in-time restore, pause writes, verify balances, movements and replay records in the restored copy, and account for operations accepted after the recovery point before resuming traffic. Backup and restore timings remain part of the future hosted pilot.
