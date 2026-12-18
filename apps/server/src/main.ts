import { createApp } from './app.ts'
import { openDatabase } from './db/index.ts'
import { consoleMailer } from './mail.ts'

const HOUR = 60 * 60 * 1000

const numberFromEnv = (name: string, fallback: number): number => {
  const value = Number(process.env[name])
  return process.env[name] && Number.isFinite(value) ? value : fallback
}

const origins = (process.env.ORIGINS ?? '')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean)

if (origins.length === 0) {
  console.error(
    'ORIGINS is required: a comma-separated list of the origins that may call the server.',
  )
  process.exit(1)
}

const limits = {
  maxGames: numberFromEnv('MAX_GAMES', 100),
  endedKeepMs: numberFromEnv('ENDED_KEEP_MS', HOUR),
  idleKeepMs: numberFromEnv('IDLE_KEEP_MS', 24 * HOUR),
}

const production = process.env.NODE_ENV === 'production'

// In production these must be set on purpose. In development, fixed values keep `npm run dev` simple.
const secret =
  process.env.BETTER_AUTH_SECRET ?? (production ? '' : 'development-only-secret-not-for-real-use')
const baseURL = process.env.BETTER_AUTH_URL

if (production && (secret.length < 32 || !baseURL)) {
  console.error(
    "In production, BETTER_AUTH_SECRET (32 characters or more) and BETTER_AUTH_URL (this server's public address) are required.",
  )
  process.exit(1)
}
if (production) {
  // The email provider is not chosen yet (docs/HANDOFF.md, open question 1). Printing emails to the log,
  // links included, is for development only.
  console.error('There is no email provider yet, so the server cannot run in production.')
  process.exit(1)
}

const { db } = openDatabase(process.env.DATABASE_PATH ?? 'data/tenuki.db')

const app = createApp({
  origins,
  limits,
  secureCookies: production,
  now: Date.now,
  db,
  mailer: consoleMailer(),
  authSecret: secret,
  baseURL,
  rateLimit: production,
})

// Rooms are also dropped when touched; this frees the ones nobody comes back to.
setInterval(() => app.store.sweep(Date.now(), limits), 60_000).unref()

const url = await app.listen(numberFromEnv('PORT', 3000))
console.log(`Tenuki server listening at ${url}, for ${origins.join(', ')}`)
