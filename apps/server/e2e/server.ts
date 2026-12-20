// The server as the end-to-end tests run it: the same app as production, with a clock the tests
// can move, a way to empty it, and emails kept so that tests can read them. Production's main.ts never
// imports this file.
import { createApp } from '../src/app.ts'
import { account, attempt, session, user, verification } from '../src/db/schema.ts'
import { testAuthConfig } from '../src/testing.ts'

const HOUR = 60 * 60 * 1000
const limits = { maxGames: 100, endedKeepMs: HOUR, idleKeepMs: 24 * HOUR }

// The clock. Links, sessions and the limits on attempts all read the time through `Date`, and the
// game code reads it through `now`, so moving `Date` itself moves all of them together.
let offset = 0 // how far the tests have moved the clock
const RealDate = Date
globalThis.Date = new Proxy(RealDate, {
  construct: (target, args) =>
    args.length === 0 ? new target(target.now() + offset) : new target(...(args as [])),
  get: (target, property, receiver) =>
    property === 'now' ? () => target.now() + offset : Reflect.get(target, property, receiver),
})
const now = () => Date.now()

const origins = (process.env.ORIGINS ?? 'http://localhost:4173').split(',')
const test = testAuthConfig()
const tenuki = createApp({ origins, limits, secureCookies: false, now, ...test })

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

// The emails sent so far, for one address or for all of them.
tenuki.app.get('/__test/emails', (req, res) => {
  const to = typeof req.query.to === 'string' ? req.query.to : null
  res.json(to === null ? test.mailer.sent() : test.mailer.sentTo(to))
})

tenuki.app.post('/__test/reset', (_req, res) => {
  // Everything is older than "now + 1" with nothing kept, so every game is dropped.
  tenuki.store.sweep(now() + 1, { ...limits, endedKeepMs: 0, idleKeepMs: 0 })
  // Every account, session, link and failed attempt, and every email.
  ;[attempt, verification, session, account, user].forEach((table) => test.db.delete(table).run())
  test.mailer.clear()
  offset = 0
  res.json({ offset })
})

const url = await tenuki.listen(Number(process.env.PORT ?? 3001))
console.log(`Tenuki e2e server listening at ${url}, for ${origins.join(', ')}`)
