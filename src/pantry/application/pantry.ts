import { normaliseMovement } from "../domain/quantity";
import type { InputUnit, StockUnit } from "../domain/quantity";

// The incoming adapter must derive this scope from verified membership.
export interface PantryScope {
  householdId: string;
  actorId: string;
}

interface StockChange {
  ingredientId: string;
  direction: "add" | "deduct";
  quantity: string;
  unit: InputUnit;
}

export interface NormalisedStockChange {
  ingredientId: string;
  direction: StockChange["direction"];
  amount: bigint;
  unit: StockUnit;
}

export interface Balance {
  ingredientId: string;
  quantity: string;
  unit: StockUnit;
}

export interface StockResult {
  balances: Balance[];
}

export class PantryError extends Error {
  constructor(
    readonly code:
      | "unknown_ingredient"
      | "incompatible_unit"
      | "insufficient_stock"
      | "stock_limit_exceeded"
      | "operation_conflict",
  ) {
    super(code);
  }
}

export interface PantryPersistence {
  readBalance(
    scope: PantryScope,
    ingredientId: string,
  ): Promise<Balance | null>;
  applyStockChanges(
    scope: PantryScope,
    operationId: string,
    changes: readonly NormalisedStockChange[],
  ): Promise<StockResult>;
}

function canonicalIngredientId(value: string): string {
  if (
    !/^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i.test(value) ||
    value.length !== 36
  ) {
    throw new RangeError("Ingredient identifier must be a UUID");
  }
  return value.toLowerCase();
}

export class Pantry {
  constructor(private readonly persistence: PantryPersistence) {}

  readBalance(
    scope: PantryScope,
    ingredientId: string,
  ): Promise<Balance | null> {
    return this.persistence.readBalance(
      scope,
      canonicalIngredientId(ingredientId),
    );
  }

  async changeStock(
    scope: PantryScope,
    operationId: string,
    changes: readonly StockChange[],
  ): Promise<StockResult> {
    if (changes.length === 0) {
      throw new RangeError("An operation must contain at least one change");
    }

    const normalised = changes.map((change) => {
      if (change.direction !== "add" && change.direction !== "deduct") {
        throw new RangeError("Unsupported movement direction");
      }
      return {
        ingredientId: canonicalIngredientId(change.ingredientId),
        direction: change.direction,
        ...normaliseMovement(change.quantity, change.unit),
      };
    });
    // Ordering defines both the lock order and the canonical replay payload.
    normalised.sort((a, b) =>
      a.ingredientId.localeCompare(b.ingredientId, "en"),
    );
    if (
      normalised.some(
        (change, index) =>
          change.ingredientId === normalised[index - 1]?.ingredientId,
      )
    ) {
      throw new RangeError("An ingredient can appear only once per operation");
    }

    return this.persistence.applyStockChanges(scope, operationId, normalised);
  }
}
