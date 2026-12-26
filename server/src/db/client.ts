import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres'
import { Pool } from 'pg'
import * as schema from './schema.js'

export type AppDb = NodePgDatabase<typeof schema>

export interface DatabaseHandle {
  pool: Pool
  db: AppDb
  close: () => Promise<void>
}

export async function createDatabase(databaseUrl: string): Promise<DatabaseHandle> {
  const isLocal =
    databaseUrl.includes('127.0.0.1') ||
    databaseUrl.includes('localhost') ||
    databaseUrl.includes('sslmode=disable')

  const pool = new Pool({
    connectionString: databaseUrl,
    max: 10,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 10000,
    ...(isLocal ? {} : { ssl: { rejectUnauthorized: false } }),
  })

  await ensureSchema(pool)
  const db = drizzle(pool, { schema })

  return {
    pool,
    db,
    close: async () => {
      await pool.end()
    },
  }
}

async function ensureSchema(pool: Pool): Promise<void> {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS users (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      google_sub TEXT NOT NULL UNIQUE,
      email TEXT NOT NULL,
      name TEXT NOT NULL,
      avatar_url TEXT,
      role TEXT NOT NULL DEFAULT 'learner',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    ALTER TABLE users ADD COLUMN IF NOT EXISTS role TEXT NOT NULL DEFAULT 'learner';

    CREATE TABLE IF NOT EXISTS user_progress (
      user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      problem_slug TEXT NOT NULL,
      solved_at TIMESTAMPTZ,
      draft_files_json JSONB,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      PRIMARY KEY (user_id, problem_slug)
    );

    CREATE TABLE IF NOT EXISTS submissions (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      problem_slug TEXT NOT NULL,
      status TEXT NOT NULL,
      validation_passed BOOLEAN NOT NULL,
      check_results_json JSONB NOT NULL,
      files_json JSONB NOT NULL,
      duration_ms INTEGER,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE INDEX IF NOT EXISTS idx_submissions_user_problem_created
      ON submissions (user_id, problem_slug, created_at DESC);
  `)
}
