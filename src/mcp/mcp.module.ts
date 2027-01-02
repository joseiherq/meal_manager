import type { DynamicModule, OnApplicationShutdown } from "@nestjs/common";
import { All, Controller, Inject, Module, Req, Res } from "@nestjs/common";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import type { Request, Response } from "express";
import { openPantryPersistence } from "../pantry/infrastructure/drizzle-pantry";
import { readLocalIdentity } from "./local-identity";
import type { McpIdentity } from "./local-identity";
import { registerPantryTools } from "./pantry-tools";

const identityProvider = Symbol("MCP identity");
const pantryProvider = Symbol("MCP pantry");

class McpPantry implements OnApplicationShutdown {
  constructor(readonly persistence: ReturnType<typeof openPantryPersistence>) {}

  async onApplicationShutdown(): Promise<void> {
    await this.persistence.close();
  }
}

@Controller("mcp")
class McpController {
  private readonly quota = new Map<string, number>();
  private windowEnds = 0;

  constructor(
    @Inject(identityProvider) private readonly identity: McpIdentity,
    @Inject(pantryProvider) private readonly pantry: McpPantry,
  ) {}

  @All()
  async handle(
    @Req() request: Request,
    @Res() response: Response,
  ): Promise<void> {
    response.set("Cache-Control", "no-store");
    if (
      !/^(?:127\.0\.0\.1|localhost)(?::\d{1,5})?$/.test(
        request.headers.host ?? "",
      ) ||
      request.headers.origin !== undefined
    ) {
      response.status(403).end();
      return;
    }
    const member = this.identity.authenticate(request.headers.authorization);
    if (!member) {
      response.set("WWW-Authenticate", 'Bearer realm="meal-manager-local"');
      response.status(401).end();
      return;
    }
    if (member.access === "none") {
      response.status(403).end();
      return;
    }
    if (request.method !== "POST") {
      response.set("Allow", "POST").status(405).end();
      return;
    }
    const now = performance.now();
    if (now >= this.windowEnds) {
      this.windowEnds = now + 60_000;
      this.quota.clear();
    }
    const count = this.quota.get(member.scope.actorId) ?? 0;
    if (count >= 120) {
      response.set(
        "Retry-After",
        String(Math.ceil((this.windowEnds - now) / 1000)),
      );
      response.status(429).end();
      return;
    }
    this.quota.set(member.scope.actorId, count + 1);

    // Keep Nest's general body parsers disabled. The SDK reads and validates
    // this route's JSON-RPC body, including streamed bodies and protocol headers.
    const transport = new StreamableHTTPServerTransport({
      sessionIdGenerator: undefined,
      enableJsonResponse: true,
      maxRequestBodySize: 16 * 1024,
    });
    const server = new McpServer({
      name: "meal-manager-pantry",
      version: "0.1.0",
    });
    registerPantryTools(server, this.pantry.persistence.pantry, member);
    try {
      await server.connect(transport);
      await transport.handleRequest(request, response);
    } finally {
      await server.close();
    }
  }
}

@Module({})
export class McpModule {
  static local(environment: NodeJS.ProcessEnv, members: string): DynamicModule {
    // Validate identity before Nest initializes the connection provider.
    const identity = readLocalIdentity(members);
    return {
      module: McpModule,
      controllers: [McpController],
      providers: [
        { provide: identityProvider, useValue: identity },
        {
          provide: pantryProvider,
          useFactory: () => new McpPantry(openPantryPersistence(environment)),
        },
      ],
    };
  }
}
