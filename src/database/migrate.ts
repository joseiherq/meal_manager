import { applyMigrations } from "./migrations";
import { openPostgresPool } from "./postgres";

async function main(): Promise<void> {
  const pool = openPostgresPool(process.env, "DATABASE_MIGRATION_URL");
  try {
    await applyMigrations(pool);
    console.log(JSON.stringify({ event: "database_migrations_applied" }));
  } finally {
    await pool.end();
  }
}

void main().catch(() => {
  console.error(JSON.stringify({ event: "database_migrations_failed" }));
  process.exitCode = 1;
});
