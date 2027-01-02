import type { NestExpressApplication } from "@nestjs/platform-express";
import { createApp } from "../../src/app";

describe("HTTP application", () => {
  let app: NestExpressApplication;
  let url: string;

  beforeAll(async () => {
    app = await createApp();
    await app.listen(0, "127.0.0.1");
    url = await app.getUrl();
  });

  afterAll(async () => {
    await app?.close();
  });

  it("reports process liveness", async () => {
    const response = await fetch(`${url}/health`);
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(response.headers.get("x-powered-by")).toBeNull();
    expect(await response.json()).toEqual({ status: "ok" });
  });

  it("returns a generic 404 without reflecting the request path", async () => {
    const response = await fetch(`${url}/unknown-route`);
    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({
      statusCode: 404,
      message: "Not Found",
    });
  });
});
