export type StockUnit = "g" | "ml" | "each";
export type InputUnit = StockUnit | "kg" | "l";

export const quantityScale = 1_000_000n;
export const maximumQuantity = 999_999_999_999_999_999n;

const units: Record<InputUnit, { unit: StockUnit; multiplier: bigint }> = {
  g: { unit: "g", multiplier: 1n },
  kg: { unit: "g", multiplier: 1_000n },
  ml: { unit: "ml", multiplier: 1n },
  l: { unit: "ml", multiplier: 1_000n },
  each: { unit: "each", multiplier: 1n },
};

function parseQuantity(value: string, multiplier: bigint): bigint {
  if (
    typeof value !== "string" ||
    value.length > 32 ||
    value.trim() !== value ||
    !/^\d+(?:\.\d+)?$/.test(value)
  ) {
    throw new RangeError("Quantity must be an unsigned decimal string");
  }
  const [whole, fraction = ""] = value.split(".");
  const divisor = 10n ** BigInt(fraction.length);
  const scaled = BigInt(whole + fraction) * multiplier * quantityScale;
  if (scaled % divisor !== 0n || scaled / divisor > maximumQuantity) {
    throw new RangeError("Quantity exceeds the supported precision or range");
  }
  return scaled / divisor;
}

export function normaliseMovement(value: string, unit: InputUnit) {
  const conversion = Object.hasOwn(units, unit) ? units[unit] : undefined;
  if (!conversion) {
    throw new RangeError("Unsupported unit");
  }
  const amount = parseQuantity(value, conversion.multiplier);
  if (
    amount === 0n ||
    (conversion.unit === "each" && amount % quantityScale !== 0n)
  ) {
    throw new RangeError("Movement must be positive and count must be whole");
  }
  return { unit: conversion.unit, amount };
}

export function readStoredQuantity(value: string): bigint {
  return parseQuantity(value, 1n);
}

export function formatQuantity(amount: bigint): string {
  const whole = amount / quantityScale;
  const fraction = (amount % quantityScale)
    .toString()
    .padStart(6, "0")
    .replace(/0+$/, "");
  return fraction ? `${whole}.${fraction}` : whole.toString();
}
