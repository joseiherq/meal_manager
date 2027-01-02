import { defineConfig } from "drizzle-kit";

export default defineConfig({
  dialect: "postgresql",
  schema: "./src/pantry/infrastructure/schema.ts",
  out: "./db/migrations",
});
