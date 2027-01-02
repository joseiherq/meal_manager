const console = require("node:console");
const process = require("node:process");
const { URL } = require("node:url");
const { Client } = require("@modelcontextprotocol/sdk/client/index.js");
const {
  StreamableHTTPClientTransport,
} = require("@modelcontextprotocol/sdk/client/streamableHttp.js");

async function main() {
  const [tool = "list", args = "{}"] = process.argv.slice(2);
  const token = process.env.MCP_CLIENT_TOKEN;
  if (!token) throw new Error("Set MCP_CLIENT_TOKEN");
  const url = new URL(process.env.MCP_URL ?? "http://127.0.0.1:3000/mcp");
  const client = new Client({
    name: "meal-manager-local-client",
    version: "1.0.0",
  });
  const transport = new StreamableHTTPClientTransport(url, {
    requestInit: { headers: { Authorization: `Bearer ${token}` } },
  });
  try {
    await client.connect(transport);
    const result =
      tool === "list"
        ? await client.listTools()
        : await client.callTool(
            { name: tool, arguments: JSON.parse(args) },
            undefined,
            { timeout: 10_000 },
          );
    console.log(JSON.stringify(result, null, 2));
    if (result.isError) process.exitCode = 1;
  } finally {
    await client.close();
  }
}

main().catch(() => {
  console.error("MCP request failed. Check the URL, credential and arguments.");
  process.exitCode = 1;
});
