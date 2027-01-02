import { readPostgresConfig } from "../../src/database/postgres";

test("decodes credentials and selects bounded role-specific pools", () => {
  expect(
    readPostgresConfig(
      {
        NODE_ENV: "development",
        DATABASE_URL:
          "postgresql://test:p%40ss@[::1]:5433/meal_manager?sslmode=disable",
      },
      "DATABASE_URL",
    ),
  ).toMatchObject({
    host: "::1",
    port: 5433,
    user: "test",
    password: "p@ss",
    database: "meal_manager",
    ssl: false,
    max: 5,
    connectionTimeoutMillis: 5000,
    idleTimeoutMillis: 30000,
  });
  expect(
    readPostgresConfig(
      {
        NODE_ENV: "production",
        DATABASE_MIGRATION_URL:
          "postgres://migration:example@postgres.local/meal_manager",
      },
      "DATABASE_MIGRATION_URL",
    ),
  ).toMatchObject({
    port: 5432,
    ssl: { rejectUnauthorized: true },
    max: 1,
  });
});

test.each([
  undefined,
  "http://user:example@localhost/meal_manager",
  "postgresql://user:example@localhost",
  "postgresql://user@localhost/meal_manager",
  "postgresql://user:example@localhost:0/meal_manager",
  "postgresql://user:example@localhost/meal_manager?sslmode=require",
  "postgresql://user:example@localhost/meal_manager?sslmode=verify-full&sslmode=disable",
  "postgresql://user:example@localhost/meal_manager?options=unexpected",
])("rejects invalid URLs with a sanitised error", (value) => {
  expect(() =>
    readPostgresConfig({ DATABASE_URL: value }, "DATABASE_URL"),
  ).toThrow(
    "DATABASE_URL must be a PostgreSQL URL with explicit credentials and a database, using sslmode=verify-full (disable is only allowed on numeric loopback in development or test)",
  );
});

test.each([
  ["production", "127.0.0.1"],
  [undefined, "127.0.0.1"],
  ["development", "db.example.test"],
  ["test", "localhost"],
])("rejects plaintext PostgreSQL in %s at %s", (nodeEnv, host) => {
  const url = `postgresql://test:example@${host}/meal_manager?sslmode=disable`;
  const environment = {
    NODE_ENV: nodeEnv,
    DATABASE_URL: url,
    DATABASE_MIGRATION_URL: url,
  };

  expect(() => readPostgresConfig(environment, "DATABASE_URL")).toThrow(
    "disable is only allowed on numeric loopback in development or test",
  );
  expect(() =>
    readPostgresConfig(environment, "DATABASE_MIGRATION_URL"),
  ).toThrow(
    "disable is only allowed on numeric loopback in development or test",
  );
});
