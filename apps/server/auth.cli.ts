// Only used to generate the database tables: see docs/plans/20261214__plan__accounts.md, step 1.
// Run from apps/server: npx @better-auth/cli generate --config auth.cli.ts --output src/db/auth-schema.ts
import { createAuth } from './src/auth/index.ts'
import { openDatabase } from './src/db/index.ts'
import { memoryMailer } from './src/mail.ts'

export const auth = createAuth({
  db: openDatabase(':memory:').db,
  mailer: memoryMailer(),
  secret: 'only-for-generating-tables-not-a-secret',
  origins: [],
  secureCookies: false,
  rateLimit: false,
})
