import { and, eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import { openPostgresPool } from "../../database/postgres";
import { Pantry, PantryError } from "../application/pantry";
import type {
  NormalisedStockChange,
  PantryPersistence,
  PantryScope,
  StockExecutionPath,
  StockResult,
} from "../application/pantry";
import {
  formatQuantity,
  maximumQuantity,
  readStoredQuantity,
} from "../domain/quantity";
import { ingredients, movements, operations, stock } from "./schema";

type Database = ReturnType<typeof drizzle>;
type Transaction = Parameters<Parameters<Database["transaction"]>[0]>[0];

function stockKey(householdId: string, ingredientId: string) {
  return and(
    eq(stock.householdId, householdId),
    eq(stock.ingredientId, ingredientId),
  );
}

function isRetryableTransactionError(error: unknown): boolean {
  // Drizzle wraps driver errors as causes. Retry PostgreSQL's definite aborts.
  const cause = error instanceof Error ? (error.cause ?? error) : error;
  return (
    typeof cause === "object" &&
    cause !== null &&
    "code" in cause &&
    (cause.code === "40001" || cause.code === "40P01")
  );
}

class DrizzlePantry implements PantryPersistence {
  constructor(private readonly db: Database) {}

  async readBalance(scope: PantryScope, ingredientId: string) {
    const [row] = await this.db
      .select({
        ingredientId: stock.ingredientId,
        quantity: stock.quantity,
        unit: stock.unit,
      })
      .from(stock)
      .where(stockKey(scope.householdId, ingredientId));

    return row
      ? { ...row, quantity: formatQuantity(readStoredQuantity(row.quantity)) }
      : null;
  }

  async applyStockChanges(
    scope: PantryScope,
    operationId: string,
    changes: readonly NormalisedStockChange[],
    executionPath?: StockExecutionPath,
  ): Promise<StockResult> {
    const key = { ...scope, operationId };
    const payload = JSON.stringify(
      changes.map(({ ingredientId, direction, unit, amount }) => [
        ingredientId,
        direction,
        unit,
        formatQuantity(amount),
      ]),
    );
    for (let attempt = 1; ; attempt++) {
      try {
        return await this.db.transaction(
          async (tx) => {
            const [claim] = await tx
              .insert(operations)
              .values({ ...key, payload, executionPath })
              .onConflictDoNothing()
              .returning({ operationId: operations.operationId });

            const operationKey = and(
              eq(operations.householdId, key.householdId),
              eq(operations.actorId, key.actorId),
              eq(operations.operationId, key.operationId),
            );

            if (!claim) {
              // This new statement sees the committed winner under READ COMMITTED.
              const [stored] = await tx
                .select({
                  payload: operations.payload,
                  result: operations.result,
                })
                .from(operations)
                .where(operationKey);
              if (!stored?.result) {
                throw new Error("Committed operation result is missing");
              }
              if (stored.payload !== payload) {
                throw new PantryError("operation_conflict");
              }
              return stored.result;
            }

            const result: StockResult = { balances: [] };
            for (const change of changes) {
              result.balances.push(await this.applyChange(tx, key, change));
            }

            await tx.update(operations).set({ result }).where(operationKey);
            return result;
          },
          { isolationLevel: "read committed" },
        );
      } catch (error) {
        if (attempt === 3 || !isRetryableTransactionError(error)) {
          throw error;
        }
      }
    }
  }

  private async applyChange(
    tx: Transaction,
    operation: PantryScope & { operationId: string },
    change: NormalisedStockChange,
  ) {
    const { ingredientId, unit, direction, amount } = change;
    const [ingredient] = await tx
      .select({ unit: ingredients.unit })
      .from(ingredients)
      .where(eq(ingredients.id, ingredientId));
    if (!ingredient) {
      throw new PantryError("unknown_ingredient");
    }
    if (ingredient.unit !== unit) {
      throw new PantryError("incompatible_unit");
    }

    await tx
      .insert(stock)
      .values({
        householdId: operation.householdId,
        ingredientId,
        unit,
        quantity: "0",
      })
      .onConflictDoNothing();

    const key = stockKey(operation.householdId, ingredientId);
    const [balance] = await tx
      .select({ quantity: stock.quantity })
      .from(stock)
      .where(key)
      .for("update");
    const previous = readStoredQuantity(balance.quantity);
    const next = direction === "add" ? previous + amount : previous - amount;
    if (next < 0n) {
      throw new PantryError("insufficient_stock");
    }
    if (next > maximumQuantity) {
      throw new PantryError("stock_limit_exceeded");
    }

    const quantity = formatQuantity(next);
    await tx.update(stock).set({ quantity }).where(key);
    await tx.insert(movements).values({
      ...operation,
      ingredientId,
      unit,
      direction,
      quantity: formatQuantity(amount),
    });
    return { ingredientId, quantity, unit };
  }
}

export function openPantryPersistence(environment: NodeJS.ProcessEnv) {
  const pool = openPostgresPool(environment, "DATABASE_URL");
  return {
    pantry: new Pantry(new DrizzlePantry(drizzle(pool))),
    close: () => pool.end(),
  };
}
