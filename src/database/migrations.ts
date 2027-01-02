import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import type { Pool } from "pg";

export async function applyMigrations(
  pool: Pool,
  migrationsFolder = "db/migrations",
): Promise<void> {
  const client = await pool.connect();
  try {
    await client.query("SET lock_timeout = '10s'");
    // Hold a session lock across Drizzle's migration history read and transaction.
    await client.query("SELECT pg_advisory_lock(181524, 1)");
    await migrate(drizzle(client), { migrationsFolder });
  } finally {
    // Closing this dedicated connection releases the lock even after failure.
    client.release(true);
  }
}
