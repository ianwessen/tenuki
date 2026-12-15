import { defineConfig } from 'drizzle-kit'

// Only used to generate migrations: `npx drizzle-kit generate` from apps/server.
export default defineConfig({
  dialect: 'sqlite',
  schema: './src/db/schema.ts',
  out: './drizzle',
})
