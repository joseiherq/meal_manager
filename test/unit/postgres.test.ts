import { readPostgresConfig } from "../../src/database/postgres";

test("decodes credentials and selects bounded role-specific pools", () => {
  expect(
    readPostgresConfig(
      {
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
    /^DATABASE_URL must be a PostgreSQL URL with explicit credentials and a database, using sslmode=verify-full or disable$/,
  );
});
