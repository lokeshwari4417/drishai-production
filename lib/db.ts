import fs from "node:fs";
import path from "node:path";
import {
  Pool,
  type PoolClient,
  type PoolConfig,
  type QueryResult,
  type QueryResultRow,
} from "pg";

const globalForPg = globalThis as unknown as {
  __drishaiPgPool?: Pool;
};

/**
 * Loads the Supabase root CA certificate for strict TLS verification (`verify-full`).
 * Checks SUPABASE_CA_CERT_PATH / PGSSLROOTCERT first, then falls back to the
 * repository-bundled Supabase Root 2021 CA certificate.
 */
function loadSupabaseCaCert(): string {
  const candidates = [
    process.env.SUPABASE_CA_CERT_PATH,
    process.env.PGSSLROOTCERT,
    path.join(process.cwd(), "supabase", "certs", "prod-ca-2021.crt"),
  ].filter((p): p is string => Boolean(p && p.trim()));

  for (const certPath of candidates) {
    if (fs.existsSync(certPath)) {
      return fs.readFileSync(certPath, "utf8");
    }
  }

  throw new Error(
    "Supabase root CA certificate not found. Expected supabase/certs/prod-ca-2021.crt or SUPABASE_CA_CERT_PATH."
  );
}

/**
 * Parses DATABASE_URL safely into explicit PoolConfig fields so TLS CA settings
 * are never overridden by pg-connection-string's sslmode parsing.
 */
function buildPoolConfig(): PoolConfig {
  const rawUrl = process.env.DATABASE_URL?.trim();
  if (!rawUrl) {
    throw new Error("DATABASE_URL is not configured in server environment variables.");
  }

  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new Error("DATABASE_URL is not a valid database connection URI.");
  }

  if (parsed.protocol !== "postgres:" && parsed.protocol !== "postgresql:") {
    throw new Error(
      `Unsupported DATABASE_URL protocol "${parsed.protocol}". Expected postgresql:// for Supabase PostgreSQL.`
    );
  }

  const sslMode = parsed.searchParams.get("sslmode")?.toLowerCase();
  const sslConfig: PoolConfig["ssl"] =
    sslMode === "disable"
      ? false
      : {
          rejectUnauthorized: true,
          ca: loadSupabaseCaCert(),
        };

  return {
    host: parsed.hostname,
    port: parsed.port ? Number(parsed.port) : 5432,
    database: parsed.pathname.replace(/^\//, "") || "postgres",
    user: decodeURIComponent(parsed.username),
    password: decodeURIComponent(parsed.password),
    ssl: sslConfig,
    max: Number(process.env.PG_POOL_MAX || 10),
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 10_000,
  };
}

function createPool(): Pool {
  const pool = new Pool(buildPoolConfig());

  pool.on("error", (err) => {
    // Log only sanitized error details; never log connection strings or credentials.
    const code = (err as { code?: string }).code ?? "PG_POOL_ERROR";
    console.error(`[db] Unexpected idle PostgreSQL client error (${code}): ${err.message}`);
  });

  return pool;
}

/**
 * Returns the singleton PostgreSQL connection pool (safe across Next.js HMR reloads).
 */
export function getPool(): Pool {
  if (!globalForPg.__drishaiPgPool) {
    const pool = createPool();
    if (process.env.NODE_ENV !== "production") {
      globalForPg.__drishaiPgPool = pool;
    }
    return pool;
  }
  return globalForPg.__drishaiPgPool;
}

/**
 * Executes a parameterized SQL query against the PostgreSQL pool.
 */
export async function query<T extends QueryResultRow = QueryResultRow>(
  text: string,
  params: readonly unknown[] = []
): Promise<QueryResult<T>> {
  const pool = getPool();
  return pool.query<T>(text, params as unknown[]);
}

/**
 * Runs a callback inside an explicit PostgreSQL transaction with automatic
 * COMMIT on success and ROLLBACK on error.
 */
export async function withTransaction<T>(
  fn: (client: PoolClient) => Promise<T>
): Promise<T> {
  const client = await getPool().connect();
  try {
    await client.query("BEGIN");
    const result = await fn(client);
    await client.query("COMMIT");
    return result;
  } catch (err) {
    try {
      await client.query("ROLLBACK");
    } catch (rollbackErr) {
      console.error(
        `[db] Transaction rollback error: ${
          rollbackErr instanceof Error ? rollbackErr.message : "Unknown error"
        }`
      );
    }
    throw err;
  } finally {
    client.release();
  }
}

/**
 * Verifies live database connectivity without exposing credentials.
 */
export async function checkDatabaseHealth(): Promise<{
  ok: boolean;
  database?: string;
  timestamp?: string;
  error?: string;
}> {
  try {
    const res = await query<{ db: string; now: Date }>(
      "SELECT current_database() AS db, NOW() AS now;"
    );
    const row = res.rows[0];
    return {
      ok: true,
      database: row?.db,
      timestamp: row?.now ? new Date(row.now).toISOString() : undefined,
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Database connection failed",
    };
  }
}

/**
 * Cleanly drains the pool (primarily for CLI scripts and graceful shutdown).
 */
export async function closePool(): Promise<void> {
  if (globalForPg.__drishaiPgPool) {
    const pool = globalForPg.__drishaiPgPool;
    globalForPg.__drishaiPgPool = undefined;
    await pool.end();
  }
}
