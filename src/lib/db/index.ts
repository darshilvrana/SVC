import postgres from "postgres";

export type SqlClient = postgres.Sql;
export type TxClient = postgres.TransactionSql;
export type DbClient = SqlClient | TxClient;

const globalForPg = globalThis as typeof globalThis & {
  __svcPgSql?: SqlClient;
};

export function isDatabaseConfigured(): boolean {
  return Boolean(process.env.DATABASE_URL?.trim());
}

export function getSql(): SqlClient {
  if (globalForPg.__svcPgSql) {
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
    // Keep pool compact for serverless deployments
    max: Number(process.env.DATABASE_POOL_MAX ?? 5),
    idle_timeout: 20,
    connect_timeout: 15,
    ssl: useSsl ? "require" : false,
  });

  globalForPg.__svcPgSql = sql;
  return sql;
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
