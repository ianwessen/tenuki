import { createResponse, joinResponse, restError } from '@tenuki/protocol'
import { afterEach, describe, expect, it } from 'vitest'
import { createApp, type Config } from './app.ts'
import { testAuthConfig } from './testing.ts'
import { COOKIE_NAME } from './guest.ts'

const WEB = 'http://web.test'
const HOUR = 60 * 60 * 1000

let clock = 0
const baseConfig = (): Config => ({
  origins: [WEB],
  limits: { maxGames: 100, endedKeepMs: HOUR, idleKeepMs: 24 * HOUR },
  secureCookies: false,
  now: () => clock,
  ...testAuthConfig(),
})

const running: Array<{ close: () => Promise<void> }> = []

async function start(overrides: Partial<Config> = {}) {
  const app = createApp({ ...baseConfig(), ...overrides })
  const url = await app.listen(0)
  running.push(app)
  return url
}

afterEach(async () => {
  await Promise.all(running.splice(0).map((app) => app.close()))
  clock = 0
})

const post = (url: string, path: string, headers: Record<string, string> = { origin: WEB }) =>
  fetch(`${url}${path}`, { method: 'POST', headers })

/** The `name=value` part of the Set-Cookie header, ready to send back. */
const cookieFrom = (response: Response) => response.headers.get('set-cookie')?.split(';')[0]

const create = async (url: string, headers: Record<string, string> = { origin: WEB }) => {
  const response = await post(url, '/games', headers)
  return { response, ...createResponse.parse(await response.json()) }
}

describe('POST /games', () => {
  it('creates a game and issues the guest cookie', async () => {
    const url = await start()
    const { response, gameId } = await create(url)
    expect(response.status).toBe(201)
    expect(gameId.length).toBeGreaterThanOrEqual(22)
    expect(response.headers.get('set-cookie')).toMatch(
      new RegExp(`^${COOKIE_NAME}=[\\w-]{43}; Max-Age=604800; Path=/; HttpOnly; SameSite=Lax$`),
    )
  })

  it('gives each game its own long id', async () => {
    const url = await start()
    const [a, b] = [await create(url), await create(url)]
    expect(a.gameId).not.toBe(b.gameId)
  })

  it('marks the cookie Secure when configured', async () => {
    const url = await start({ secureCookies: true })
    const { response } = await create(url)
    expect(response.headers.get('set-cookie')).toMatch(/; Secure$/)
  })

  it('keeps the cookie a browser already has, and does not set it again', async () => {
    const url = await start()
    const first = await create(url)
    const cookie = cookieFrom(first.response)!
    const second = await create(url, { origin: WEB, cookie })
    expect(second.response.headers.get('set-cookie')).toBeNull()
  })

  it('replaces a cookie of the wrong shape', async () => {
    const url = await start()
    const { response } = await create(url, { origin: WEB, cookie: `${COOKIE_NAME}=nonsense` })
    expect(cookieFrom(response)).toMatch(new RegExp(`^${COOKIE_NAME}=[\\w-]{43}$`))
  })
})

describe('POST /games/:id/join', () => {
  it('gives the creator Black again', async () => {
    const url = await start()
    const created = await create(url)
    const cookie = cookieFrom(created.response)!
    const response = await post(url, `/games/${created.gameId}/join`, { origin: WEB, cookie })
    expect(response.status).toBe(200)
    expect(joinResponse.parse(await response.json())).toEqual({ seat: 'black' })
    expect(response.headers.get('set-cookie')).toBeNull()
  })

  it('gives the first other browser White, and a cookie', async () => {
    const url = await start()
    const { gameId } = await create(url)
    const response = await post(url, `/games/${gameId}/join`)
    expect(response.status).toBe(200)
    expect(joinResponse.parse(await response.json())).toEqual({ seat: 'white' })
    expect(cookieFrom(response)).toMatch(new RegExp(`^${COOKIE_NAME}=`))
  })

  it('gives White their seat back, and turns a third browser away', async () => {
    const url = await start()
    const { gameId } = await create(url)
    const white = await post(url, `/games/${gameId}/join`)
    const cookie = cookieFrom(white)!

    const again = await post(url, `/games/${gameId}/join`, { origin: WEB, cookie })
    expect(joinResponse.parse(await again.json())).toEqual({ seat: 'white' })

    const third = await post(url, `/games/${gameId}/join`)
    expect(third.status).toBe(409)
    expect(restError.parse(await third.json())).toEqual({ reason: 'full' })
    expect(third.headers.get('set-cookie')).toBeNull()
  })

  it('says a game that does not exist is gone', async () => {
    const url = await start()
    const response = await post(url, '/games/does-not-exist/join')
    expect(response.status).toBe(404)
    expect(restError.parse(await response.json())).toEqual({ reason: 'gone' })
  })

  it('says a game with no activity for a day is gone', async () => {
    const url = await start()
    const { gameId } = await create(url)
    clock = 23 * HOUR
    expect((await post(url, `/games/${gameId}/join`)).status).toBe(200)
    clock = 48 * HOUR
    expect((await post(url, `/games/${gameId}/join`)).status).toBe(404)
  })
})

describe('capacity', () => {
  it('refuses a new game at the limit and leaves the others alone', async () => {
    const url = await start({ limits: { ...baseConfig().limits, maxGames: 2 } })
    const first = await create(url)
    await create(url)

    const refused = await post(url, '/games')
    expect(refused.status).toBe(503)
    expect(restError.parse(await refused.json())).toEqual({ reason: 'busy' })

    expect((await post(url, `/games/${first.gameId}/join`)).status).toBe(200)
  })

  it('makes room again once games are gone', async () => {
    const url = await start({ limits: { ...baseConfig().limits, maxGames: 1 } })
    await create(url)
    expect((await post(url, '/games')).status).toBe(503)
    clock = 25 * HOUR
    expect((await post(url, '/games')).status).toBe(201)
  })
})

describe('origin', () => {
  it('refuses a POST from another site, or with no Origin, and creates nothing', async () => {
    const url = await start({ limits: { ...baseConfig().limits, maxGames: 1 } })
    const foreign = await post(url, '/games', { origin: 'https://evil.test' })
    expect(foreign.status).toBe(403)
    expect(restError.parse(await foreign.json())).toEqual({ reason: 'forbidden' })
    expect((await post(url, '/games', {})).status).toBe(403)
    expect(foreign.headers.get('set-cookie')).toBeNull()

    // The refused requests used no capacity.
    expect((await post(url, '/games')).status).toBe(201)
  })

  it('refuses a join from another site even with the right cookie', async () => {
    const url = await start()
    const created = await create(url)
    const cookie = cookieFrom(created.response)!
    const response = await post(url, `/games/${created.gameId}/join`, {
      origin: 'https://evil.test',
      cookie,
    })
    expect(response.status).toBe(403)
  })

  it('allows credentials only for the listed origin', async () => {
    const url = await start()
    const allowed = await post(url, '/games', { origin: WEB })
    expect(allowed.headers.get('access-control-allow-origin')).toBe(WEB)
    expect(allowed.headers.get('access-control-allow-credentials')).toBe('true')

    const foreign = await post(url, '/games', { origin: 'https://evil.test' })
    expect(foreign.headers.get('access-control-allow-origin')).toBeNull()
  })
})
