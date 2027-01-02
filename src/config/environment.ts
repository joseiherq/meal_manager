export function readEnvironment(environment: NodeJS.ProcessEnv): {
  port: number;
} {
  const value = environment.PORT ?? "3000";
  const port = Number(value);

  if (
    !/^\d+$/.test(value) ||
    !Number.isInteger(port) ||
    port < 1 ||
    port > 65535
  ) {
    throw new Error("PORT must be an integer between 1 and 65535");
  }

  return { port };
}
