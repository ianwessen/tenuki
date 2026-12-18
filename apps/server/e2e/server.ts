// The server as the end-to-end tests run it: the same app as production, with a clock the tests
// can move and a way to empty it. Production's main.ts never imports this file.
import { createApp } from '../src/app.ts'
import { testAuthConfig } from '../src/testing.ts'

const HOUR = 60 * 60 * 1000
const limits = { maxGames: 100, endedKeepMs: HOUR, idleKeepMs: 24 * HOUR }

let offset = 0 // how far the tests have moved the clock
const now = () => Date.now() + offset

const origins = (process.env.ORIGINS ?? 'http://localhost:4173').split(',')
const tenuki = createApp({ origins, limits, secureCookies: false, now, ...testAuthConfig() })

// Playwright waits for this before it starts the tests.
tenuki.app.get('/__test/ready', (_req, res) => void res.json({ ready: true }))

tenuki.app.post('/__test/advance', (req, res) => {
  const ms = Number(req.query.ms)
  if (!Number.isFinite(ms) || ms < 0) {
    res.status(400).json({ error: 'ms must be a number of milliseconds, 0 or more' })
    return
  }
  offset += ms
  res.json({ offset })
})

tenuki.app.post('/__test/reset', (_req, res) => {
  // Everything is older than "now + 1" with nothing kept, so every game is dropped.
  tenuki.store.sweep(now() + 1, { ...limits, endedKeepMs: 0, idleKeepMs: 0 })
  offset = 0
  res.json({ offset })
})

const url = await tenuki.listen(Number(process.env.PORT ?? 3001))
console.log(`Tenuki e2e server listening at ${url}, for ${origins.join(', ')}`)
