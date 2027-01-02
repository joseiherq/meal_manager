const process = require("node:process");
const { randomBytes, randomUUID } = require("node:crypto");

const members = [1, 1, 2].map((household) => ({
  token: randomBytes(32).toString("hex"),
  actorId: randomUUID(),
  householdId: `20000000-0000-4000-8000-00000000000${household}`,
  access: "write",
}));
process.stdout.write(`MCP_LOCAL_MEMBERS='${JSON.stringify(members)}'\n`);
