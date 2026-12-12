import { mkdirSync, readFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Config } from '../config.ts';

export type Row = Record<string, any>;
export interface Db {
  kind: 'sqlite' | 'postgres';
  /** SQL uses $1, $2 ... placeholders, each used once and in order. */
  query<T extends Row = Row>(sql: string, params?: unknown[]): Promise<T[]>;
  close(): Promise<void>;
}

function schemaStatements(): string[] {
  // Works from source (server/db) and from the bundle (dist/server).
  const here = dirname(fileURLToPath(import.meta.url));
  const sql = readFileSync(`${here}/schema.sql`, 'utf8');
  return sql.split(';').map((s) => s.trim()).filter(Boolean);
}

export async function migrate(db: Db): Promise<void> {
  for (const statement of schemaStatements()) await db.query(statement);
  if (db.kind === 'postgres') {
    // Supabase exposes tables through its public REST API unless RLS is on. No policies are
    // defined, so only this server (the table owner) can read or write.
    for (const statement of schemaStatements()) {
      const m = /^CREATE TABLE IF NOT EXISTS (\w+)/.exec(statement);
      if (m) await db.query(`ALTER TABLE ${m[1]} ENABLE ROW LEVEL SECURITY`);
    }
  }
}

async function openSqlite(path: string): Promise<Db> {
  const { DatabaseSync } = await import('node:sqlite');
  if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true });
  const raw = new DatabaseSync(path);
  raw.exec('PRAGMA foreign_keys = ON');
  return {
    kind: 'sqlite',
    async query(sql, params = []) {
      const statement = raw.prepare(sql.replace(/\$\d+/g, '?'));
      return statement.all(...(params as any[])) as any[];
    },
    async close() { raw.close(); },
  };
}

async function openPostgres(url: string, ssl: boolean): Promise<Db> {
  const moduleName = 'pg';
  let pg: any;
  try { pg = (await import(moduleName)).default; }
  catch { throw new Error('DATABASE_URL is set but the "pg" package is missing. Run: npm install pg'); }
  const pool = new pg.Pool({ connectionString: url, ssl: ssl ? { rejectUnauthorized: true } : undefined });
  return {
    kind: 'postgres',
    async query(sql, params = []) { return (await pool.query(sql, params)).rows; },
    async close() { await pool.end(); },
  };
}

export function openDb(config: Config): Promise<Db> {
  return config.databaseUrl ? openPostgres(config.databaseUrl, config.databaseSsl) : openSqlite(config.sqlitePath);
}
