import postgres from "postgres";

export type SqlClient = postgres.Sql;
export type TxClient = postgres.TransactionSql;
export type DbClient = SqlClient | TxClient;

const POOL_VERSION = 3;

const globalForPg = globalThis as typeof globalThis & {
  __svcPgSql?: SqlClient;
  __svcPgSqlVersion?: number;
};

export function isDatabaseConfigured(): boolean {
  return Boolean(process.env.DATABASE_URL?.trim());
}

export function getSql(): SqlClient {
  if (globalForPg.__svcPgSql && globalForPg.__svcPgSqlVersion === POOL_VERSION) {
    return globalForPg.__svcPgSql;
  }

  const connectionString = process.env.DATABASE_URL?.trim();
  if (!connectionString) {
    throw new Error(
      "DATABASE_URL is not configured. Copy .env.example to .env.local and provide your Supabase PostgreSQL Transaction Pooler URL."
    );
  }

  const useSsl = process.env.DATABASE_SSL !== "false";

  const sql = postgres(connectionString, {
    // Required for Supabase Transaction Pooler (PgBouncer port 6543)
    prepare: false,
    // Skip extra pg_type metadata round-trip on every new connection
    fetch_types: false,
    // Allow parallel Server Component queries without stalling on one socket
    max: Number(process.env.DATABASE_POOL_MAX ?? 10),
    idle_timeout: 20,
    // Fail fast on dead/half-closed cold sockets or stalled pool queues
    connect_timeout: 6,
    queue_timeout: 5,
    // Driver-level ceiling (seconds) compatible with postgres.js v4 & PgBouncer
    // (no unsupported startup session options like `-c statement_timeout=...`)
    query_timeout: 12,
    max_lifetime: 60 * 5,
    ssl: useSsl ? "require" : false,
  });

  globalForPg.__svcPgSql = sql;
  globalForPg.__svcPgSqlVersion = POOL_VERSION;
  return sql;
}

/**
 * Bounds waiting time for a read-only public database call so a stalled
 * socket cannot hang a streamed Server Component.
 *
 * NOTE: Promise.race() stops waiting for the caller only; it does NOT
 * forcibly cancel an in-flight PostgreSQL statement or abandon transactions.
 * Driver-level bounds (connect_timeout=6s, queue_timeout=5s, query_timeout=12s)
 * handle underlying connection cleanup. Use strictly on read-only public reads.
 */
export async function withDbTimeout<T>(
  promise: Promise<T>,
  timeoutMs = 5000,
  label = "db_query"
): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeoutPromise = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      reject(new Error(`DB_TIMEOUT:${label}:${timeoutMs}ms`));
    }, timeoutMs);
  });
  try {
    return await Promise.race([promise, timeoutPromise]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

export async function runInTransaction<T>(
  fn: (tx: TxClient) => Promise<T>
): Promise<T> {
  const sql = getSql();
  const result = await sql.begin(async (tx) => fn(tx));
  return result as T;
}

export function toNumber(value: unknown): number {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string") {
    const parsed = Number.parseFloat(value);
    return Number.isFinite(parsed) ? parsed : 0;
  }
  return 0;
}

export function toIsoStringSafe(value: unknown): string {
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? new Date().toISOString() : value.toISOString();
  }
  if (typeof value === "string" && value.trim()) {
    const parsed = new Date(value);
    if (!Number.isNaN(parsed.getTime())) return parsed.toISOString();
    // Handle PostgreSQL space-separated format ("YYYY-MM-DD HH:mm:ss+00")
    const normalized = new Date(value.replace(" ", "T"));
    if (!Number.isNaN(normalized.getTime())) return normalized.toISOString();
    return value;
  }
  return new Date().toISOString();
}

export async function hasAnyAdmin(): Promise<boolean> {
  if (!isDatabaseConfigured()) return false;
  try {
    const sql = getSql();
    const rows = await sql<{ count: string }[]>`
      SELECT COUNT(*)::text AS count
      FROM users
      WHERE role = 'ADMIN' AND status = 'ACTIVE'
    `;
    return Number.parseInt(rows[0]?.count ?? "0", 10) > 0;
  } catch {
    return false;
  }
}
