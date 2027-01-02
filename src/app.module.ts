import { Module } from "@nestjs/common";
import type { DynamicModule } from "@nestjs/common";
import { HealthController } from "./http/health.controller";
import { McpModule } from "./mcp/mcp.module";

@Module({ controllers: [HealthController] })
export class AppModule {
  static configure(environment: NodeJS.ProcessEnv): DynamicModule {
    const members = environment.MCP_LOCAL_MEMBERS;
    return {
      module: AppModule,
      imports:
        members === undefined ? [] : [McpModule.local(environment, members)],
    };
  }
}
