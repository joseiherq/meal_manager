import { randomUUID } from "node:crypto";
import { setTimeout as pause } from "node:timers/promises";
import type { Pool } from "pg";
import { openPostgresPool } from "../../src/database/postgres";
import type {
  PantryScope,
  StockResult,
} from "../../src/pantry/application/pantry";
import { openPantryPersistence } from "../../src/pantry/infrastructure/drizzle-pantry";

let owner: Pool;
let persistence: ReturnType<typeof openPantryPersistence>;
let household: PantryScope;
let otherHousehold: PantryScope;
let rice: string;
let milk: string;
let eggs: string;

beforeAll(() => {
  owner = openPostgresPool(process.env, "DATABASE_MIGRATION_URL");
});

beforeEach(async () => {
  persistence = openPantryPersistence(process.env);
  household = { householdId: randomUUID(), actorId: randomUUID() };
  otherHousehold = { householdId: randomUUID(), actorId: household.actorId };
  // Rice sorts before milk so the atomicity test fails after a write.
  [rice, milk] = [randomUUID(), randomUUID()].sort();
  eggs = randomUUID();
  await owner.query("INSERT INTO pantry.households VALUES ($1), ($2)", [
    household.householdId,
    otherHousehold.householdId,
  ]);
  await owner.query(
    "INSERT INTO pantry.ingredients VALUES ($1, 'g'), ($2, 'ml'), ($3, 'each')",
    [rice, milk, eggs],
  );
});

afterEach(async () => {
  await persistence?.close();
  const ids = [household.householdId, otherHousehold.householdId];
  await owner.query(
    "DELETE FROM pantry.movements WHERE household_id = ANY($1)",
    [ids],
  );
  await owner.query(
    "DELETE FROM pantry.operations WHERE household_id = ANY($1)",
    [ids],
  );
  await owner.query("DELETE FROM pantry.stock WHERE household_id = ANY($1)", [
    ids,
  ]);
  await owner.query("DELETE FROM pantry.households WHERE id = ANY($1)", [ids]);
  await owner.query("DELETE FROM pantry.ingredients WHERE id = ANY($1)", [
    [rice, milk, eggs],
  ]);
});

afterAll(async () => {
  await owner?.end();
});

function change(
  quantity: string,
  direction: "add" | "deduct" = "add",
  operationId = randomUUID(),
  scope = household,
) {
  return persistence.pantry.changeStock(scope, operationId, [
    { ingredientId: rice, quantity, unit: "g", direction },
  ]);
}

async function movementCount(scope = household): Promise<number> {
  const { rows } = await owner.query<{ count: number }>(
    "SELECT count(*)::int AS count FROM pantry.movements WHERE household_id = $1",
    [scope.householdId],
  );
  return rows[0].count;
}

async function overlap(run: () => Promise<StockResult>[]) {
  const guard = await owner.connect();
  let requests = Promise.resolve<PromiseSettledResult<StockResult>[]>([]);
  try {
    await guard.query("BEGIN");
    await guard.query("LOCK TABLE pantry.stock IN SHARE MODE");
    requests = Promise.allSettled(run());
    // Observe both sessions blocked before releasing them to contend for stock or replay.
    let waiting = 0;
    for (let attempt = 0; attempt < 100 && waiting < 2; attempt++) {
      const { rows } = await guard.query<{ count: number }>(`
        SELECT count(DISTINCT locks.pid)::int AS count
        FROM pg_locks AS locks
        JOIN pg_stat_activity AS sessions USING (pid)
        WHERE NOT locks.granted AND sessions.datname = current_database()
          AND sessions.usename = 'meal_runtime'
          AND (locks.relation = 'pantry.stock'::regclass
            OR locks.locktype = 'transactionid')
      `);
      waiting = rows[0].count;
      if (waiting < 2) {
        await pause(20);
        await guard.query("SELECT pg_stat_clear_snapshot()");
      }
    }
    expect(waiting).toBe(2);
  } finally {
    try {
      await guard.query("ROLLBACK");
    } finally {
      guard.release();
      await requests;
    }
  }
  return requests;
}

test("committed balances survive closing and reopening the application pool", async () => {
  await change("2");
  await persistence.close();
  persistence = openPantryPersistence(process.env);
  await expect(
    persistence.pantry.readBalance(household, rice),
  ).resolves.toEqual({
    ingredientId: rice,
    quantity: "2",
    unit: "g",
  });
  expect(await movementCount()).toBe(1);
});

test("normalises compatible units and retains exact fractional amounts", async () => {
  await persistence.pantry.changeStock(household, randomUUID(), [
    {
      ingredientId: rice,
      direction: "add",
      quantity: "0.000100000",
      unit: "kg",
    },
    {
      ingredientId: milk,
      direction: "add",
      quantity: "0.001234567",
      unit: "l",
    },
  ]);
  await change("0.2");
  await change("0.000001", "deduct");
  await expect(
    persistence.pantry.readBalance(household, rice),
  ).resolves.toMatchObject({ quantity: "0.299999", unit: "g" });
  await expect(
    persistence.pantry.readBalance(household, milk),
  ).resolves.toMatchObject({ quantity: "1.234567", unit: "ml" });
  const { rows } = await owner.query(
    "SELECT quantity, unit FROM pantry.movements WHERE household_id = $1 AND direction = 'deduct'",
    [household.householdId],
  );
  expect(rows).toEqual([{ quantity: "0.000001", unit: "g" }]);
});

test("rejects fractional counts, incompatible units, excess scale and overflow", async () => {
  await expect(change("0.0000001")).rejects.toThrow(RangeError);
  await expect(change("0")).rejects.toThrow(RangeError);
  await expect(
    persistence.pantry.changeStock(household, randomUUID(), [
      { ingredientId: eggs, direction: "add", quantity: "1.2", unit: "each" },
    ]),
  ).rejects.toThrow(RangeError);
  await expect(
    persistence.pantry.changeStock(household, randomUUID(), [
      { ingredientId: rice, direction: "add", quantity: "1", unit: "ml" },
    ]),
  ).rejects.toMatchObject({ code: "incompatible_unit" });
  await change("999999999999.999999");
  await expect(change("0.000001")).rejects.toMatchObject({
    code: "stock_limit_exceeded",
  });
  await expect(
    persistence.pantry.readBalance(household, rice),
  ).resolves.toMatchObject({ quantity: "999999999999.999999" });
  expect(await movementCount()).toBe(1);
});

test.each([
  { initial: "10", deduction: "7", successes: 1, remaining: "3" },
  { initial: "14", deduction: "7", successes: 2, remaining: "0" },
])(
  "competing deductions from $initial leave $remaining",
  async ({ initial, deduction, successes, remaining }) => {
    await change(initial);
    const attempts = await overlap(() => [
      change(deduction, "deduct"),
      change(deduction, "deduct"),
    ]);
    expect(
      attempts.filter(({ status }) => status === "fulfilled"),
    ).toHaveLength(successes);
    for (const result of attempts) {
      if (result.status === "rejected") {
        expect(result.reason).toMatchObject({ code: "insufficient_stock" });
      }
    }
    await expect(
      persistence.pantry.readBalance(household, rice),
    ).resolves.toMatchObject({ quantity: remaining });
    expect(await movementCount()).toBe(1 + successes);
  },
);

test("concurrent first additions create one balance and record both movements", async () => {
  const attempts = await overlap(() => [change("3"), change("4")]);
  expect(attempts.map(({ status }) => status)).toEqual([
    "fulfilled",
    "fulfilled",
  ]);
  await expect(
    persistence.pantry.readBalance(household, rice),
  ).resolves.toMatchObject({ quantity: "7" });
  expect(await movementCount()).toBe(2);
});

test("rolls back earlier writes, movements, new balances and the replay claim on partial failure", async () => {
  await change("2");
  const operationId = randomUUID();
  await expect(
    persistence.pantry.changeStock(household, operationId, [
      { ingredientId: milk, direction: "deduct", quantity: "3", unit: "ml" },
      { ingredientId: rice, direction: "add", quantity: "7", unit: "g" },
    ]),
  ).rejects.toMatchObject({ code: "insufficient_stock" });
  await expect(
    persistence.pantry.readBalance(household, rice),
  ).resolves.toMatchObject({ quantity: "2" });
  await expect(
    persistence.pantry.readBalance(household, milk),
  ).resolves.toBeNull();
  expect(await movementCount()).toBe(1);
  const { rowCount } = await owner.query(
    "SELECT 1 FROM pantry.operations WHERE operation_id = $1",
    [operationId],
  );
  expect(rowCount).toBe(0);
});

test("concurrent and subsequent canonical replay returns the original result", async () => {
  const operationId = randomUUID();
  const attempts = await overlap(() => [
    change("0.3", "add", operationId),
    persistence.pantry.changeStock(household, operationId, [
      {
        ingredientId: rice,
        direction: "add",
        quantity: "0.000300",
        unit: "kg",
      },
    ]),
  ]);
  const result = {
    balances: [{ ingredientId: rice, quantity: "0.3", unit: "g" }],
  };
  expect(attempts).toEqual([
    { status: "fulfilled", value: result },
    { status: "fulfilled", value: result },
  ]);
  expect(await movementCount()).toBe(1);
  await change("1");
  await expect(change("0.300", "add", operationId)).resolves.toEqual(result);
  await expect(change("0.4", "add", operationId)).rejects.toMatchObject({
    code: "operation_conflict",
  });
  await expect(
    persistence.pantry.readBalance(household, rice),
  ).resolves.toMatchObject({ quantity: "1.3" });
  expect(await movementCount()).toBe(2);
});

test("scope isolates household balances, writes and replay keys", async () => {
  const operationId = randomUUID();
  await change("10", "add", operationId);
  await expect(
    persistence.pantry.readBalance(otherHousehold, rice),
  ).resolves.toBeNull();
  await expect(
    change("7", "deduct", randomUUID(), otherHousehold),
  ).rejects.toMatchObject({ code: "insufficient_stock" });
  await change("4", "add", operationId, otherHousehold);
  await change("1", "deduct", randomUUID(), otherHousehold);
  await expect(
    persistence.pantry.readBalance(otherHousehold, rice),
  ).resolves.toMatchObject({ quantity: "3" });
  await expect(
    persistence.pantry.readBalance(household, rice),
  ).resolves.toMatchObject({ quantity: "10" });
  expect(await movementCount()).toBe(1);
  expect(await movementCount(otherHousehold)).toBe(2);
});

test("foreign keys reject movements pointing across households in either relationship", async () => {
  const firstOp = randomUUID();
  const otherOp = randomUUID();
  await change("10", "add", firstOp);
  await persistence.pantry.changeStock(otherHousehold, otherOp, [
    { ingredientId: milk, direction: "add", quantity: "2", unit: "ml" },
  ]);
  const insert = `INSERT INTO pantry.movements
    (household_id, actor_id, operation_id, ingredient_id, unit, direction, quantity)
    VALUES ($1, $2, $3, $4, $5, 'add', 1)`;
  await expect(
    owner.query(insert, [
      otherHousehold.householdId,
      household.actorId,
      firstOp,
      milk,
      "ml",
    ]),
  ).rejects.toMatchObject({
    code: "23503",
    constraint: "movement_operation_fk",
  });
  await expect(
    owner.query(insert, [
      otherHousehold.householdId,
      household.actorId,
      otherOp,
      rice,
      "g",
    ]),
  ).rejects.toMatchObject({ code: "23503", constraint: "movement_stock_fk" });
});

test("database constraints protect unit and quantity invariants", async () => {
  const operationId = randomUUID();
  await change("2", "add", operationId);
  const insertStock = "INSERT INTO pantry.stock VALUES ($1, $2, $3, $4)";
  await expect(
    owner.query(insertStock, [household.householdId, milk, "g", "1"]),
  ).rejects.toMatchObject({ constraint: "stock_ingredient_unit_fk" });
  for (const [ingredient, unit, quantity] of [
    [milk, "ml", "0.0000001"],
    [milk, "ml", "-1"],
    [milk, "ml", "NaN"],
    [eggs, "each", "1.5"],
  ]) {
    await expect(
      owner.query(insertStock, [
        household.householdId,
        ingredient,
        unit,
        quantity,
      ]),
    ).rejects.toMatchObject({ constraint: "stock_quantity_check" });
  }
  await expect(
    owner.query(
      "INSERT INTO pantry.movements VALUES ($1, $2, $3, $4, 'g', 'deduct', 0)",
      [household.householdId, household.actorId, operationId, rice],
    ),
  ).rejects.toMatchObject({ constraint: "movement_quantity_check" });
});

test("runtime credentials deny DDL, migration history access and deleting movements", async () => {
  const runtime = openPostgresPool(process.env, "DATABASE_URL");
  try {
    for (const query of [
      "CREATE TABLE pantry.unexpected (id int)",
      "ALTER TABLE pantry.stock ADD COLUMN unexpected int",
      "SELECT * FROM drizzle.__drizzle_migrations",
      "DELETE FROM pantry.movements",
      "INSERT INTO pantry.households DEFAULT VALUES",
    ]) {
      await expect(runtime.query(query)).rejects.toMatchObject({
        code: "42501",
      });
    }
  } finally {
    await runtime.end();
  }
});

test("retries a PostgreSQL serialization abort without duplicating any effects", async () => {
  const operationId = randomUUID();
  await owner.query(`
    CREATE SEQUENCE pantry.retry_test_attempts;
    GRANT USAGE ON SEQUENCE pantry.retry_test_attempts TO meal_runtime;
    CREATE FUNCTION pantry.retry_test_movement() RETURNS trigger LANGUAGE plpgsql AS $$
    BEGIN
      IF NEW.operation_id = '${operationId}' AND nextval('pantry.retry_test_attempts') = 1 THEN
        RAISE EXCEPTION 'serialization abort for test' USING ERRCODE = '40001';
      END IF;
      RETURN NEW;
    END;
    $$;
    CREATE TRIGGER retry_test_movement BEFORE INSERT ON pantry.movements
      FOR EACH ROW EXECUTE FUNCTION pantry.retry_test_movement();
  `);
  try {
    await expect(change("5", "add", operationId)).resolves.toMatchObject({
      balances: [{ quantity: "5" }],
    });
    const attempts = await owner.query(
      "SELECT last_value::int FROM pantry.retry_test_attempts",
    );
    expect(attempts.rows).toEqual([{ last_value: 2 }]);
    expect(await movementCount()).toBe(1);
  } finally {
    await owner.query(`
      DROP TRIGGER retry_test_movement ON pantry.movements;
      DROP FUNCTION pantry.retry_test_movement();
      DROP SEQUENCE pantry.retry_test_attempts;
    `);
  }
});
