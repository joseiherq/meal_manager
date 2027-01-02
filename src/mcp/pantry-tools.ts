import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import { z } from "zod";
import { Pantry, PantryError } from "../pantry/application/pantry";
import type { Member } from "./local-identity";

const catalogue = {
  rice: "10000000-0000-4000-8000-000000000001",
  milk: "10000000-0000-4000-8000-000000000002",
  eggs: "10000000-0000-4000-8000-000000000003",
};
const ingredient = z
  .enum(["rice", "milk", "eggs"])
  .describe("Exact ingredient from the trial catalogue. Ask if unclear.");
const decimal = z
  .string()
  .max(32)
  .regex(/^\d+(?:\.\d+)?$/);
const unit = z.enum(["g", "ml", "each"]);
const balance = z
  .strictObject({ quantity: decimal, unit })
  .describe("Exact decimal quantity in the ingredient's canonical unit.");
const changeInput = z.strictObject({
  ingredient,
  quantity: decimal.describe(
    "Positive decimal string with a dot separator, never a JSON number. Use a whole count for each.",
  ),
  unit: z
    .enum(["g", "kg", "ml", "l", "each"])
    .describe("Rice uses g or kg, milk ml or l, and eggs each."),
  operationId: z
    .uuid()
    .describe(
      "UUID allocated once per user action. Reuse it and the same arguments after timeout or a lost response. Use a fresh UUID for a new action.",
    ),
});
const readOutput = z.strictObject({ ingredient, balance: balance.nullable() });
const changeOutput = z.strictObject({
  ingredient,
  operationId: z.uuid(),
  balance,
  correction: z.string(),
});

const messages = {
  unknown_ingredient: "This ingredient is unavailable in the trial database.",
  incompatible_unit: "Ask for a quantity in a compatible unit.",
  insufficient_stock:
    "Ask whether to use a smaller quantity or check the current stock.",
  stock_limit_exceeded: "This change would exceed the supported stock balance.",
  operation_conflict:
    "This action ID belongs to a different change. Check the original action before retrying.",
  confirmation_required:
    "This change exceeds the trial's direct-execution limit. Review it with the user. This trial has no confirmation tool.",
};

function success(structuredContent: Record<string, unknown>): CallToolResult {
  return {
    structuredContent,
    content: [{ type: "text", text: JSON.stringify(structuredContent) }],
  };
}

function failure(code: string, message: string): CallToolResult {
  const result = { code, message };
  return { ...success(result), isError: true };
}

async function runTool(
  run: () => Promise<CallToolResult>,
): Promise<CallToolResult> {
  try {
    return await run();
  } catch (error) {
    if (error instanceof PantryError) {
      return failure(error.code, messages[error.code]);
    }
    if (error instanceof RangeError) {
      return failure(
        "invalid_quantity",
        "Ask for a positive quantity that fits the supported precision and unit.",
      );
    }
    console.error(JSON.stringify({ event: "pantry_tool_failed" }));
    return failure(
      "pantry_unavailable",
      "The pantry could not return a result. If retrying a change, reuse the same action ID and arguments.",
    );
  }
}

export function registerPantryTools(
  server: McpServer,
  pantry: Pantry,
  member: Member,
) {
  server.registerTool(
    "pantry_get_stock",
    {
      description:
        "Read the current stock of rice, milk or eggs in the authenticated household. A null balance means this household has no stock record for the ingredient.",
      inputSchema: z.strictObject({ ingredient }),
      outputSchema: readOutput,
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    ({ ingredient }) =>
      runTool(async () => {
        const current = await pantry.readBalance(
          member.scope,
          catalogue[ingredient],
        );
        return success({
          ingredient,
          balance: current && {
            quantity: current.quantity,
            unit: current.unit,
          },
        });
      }),
  );

  const writes = [
    {
      name: "pantry_add_stock",
      description: "Record an explicit purchase or addition.",
      direction: "add",
    },
    {
      name: "pantry_consume_stock",
      description: "Record an explicit consumption.",
      direction: "deduct",
    },
  ] as const;
  for (const { name, description, direction } of writes) {
    server.registerTool(
      name,
      {
        description: `${description} Use one unambiguous ingredient and amount. Ask for clarification before writing if details are missing. Direct limits are 5 kg, 5 l or 30 items per action. A retry returns the original balance after this action.`,
        inputSchema: changeInput,
        outputSchema: changeOutput,
        annotations: {
          readOnlyHint: false,
          destructiveHint: false,
          idempotentHint: true,
          openWorldHint: false,
        },
      },
      ({ ingredient, operationId, quantity, unit }) =>
        runTool(async () => {
          if (member.access !== "write") {
            return failure(
              "forbidden",
              "This member has read-only pantry access.",
            );
          }
          const {
            balances: [updated],
          } = await pantry.changeStockDirect(
            member.scope,
            operationId.toLowerCase(),
            { ingredientId: catalogue[ingredient], direction, quantity, unit },
          );
          return success({
            ingredient,
            operationId,
            balance: { quantity: updated.quantity, unit: updated.unit },
            correction:
              "If the user requests a correction, record the opposite movement as a new action with a fresh ID, subject to current stock and the same limits.",
          });
        }),
    );
  }
}
