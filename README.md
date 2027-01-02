# Meal Manager

Meal Manager helps a household plan a varied week of meals, share pantry stock and turn a menu into a shopping list. The first users are two adults in a family of four. They can revise individual dishes and record purchases or consumption in everyday language. Voice is the preferred input where the chosen conversational client can support it.

The Phase 2 backend serves a process liveness endpoint and an optional local MCP adapter for pantry stock. TypeScript, NestJS, GitHub and Codex Cloud are the approved baseline. See the decision records for the status of the other technical choices.

- [Product](docs/PRODUCT.md) defines the MVP and its acceptance criteria.
- [Architecture](docs/ARCHITECTURE.md) describes the proposed application and its data flows.
- [Roadmap](docs/ROADMAP.md) defines the delivery phases and their gates.
- [Progress](docs/PROGRESS.md) records completed work, open decisions and the next task.
- [Decision records](docs/adr/README.md) capture the rationale and status of each architectural decision.
- [Repository instructions](AGENTS.md) describe how to work here.

## Run locally

Use Node.js **24.24.0** (LTS) and its bundled npm **11.21.3**. The project pins both versions. If you use nvm, run `nvm install` and `nvm use` from the repository root.

```sh
npm ci
cp .env.example .env
npm run build
npm start
```

The service listens on `0.0.0.0` in its default health-only configuration. The local MCP trial binds the service to numeric loopback. Set `PORT` to an integer from 1 to 65535 (default 3000). `npm start` loads an optional `.env` file. Variables already set in the process take precedence. Invalid configuration stops startup before the HTTP listener opens.

```sh
curl -fsS http://localhost:3000/health
```

`GET /health` returns HTTP 200 with `{"status":"ok"}`. It checks process liveness. Startup and server failures are logged as JSON.

## Verify and build

```sh
npm run format:check
npm run lint
npm run typecheck
npm test
npm run build
```

Run `npm run format` to apply the formatter to the scaffold. Jest runs the compiled unit and HTTP end-to-end tests. The production build writes to `dist/`.

## Run the production container

```sh
docker build --tag meal-manager:local .
docker run --rm --publish 127.0.0.1:3000:3000 meal-manager:local
```

Use the same health check to verify the container. For a custom internal port, pass `--env PORT=<port>` and map the host port to that internal port. The runtime image ships compiled application code and production dependencies and runs as the unprivileged `node` user.

## Local PostgreSQL feasibility test

The persistence test uses PostgreSQL 17 in Docker Compose and runs through the internal pantry use case. The NestJS service starts independently when the optional MCP configuration is absent. Use the sample configuration with a disposable local database.

```sh
cp -n .env.example .env
docker compose up --build --detach --wait postgres
npm run build
npm run db:migrate
npm run test:integration
npm run test:migrations
npm run test:tls
```

Compose publishes PostgreSQL on loopback. Keep `NODE_ENV=development` in the local `.env` when using the sample plaintext URLs. If port 5432 is occupied, set `POSTGRES_PORT` and update the port in the three database URLs. The pantry adapter uses `DATABASE_URL`. The migration command uses `DATABASE_MIGRATION_URL`. The migration test uses a separate, initially empty database set by `DATABASE_UPGRADE_MIGRATION_URL`. For another upgrade rehearsal, start a fresh disposable Compose project or reset its test volume. `docker compose down` retains the local volume. Adding `--volumes` deletes its database contents.

The TLS suite also requires the OpenSSL command-line tool. Hosted and production connections require verified TLS. [PostgreSQL connection policy](docs/POSTGRESQL.md#connection-tls)

Use `npm run db:generate -- --name <description>` to generate SQL and schema snapshots. Review all generated changes before running them. See the [migration and recovery procedure](docs/POSTGRESQL.md) and the [approved persistence decision](docs/adr/0004-postgresql-and-data-access.md).

## Local MCP trial

The trial exposes stock reads, purchases and consumption via the official MCP SDK. It uses disposable actors from two households and the experimental rice, milk and eggs catalogue. Follow the [MCP walkthrough](docs/MCP.md) to seed the database, generate individual credentials, discover tools and verify a replay without external accounts. Run `npm run test:mcp` for the real SDK and PostgreSQL integration checks. The [hosted checklist](docs/MCP.md#phase-24-hosted-feasibility) covers the evidence still needed from Muse.
