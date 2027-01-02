import { ConsoleLogger } from "@nestjs/common";
import { createApp } from "./app";
import { readEnvironment } from "./config/environment";

const logger = new ConsoleLogger("Bootstrap", { json: true });

async function bootstrap(): Promise<void> {
  let port: number;
  try {
    ({ port } = readEnvironment(process.env));
  } catch {
    logger.error({
      event: "invalid_configuration",
      message: "PORT must be an integer between 1 and 65535",
    });
    process.exitCode = 1;
    return;
  }

  const app = await createApp();
  try {
    const host =
      process.env.MCP_LOCAL_MEMBERS === undefined ? "0.0.0.0" : "127.0.0.1";
    await app.listen(port, host);
  } catch (error) {
    await app.close();
    throw error;
  }

  logger.log({ event: "listening", port });
}

void bootstrap().catch(() => {
  logger.error({ event: "startup_failed" });
  process.exitCode = 1;
});
