import { sql } from "drizzle-orm";
import {
  check,
  foreignKey,
  index,
  jsonb,
  numeric,
  pgSchema,
  primaryKey,
  text,
  unique,
  uuid,
} from "drizzle-orm/pg-core";
import type { StockExecutionPath, StockResult } from "../application/pantry";

export const pantry = pgSchema("pantry");
export const stockUnit = pantry.enum("stock_unit", ["g", "ml", "each"]);

export const households = pantry.table("households", {
  id: uuid().primaryKey(),
});

// Ingredient definitions form a shared catalogue. Balances belong to households.
export const ingredients = pantry.table(
  "ingredients",
  {
    id: uuid().primaryKey(),
    unit: stockUnit().notNull(),
  },
  (table) => [unique().on(table.id, table.unit)],
);

export const stock = pantry.table(
  "stock",
  {
    householdId: uuid("household_id")
      .notNull()
      .references(() => households.id),
    ingredientId: uuid("ingredient_id").notNull(),
    unit: stockUnit().notNull(),
    quantity: numeric().notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.householdId, table.ingredientId] }),
    unique().on(table.householdId, table.ingredientId, table.unit),
    foreignKey({
      columns: [table.ingredientId, table.unit],
      foreignColumns: [ingredients.id, ingredients.unit],
      name: "stock_ingredient_unit_fk",
    }),
    check(
      "stock_quantity_check",
      sql`${table.quantity} >= 0 AND ${table.quantity} <= 999999999999.999999
          AND scale(${table.quantity}) <= 6
          AND (${table.unit} <> 'each' OR ${table.quantity} = trunc(${table.quantity}))`,
    ),
  ],
);

export const operations = pantry.table(
  "operations",
  {
    householdId: uuid("household_id")
      .notNull()
      .references(() => households.id),
    actorId: uuid("actor_id").notNull(),
    operationId: uuid("operation_id").notNull(),
    payload: text().notNull(),
    result: jsonb().$type<StockResult>(),
    executionPath: text("execution_path").$type<StockExecutionPath>(),
  },
  (table) => [
    primaryKey({
      columns: [table.householdId, table.actorId, table.operationId],
    }),
    check(
      "operation_execution_path_check",
      sql`${table.executionPath} = 'direct'`,
    ),
  ],
);

export const movements = pantry.table(
  "movements",
  {
    householdId: uuid("household_id").notNull(),
    actorId: uuid("actor_id").notNull(),
    operationId: uuid("operation_id").notNull(),
    ingredientId: uuid("ingredient_id").notNull(),
    unit: stockUnit().notNull(),
    direction: text().notNull(),
    quantity: numeric().notNull(),
  },
  (table) => [
    primaryKey({
      columns: [
        table.householdId,
        table.actorId,
        table.operationId,
        table.ingredientId,
      ],
    }),
    foreignKey({
      columns: [table.householdId, table.actorId, table.operationId],
      foreignColumns: [
        operations.householdId,
        operations.actorId,
        operations.operationId,
      ],
      name: "movement_operation_fk",
    }),
    foreignKey({
      columns: [table.householdId, table.ingredientId, table.unit],
      foreignColumns: [stock.householdId, stock.ingredientId, stock.unit],
      name: "movement_stock_fk",
    }),
    index().on(table.householdId, table.ingredientId),
    check(
      "movement_direction_check",
      sql`${table.direction} IN ('add', 'deduct')`,
    ),
    check(
      "movement_quantity_check",
      sql`${table.quantity} > 0 AND ${table.quantity} <= 999999999999.999999
          AND scale(${table.quantity}) <= 6
          AND (${table.unit} <> 'each' OR ${table.quantity} = trunc(${table.quantity}))`,
    ),
  ],
);
