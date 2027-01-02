import { randomUUID } from "node:crypto";
import {
  copyFile,
  mkdir,
  mkdtemp,
  readFile,
  rm,
  writeFile,
} from "node:fs/promises";
import { join } from "node:path";
import { applyMigrations } from "../../src/database/migrations";
import { openPostgresPool } from "../../src/database/postgres";

test("applies pending migrations without losing stock from the initial revision", async () => {
  const bundle = "db/migrations";
  const journal = JSON.parse(
    await readFile(join(bundle, "meta/_journal.json"), "utf8"),
  ) as {
    entries: { tag: string }[];
  };
  const initialTag = journal.entries[0].tag;
  const baseline = await mkdtemp(".test-dist/migration-baseline-");
  const connection = openPostgresPool(
    process.env,
    "DATABASE_UPGRADE_MIGRATION_URL",
  );
  try {
    const { rows } = await connection.query(
      "SELECT to_regnamespace('pantry') AS pantry",
    );
    expect(rows[0].pantry).toBeNull();

    await mkdir(join(baseline, "meta"));
    await copyFile(
      join(bundle, `${initialTag}.sql`),
      join(baseline, `${initialTag}.sql`),
    );
    await writeFile(
      join(baseline, "meta/_journal.json"),
      JSON.stringify({
        ...journal,
        entries: [journal.entries[0]],
      }),
    );
    await applyMigrations(connection, baseline);
    const householdId = randomUUID();
    const ingredientId = randomUUID();
    await connection.query("INSERT INTO pantry.households VALUES ($1)", [
      householdId,
    ]);
    await connection.query("INSERT INTO pantry.ingredients VALUES ($1, 'g')", [
      ingredientId,
    ]);
    await connection.query(
      "INSERT INTO pantry.stock VALUES ($1, $2, 'g', 2.125)",
      [householdId, ingredientId],
    );

    const before = await connection.query(
      "SELECT to_regclass('pantry.movements') AS movements",
    );
    expect(before.rows[0].movements).toBeNull();

    const operationsTag = journal.entries[1].tag;
    await copyFile(
      join(bundle, `${operationsTag}.sql`),
      join(baseline, `${operationsTag}.sql`),
    );
    await writeFile(
      join(baseline, "meta/_journal.json"),
      JSON.stringify({ ...journal, entries: journal.entries.slice(0, 2) }),
    );
    await applyMigrations(connection, baseline);
    const operationId = randomUUID();
    const previousResult = {
      balances: [{ ingredientId, quantity: "2.125", unit: "g" }],
    };
    await connection.query(
      `INSERT INTO pantry.operations (household_id, actor_id, operation_id, payload, result)
       VALUES ($1, $2, $3, $4, $5)`,
      [
        householdId,
        randomUUID(),
        operationId,
        JSON.stringify([[ingredientId, "add", "g", "2.125"]]),
        previousResult,
      ],
    );

    await applyMigrations(connection);
    await applyMigrations(connection);
    const after = await connection.query(
      "SELECT to_regclass('pantry.movements') AS movements",
    );
    expect(after.rows[0].movements).toBe("pantry.movements");
    const result = await connection.query(
      "SELECT quantity FROM pantry.stock WHERE household_id = $1 AND ingredient_id = $2",
      [householdId, ingredientId],
    );
    expect(result.rows).toEqual([{ quantity: "2.125" }]);
    const previousOperation = await connection.query(
      "SELECT result, execution_path FROM pantry.operations WHERE operation_id = $1",
      [operationId],
    );
    expect(previousOperation.rows).toEqual([
      { result: previousResult, execution_path: null },
    ]);
    const history = await connection.query(
      "SELECT count(*)::int AS count FROM drizzle.__drizzle_migrations",
    );
    expect(history.rows).toEqual([{ count: journal.entries.length }]);
  } finally {
    await connection.end();
    await rm(baseline, { recursive: true, force: true });
  }
});
