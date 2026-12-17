// Accès à la base : PostgreSQL en production, PGlite (Postgres en mémoire) dans les tests.
import pg from 'pg';

export interface Db {
  query<R = Record<string, unknown>>(sql: string, params?: unknown[]): Promise<{ rows: R[] }>;
}

export function pgDb(url: string): Db & { end(): Promise<void> } {
  const pool = new pg.Pool({ connectionString: url, max: 5 });
  return {
    query: async <R>(sql: string, params?: unknown[]) => ({ rows: (await pool.query(sql, params)).rows as R[] }),
    end: () => pool.end(),
  };
}

const SCHEMA = `
CREATE TABLE IF NOT EXISTS users (
  id SERIAL PRIMARY KEY,
  pseudo TEXT NOT NULL,
  pseudo_lc TEXT NOT NULL UNIQUE,
  pass_hash TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  profile JSONB,
  saved_at BIGINT NOT NULL DEFAULT 0,
  champion JSONB,
  stats JSONB,
  pending_gold INTEGER NOT NULL DEFAULT 0,
  recruited INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at TIMESTAMPTZ NOT NULL
);
CREATE TABLE IF NOT EXISTS friendships (
  a INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  b INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  requester INTEGER NOT NULL,
  accepted BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (a, b),
  CHECK (a < b)
);
CREATE TABLE IF NOT EXISTS history (
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  day DATE NOT NULL,
  ilvl INTEGER NOT NULL,
  best_key INTEGER NOT NULL,
  raid INTEGER NOT NULL,
  PRIMARY KEY (user_id, day)
);
`;

/** Crée les tables si besoin (idempotent). */
export async function migrate(db: Db) {
  for (const stmt of SCHEMA.split(';').map(s => s.trim()).filter(Boolean)) await db.query(stmt);
}
