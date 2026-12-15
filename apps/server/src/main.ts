import { createApp } from './app.ts'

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

const app = createApp({
  origins,
  limits,
  secureCookies: process.env.NODE_ENV === 'production',
  now: Date.now,
})

// Rooms are also dropped when touched; this frees the ones nobody comes back to.
setInterval(() => app.store.sweep(Date.now(), limits), 60_000).unref()

const url = await app.listen(numberFromEnv('PORT', 3000))
console.log(`Tenuki server listening at ${url}, for ${origins.join(', ')}`)
