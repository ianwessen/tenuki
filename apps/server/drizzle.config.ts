import { defineConfig } from 'drizzle-kit'

// Generates migrations (`npx drizzle-kit generate`) and opens the dev database in a browser
// (`npm run db:studio` from the repo root). Run both from apps/server, or through the scripts.
export default defineConfig({
  dialect: 'sqlite',
  schema: './src/db/schema.ts',
  out: './drizzle',
  dbCredentials: { url: process.env.DATABASE_PATH ?? 'data/tenuki.db' },
})
