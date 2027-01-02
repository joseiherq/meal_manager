import "reflect-metadata";
import { HttpAdapterHost, NestFactory } from "@nestjs/core";
import type { NestExpressApplication } from "@nestjs/platform-express";
import { AppModule } from "./app.module";
import { HttpExceptionFilter } from "./http/http-exception.filter";

export async function createApp(
  environment = process.env,
): Promise<NestExpressApplication> {
  const app = await NestFactory.create<NestExpressApplication>(
    AppModule.configure(environment),
    {
      abortOnError: false,
      bodyParser: false,
      logger: false,
    },
  );
  app.disable("x-powered-by");
  app.useGlobalFilters(new HttpExceptionFilter(app.get(HttpAdapterHost)));
  app.enableShutdownHooks();
  return app;
}
