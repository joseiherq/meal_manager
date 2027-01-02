import { timingSafeEqual } from "node:crypto";
import { z } from "zod";
import type { PantryScope } from "../pantry/application/pantry";

const tokenPattern = /^[a-f0-9]{64}$/;
const configuredMembers = z
  .array(
    z.strictObject({
      token: z.string().regex(tokenPattern),
      actorId: z.uuid(),
      householdId: z.uuid(),
      access: z.enum(["read", "write", "none"]),
    }),
  )
  .min(1)
  .max(32);

export interface Member {
  scope: PantryScope;
  access: "read" | "write" | "none";
}

export interface McpIdentity {
  authenticate(authorization: string | undefined): Member | undefined;
}

export function readLocalIdentity(value: string): McpIdentity {
  try {
    const members = configuredMembers.parse(JSON.parse(value)).map((entry) => ({
      credential: Buffer.from(entry.token, "hex"),
      scope: {
        actorId: entry.actorId.toLowerCase(),
        householdId: entry.householdId.toLowerCase(),
      },
      access: entry.access,
    }));
    if (
      new Set(members.map(({ scope }) => scope.actorId)).size !==
        members.length ||
      new Set(members.map(({ credential }) => credential.toString("hex")))
        .size !== members.length
    ) {
      throw new Error();
    }

    return {
      authenticate(authorization) {
        const match = /^Bearer ([a-f0-9]{64})$/i.exec(authorization ?? "");
        if (!match) return undefined;
        const supplied = Buffer.from(match[1], "hex");
        let member: Member | undefined;
        for (const { credential, scope, access } of members) {
          if (timingSafeEqual(credential, supplied)) member = { scope, access };
        }
        return member;
      },
    };
  } catch {
    throw new Error("Invalid MCP_LOCAL_MEMBERS configuration");
  }
}
