import { index, integer, sqliteTable, text } from 'drizzle-orm/sqlite-core'

/**
 * One failed attempt, for the limiter. Better Auth's own tables are added when its schema is
 * generated; these are the ones we own.
 */
export const attempt = sqliteTable(
  'attempt',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    key: text('key').notNull(), // what is being limited: an account, an identifier, an address
    at: integer('at').notNull(), // when, in milliseconds
  },
  (table) => [index('attempt_key_idx').on(table.key)],
)
