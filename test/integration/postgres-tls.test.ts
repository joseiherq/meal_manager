import { readFileSync } from "node:fs";
import { getCACertificates, setDefaultCACertificates } from "node:tls";
import { openPostgresPool } from "../../src/database/postgres";

const defaultCAs = getCACertificates("default");

afterEach(() => {
  setDefaultCACertificates(defaultCAs);
});

function connect(host: string) {
  return openPostgresPool(
    {
      NODE_ENV: "production",
      DATABASE_URL: `postgresql://meal_runtime:local-runtime@${host}:${process.env.POSTGRES_TLS_TEST_PORT}/meal_manager?sslmode=verify-full`,
    },
    "DATABASE_URL",
  );
}

function trustTestRoot() {
  const testRoot = readFileSync(process.env.POSTGRES_TLS_TEST_CA ?? "", "utf8");
  setDefaultCACertificates([...defaultCAs, testRoot]);
}

test("accepts a trusted root and server-supplied intermediate for the configured DNS name", async () => {
  trustTestRoot();
  const pool = connect("localhost");
  try {
    const result = await pool.query<{ ssl: boolean }>(
      "SELECT ssl FROM pg_stat_ssl WHERE pid = pg_backend_pid()",
    );
    expect(result.rows).toEqual([{ ssl: true }]);
  } finally {
    await pool.end();
  }
});

test("rejects a server chain whose root is not trusted", async () => {
  const pool = connect("localhost");
  try {
    await expect(pool.query("SELECT 1")).rejects.toMatchObject({
      code: "UNABLE_TO_GET_ISSUER_CERT_LOCALLY",
    });
  } finally {
    await pool.end();
  }
});

test("rejects the trusted localhost certificate for a different configured host", async () => {
  trustTestRoot();
  const pool = connect("127.0.0.1");
  try {
    await expect(pool.query("SELECT 1")).rejects.toMatchObject({
      code: "ERR_TLS_CERT_ALTNAME_INVALID",
    });
  } finally {
    await pool.end();
  }
});
