import { mkdirSync } from 'node:fs'
import { dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import Database from 'better-sqlite3'
import { drizzle, type BetterSQLite3Database } from 'drizzle-orm/better-sqlite3'
import { migrate } from 'drizzle-orm/better-sqlite3/migrator'
import * as schema from './schema.ts'

const MIGRATIONS = fileURLToPath(new URL('../../drizzle', import.meta.url))

export type Db = BetterSQLite3Database<typeof schema>

/**
 * Opens the database at `path`, or an empty one in memory for ':memory:', and brings its tables up
 * to date. Opening the same file again is safe: migrations that were applied are skipped.
 */
export function openDatabase(path: string): { db: Db; close: () => void } {
  if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true })
  const sqlite = new Database(path)
  sqlite.pragma('foreign_keys = ON')
  if (path !== ':memory:') sqlite.pragma('journal_mode = WAL')
  const db = drizzle(sqlite, { schema })
  migrate(db, { migrationsFolder: MIGRATIONS })
  return { db, close: () => void sqlite.close() }
}
