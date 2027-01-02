import { Pool } from "pg";
import type { PoolConfig } from "pg";

type DatabaseVariable =
  "DATABASE_URL" | "DATABASE_MIGRATION_URL" | "DATABASE_UPGRADE_MIGRATION_URL";

export function readPostgresConfig(
  environment: NodeJS.ProcessEnv,
  variable: DatabaseVariable,
): PoolConfig {
  try {
    const url = new URL(environment[variable] ?? "");
    const user = decodeURIComponent(url.username);
    const password = decodeURIComponent(url.password);
    const database = decodeURIComponent(url.pathname.slice(1));
    const host = url.hostname.replace(/^\[|\]$/g, "");
    const sslMode = url.searchParams.get("sslmode") ?? "verify-full";
    if (
      !["postgres:", "postgresql:"].includes(url.protocol) ||
      !host ||
      !user ||
      !password ||
      !database ||
      database.includes("/") ||
      [user, password, database].some((value) => value.includes("\0")) ||
      url.hash ||
      [...url.searchParams.keys()].some((key) => key !== "sslmode") ||
      url.searchParams.getAll("sslmode").length > 1 ||
      !["disable", "verify-full"].includes(sslMode) ||
      (url.port && (Number(url.port) < 1 || Number(url.port) > 65535))
    ) {
      throw new Error();
    }

    if (
      sslMode === "disable" &&
      (!["development", "test"].includes(environment.NODE_ENV ?? "") ||
        !["127.0.0.1", "::1"].includes(host))
    ) {
      throw new Error();
    }

    return {
      host,
      port: url.port ? Number(url.port) : 5432,
      user,
      password,
      database,
      ssl: sslMode === "disable" ? false : { rejectUnauthorized: true },
      max: variable === "DATABASE_URL" ? 5 : 1,
      connectionTimeoutMillis: 5_000,
      idleTimeoutMillis: 30_000,
    };
  } catch {
    throw new Error(
      `${variable} must be a PostgreSQL URL with explicit credentials and a database, using sslmode=verify-full (disable is only allowed on numeric loopback in development or test)`,
    );
  }
}

export function openPostgresPool(
  environment: NodeJS.ProcessEnv,
  variable: DatabaseVariable,
): Pool {
  const pool = new Pool(readPostgresConfig(environment, variable));
  pool.on("error", () => {
    console.error(JSON.stringify({ event: "idle_postgres_connection_failed" }));
  });
  return pool;
}
