import { randomBytes, randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { request } from "node:http";
import type { AddressInfo } from "node:net";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { LATEST_PROTOCOL_VERSION } from "@modelcontextprotocol/sdk/types.js";
import type { NestExpressApplication } from "@nestjs/platform-express";
import type { Pool } from "pg";
import { createApp } from "../../src/app";
import { openPostgresPool } from "../../src/database/postgres";

const householdId = randomUUID();
const otherHousehold = randomUUID();
const member = (householdId: string, access = "write") => ({
  actorId: randomUUID(),
  token: randomBytes(32).toString("hex"),
  householdId,
  access,
});
const alice = member(householdId);
const bob = member(householdId);
const outsider = member(otherHousehold);
const observer = member(householdId, "read");
const denied = member(householdId, "none");
const add = "pantry_add_stock";
const consume = "pantry_consume_stock";
const get = "pantry_get_stock";
const rice = { ingredient: "rice" };
const milk = { ingredient: "milk" };
const eggs = { ingredient: "eggs" };
const change = (quantity: string, operationId = randomUUID()) => ({
  ...rice,
  quantity,
  unit: "g",
  operationId,
});

let app: NestExpressApplication;
let url: URL;
let owner: Pool;
const clients: Client[] = [];

beforeAll(async () => {
  owner = openPostgresPool(process.env, "DATABASE_MIGRATION_URL");
  await owner.query(await readFile("db/local/mcp-fixtures.sql", "utf8"));
  await owner.query("INSERT INTO pantry.households VALUES ($1), ($2)", [
    householdId,
    otherHousehold,
  ]);
  app = await createApp({
    ...process.env,
    MCP_LOCAL_MEMBERS: JSON.stringify([alice, bob, outsider, observer, denied]),
  });
  await app.listen(0, "127.0.0.1");
  const address = app.getHttpServer().address() as AddressInfo;
  url = new URL(`http://127.0.0.1:${address.port}/mcp`);
});

async function clientFor(token: string, send?: typeof fetch) {
  const client = new Client({
    name: "meal-manager-integration",
    version: "1.0.0",
  });
  const transport = new StreamableHTTPClientTransport(url, {
    fetch: send,
    requestInit: { headers: { Authorization: `Bearer ${token}` } },
  });
  clients.push(client);
  await client.connect(transport);
  expect(transport.sessionId).toBeUndefined();
  return client;
}

afterEach(async () => {
  await Promise.all(clients.splice(0).map((client) => client.close()));
  for (const table of ["movements", "operations", "stock"]) {
    await owner.query(
      `DELETE FROM pantry.${table} WHERE household_id IN ($1, $2)`,
      [householdId, otherHousehold],
    );
  }
});

afterAll(async () => {
  try {
    await app?.close();
    if (url) await expect(fetch(url)).rejects.toThrow();
    if (owner) {
      // The app pool connected as meal_runtime during these tests.
      const { rows } = await owner.query(
        "SELECT pid FROM pg_stat_activity WHERE usename = 'meal_runtime' AND datname = current_database()",
      );
      expect(rows).toEqual([]);
      await owner.query("DELETE FROM pantry.households WHERE id IN ($1, $2)", [
        householdId,
        otherHousehold,
      ]);
    }
  } finally {
    await owner?.end();
  }
});

const call = (client: Client, name: string, args: Record<string, unknown>) =>
  client.callTool({ name, arguments: args }, undefined, { timeout: 5_000 });

async function ledger() {
  const { rows } = await owner.query(
    `SELECT actor_id, household_id, operation_id, execution_path
     FROM pantry.operations WHERE household_id IN ($1, $2)`,
    [householdId, otherHousehold],
  );
  return rows;
}

function post(body: string, headers: Record<string, string> = {}) {
  return fetch(url, {
    method: "POST",
    headers: {
      authorization: `Bearer ${alice.token}`,
      accept: "application/json, text/event-stream",
      "content-type": "application/json",
      ...headers,
    },
    body,
  });
}

test("initialises, negotiates protocol, and publishes strict input and output schemas", async () => {
  const versions: string[] = [];
  const client = await clientFor(alice.token, async (input, init) => {
    const version = new Headers(init?.headers).get("mcp-protocol-version");
    if (version) versions.push(version);
    return fetch(input, init);
  });
  const { tools } = await client.listTools();
  expect(client.getServerVersion()?.name).toBe("meal-manager-pantry");
  expect(versions).toContain(LATEST_PROTOCOL_VERSION);
  const legacyNegotiation = await post(
    JSON.stringify({
      jsonrpc: "2.0",
      id: 1,
      method: "initialize",
      params: {
        protocolVersion: "2025-03-26",
        capabilities: {},
        clientInfo: { name: "legacy-client", version: "1.0.0" },
      },
    }),
  );
  expect(await legacyNegotiation.json()).toMatchObject({
    result: { protocolVersion: "2025-03-26" },
  });
  expect(tools.map(({ name }) => name).sort()).toEqual(
    [add, consume, get].sort(),
  );
  for (const tool of tools) {
    expect(tool.inputSchema.additionalProperties).toBe(false);
    expect(tool.outputSchema?.properties).toHaveProperty("balance");
  }
  expect(tools.find(({ name }) => name === add)?.inputSchema).toMatchObject({
    required: expect.arrayContaining([
      "operationId",
      "ingredient",
      "quantity",
      "unit",
    ]),
    properties: {
      quantity: { type: "string" },
      operationId: { format: "uuid" },
    },
  });
  expect(
    tools.find(({ name }) => name === get)?.annotations?.readOnlyHint,
  ).toBe(true);
});

test("persists exact purchases and consumption, shares stock with another adult and isolates households", async () => {
  const first = await clientFor(alice.token);
  const second = await clientFor(bob.token);
  const third = await clientFor(outsider.token);
  const purchase = { ...change("0.001234567"), ...milk, unit: "l" };
  const usage = { ...change("0.000001"), ...milk, unit: "ml" };
  expect(await call(first, get, milk)).toMatchObject({
    structuredContent: { balance: null },
  });
  expect(await call(first, add, purchase)).toMatchObject({
    structuredContent: { balance: { quantity: "1.234567", unit: "ml" } },
  });
  expect(await call(second, get, milk)).toMatchObject({
    structuredContent: { balance: { quantity: "1.234567", unit: "ml" } },
  });
  expect(await call(third, get, milk)).toMatchObject({
    structuredContent: { balance: null },
  });
  expect(await call(third, consume, usage)).toMatchObject({
    isError: true,
    structuredContent: { code: "insufficient_stock" },
  });
  expect(await call(second, consume, usage)).toMatchObject({
    structuredContent: { balance: { quantity: "1.234566", unit: "ml" } },
  });
  expect(await call(first, get, milk)).toMatchObject({
    structuredContent: { balance: { quantity: "1.234566", unit: "ml" } },
  });
  expect(await call(third, add, purchase)).toMatchObject({
    structuredContent: { balance: { quantity: "1.234567", unit: "ml" } },
  });
  const { rows } = await owner.query(
    "SELECT quantity FROM pantry.stock WHERE household_id = $1",
    [householdId],
  );
  expect(rows).toEqual([{ quantity: "1.234566" }]);
  expect(await ledger()).toEqual(
    expect.arrayContaining([
      {
        actor_id: alice.actorId,
        household_id: householdId,
        operation_id: purchase.operationId,
        execution_path: "direct",
      },
      {
        actor_id: bob.actorId,
        household_id: householdId,
        operation_id: usage.operationId,
        execution_path: "direct",
      },
      {
        actor_id: outsider.actorId,
        household_id: otherHousehold,
        operation_id: purchase.operationId,
        execution_path: "direct",
      },
    ]),
  );
  expect(await ledger()).toHaveLength(3);
});

test("rejects authentication failures, unauthorised writes and spoofed scope", async () => {
  const body = JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list" });
  const missing = await fetch(url, { method: "POST", body });
  expect(missing.status).toBe(401);
  expect(missing.headers.get("www-authenticate")).toContain("Bearer");
  const invalid = await post(body, {
    authorization: `Bearer ${randomBytes(32).toString("hex")}`,
  });
  expect(invalid.status).toBe(401);
  expect(
    (await post(body, { authorization: `Bearer ${denied.token}` })).status,
  ).toBe(403);
  const reader = await clientFor(observer.token);
  expect(await call(reader, get, rice)).toMatchObject({
    structuredContent: { balance: null },
  });
  expect(await call(reader, add, change("2"))).toMatchObject({
    isError: true,
    structuredContent: { code: "forbidden" },
  });
  const client = await clientFor(alice.token);
  for (const forged of [
    { actorId: bob.actorId },
    { householdId: otherHousehold },
  ]) {
    expect(await call(client, get, { ...rice, ...forged })).toMatchObject({
      isError: true,
    });
    expect(
      await call(client, add, { ...change("2"), ...forged }),
    ).toMatchObject({ isError: true });
  }
  expect(await ledger()).toEqual([]);
});

test("rejects invalid or high-impact changes and insufficient stock without persistence", async () => {
  const client = await clientFor(alice.token);
  for (const invalid of [
    { ...change("1"), quantity: 1 },
    change("-1"),
    change("0"),
    change("0.0000001"),
    { ...change("2"), unit: "pounds" },
    { ...change("2"), ingredient: "flour" },
    { ...change("2"), unit: "ml" },
    { ...change("0.5"), ...eggs, unit: "each" },
    { ...change("2"), operationId: "rpc-request-1" },
  ]) {
    expect(await call(client, add, invalid)).toMatchObject({ isError: true });
  }
  expect(await call(client, add, change("5000.000001"))).toMatchObject({
    isError: true,
    structuredContent: { code: "confirmation_required" },
  });
  expect(await call(client, consume, change("1"))).toMatchObject({
    isError: true,
    structuredContent: {
      code: "insufficient_stock",
      message: expect.stringMatching(/^Ask/),
    },
  });
  expect(await call(client, get, rice)).toMatchObject({
    structuredContent: { balance: null },
  });
  expect(await ledger()).toEqual([]);
  const { rows } = await owner.query(
    `SELECT
       (SELECT count(*)::int FROM pantry.stock WHERE household_id = $1) AS balances,
       (SELECT count(*)::int FROM pantry.movements WHERE household_id = $1) AS movements`,
    [householdId],
  );
  expect(rows).toEqual([{ balances: 0, movements: 0 }]);
});

test("replays the original outcome on a fresh client after a committed response is lost", async () => {
  const input = change("2");
  const requestIds: unknown[] = [];
  let dropResponse = true;
  const unreliableFetch: typeof fetch = async (target, init) => {
    const payload =
      typeof init?.body === "string" ? JSON.parse(init.body) : undefined;
    const response = await fetch(target, init);
    if (
      payload?.method === "tools/call" &&
      payload.params.arguments.operationId === input.operationId
    ) {
      requestIds.push(payload.id);
      if (dropResponse) {
        expect(response.status).toBe(200);
        const committed = await response.json();
        expect(committed.result.structuredContent.balance.quantity).toBe("2");
        throw new TypeError("Simulated response loss");
      }
    }
    return response;
  };
  const first = await clientFor(alice.token, unreliableFetch);
  await expect(call(first, add, input)).rejects.toThrow(
    "Simulated response loss",
  );
  expect(await ledger()).toHaveLength(1);
  await first.close();
  dropResponse = false;

  const retry = await clientFor(alice.token, unreliableFetch);
  await call(retry, add, change("3"));
  expect(await call(retry, add, input)).toMatchObject({
    structuredContent: { balance: { quantity: "2", unit: "g" } },
  });
  expect(requestIds).toHaveLength(2);
  expect(requestIds[0]).not.toBe(requestIds[1]);
  expect(await call(retry, add, { ...input, quantity: "4" })).toMatchObject({
    isError: true,
    structuredContent: { code: "operation_conflict" },
  });
  expect(await call(retry, get, rice)).toMatchObject({
    structuredContent: { balance: { quantity: "5", unit: "g" } },
  });
  expect(await ledger()).toHaveLength(2);
  const { rows } = await owner.query(
    "SELECT operation_id FROM pantry.movements WHERE household_id = $1",
    [householdId],
  );
  expect(rows).toHaveLength(2);
});

test("commits once for concurrent equivalent requests and prevents competing overdrafts", async () => {
  const first = await clientFor(alice.token);
  const duplicate = await clientFor(alice.token);
  const second = await clientFor(bob.token);
  const purchase = change("10");
  const results = await Promise.all([
    call(first, add, purchase),
    call(duplicate, add, purchase),
  ]);
  expect(results[0]).toEqual(results[1]);
  expect(results[0]).toMatchObject({
    structuredContent: { balance: { quantity: "10" } },
  });
  const deductions = await Promise.all([
    call(first, consume, change("7")),
    call(second, consume, change("7")),
  ]);
  expect(deductions).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        structuredContent: expect.objectContaining({
          balance: { quantity: "3", unit: "g" },
        }),
      }),
      expect.objectContaining({
        isError: true,
        structuredContent: expect.objectContaining({
          code: "insufficient_stock",
        }),
      }),
    ]),
  );
  expect(await ledger()).toHaveLength(2);
  expect(await call(second, get, rice)).toMatchObject({
    structuredContent: { balance: { quantity: "3" } },
  });
});

test("handles malformed MCP, protocol mismatch, size limits and disallowed origins and methods", async () => {
  const listing = JSON.stringify({
    jsonrpc: "2.0",
    id: 1,
    method: "tools/list",
  });
  const malformed = await post("{");
  expect(malformed.status).toBe(400);
  expect(await malformed.json()).toMatchObject({ error: { code: -32700 } });
  const wrongVersion = await post(listing, {
    "mcp-protocol-version": "2099-01-01",
  });
  expect(wrongVersion.status).toBe(400);
  const method = await post(
    JSON.stringify({ jsonrpc: "2.0", id: 1, method: "unknown" }),
  );
  expect(await method.json()).toMatchObject({ id: 1, error: { code: -32601 } });
  expect((await post(listing, { "content-type": "text/plain" })).status).toBe(
    415,
  );
  expect((await post(listing, { accept: "application/json" })).status).toBe(
    406,
  );
  expect((await post(" ".repeat(16_384) + listing)).status).toBe(413);
  expect(
    (await post(listing, { origin: "https://untrusted.invalid" })).status,
  ).toBe(403);
  expect((await post(listing, { origin: "null" })).status).toBe(403);
  const foreignHostStatus = await new Promise<number | undefined>(
    (resolve, reject) => {
      const req = request(
        url,
        {
          method: "POST",
          headers: {
            host: "untrusted.invalid",
            authorization: `Bearer ${alice.token}`,
          },
        },
        (response) => {
          response.resume();
          resolve(response.statusCode);
        },
      );
      req.on("error", reject);
      req.end();
    },
  );
  expect(foreignHostStatus).toBe(403);
  const getResponse = await fetch(url, {
    headers: {
      authorization: `Bearer ${alice.token}`,
      accept: "text/event-stream",
    },
  });
  expect(getResponse.status).toBe(405);
  expect(getResponse.headers.get("allow")).toBe("POST");
  expect(await ledger()).toEqual([]);
});
