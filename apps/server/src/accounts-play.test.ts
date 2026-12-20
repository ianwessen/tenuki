import type { Action, ClientToServerEvents, GameView, ServerToClientEvents } from '@tenuki/protocol'
import { io, type Socket } from 'socket.io-client'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { createApp } from './app.ts'
import { session } from './db/schema.ts'
import { testAuthConfig } from './testing.ts'

const WEB = 'http://web.test'
const HOUR = 60 * 60 * 1000
const GOOD = 'a good password'

type Client = Socket<ServerToClientEvents, ClientToServerEvents>

let test: ReturnType<typeof testAuthConfig>
let tenuki: ReturnType<typeof createApp>
let url: string
const sockets: Client[] = []

beforeEach(async () => {
  test = testAuthConfig()
  tenuki = createApp({
    origins: [WEB],
    limits: { maxGames: 100, endedKeepMs: HOUR, idleKeepMs: 24 * HOUR },
    secureCookies: false,
    now: Date.now,
    ...test,
  })
  url = await tenuki.listen(0)
})

afterEach(async () => {
  sockets.splice(0).forEach((socket) => socket.close())
  await tenuki.close()
})

const cookiesOf = (res: Response): string =>
  res.headers
    .getSetCookie()
    .map((line) => line.split(';')[0]!)
    .filter((pair) => !pair.endsWith('='))
    .join('; ')

const send = (method: 'GET' | 'POST', path: string, cookie?: string, body?: unknown) =>
  fetch(`${url}${path}`, {
    method,
    redirect: 'manual',
    headers: {
      origin: WEB,
      ...(body === undefined ? {} : { 'content-type': 'application/json' }),
      ...(cookie ? { cookie } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  })

/** Creates and confirms an account. Answers the cookie of the browser that is signed in. */
async function createAccount(email: string, username: string): Promise<string> {
  await send('POST', '/api/auth/sign-up/email', undefined, {
    email,
    password: GOOD,
    name: username,
    username,
    displayUsername: username,
    callbackURL: `${WEB}/#/confirmed`,
  })
  const link = /https?:\/\/\S+/.exec(test.mailer.sentTo(email).at(-1)!.text)![0]
  const { pathname, search } = new URL(link)
  return cookiesOf(await send('GET', `${pathname}${search}`))
}

/** Signs in again, as on another browser. Answers that browser's cookie. */
const signInAgain = async (email: string): Promise<string> =>
  cookiesOf(await send('POST', '/api/auth/sign-in/email', undefined, { email, password: GOOD }))

const cookieValue = (cookie: string, name: string) =>
  cookie
    .split('; ')
    .find((pair) => pair.startsWith(`${name}=`))
    ?.slice(name.length + 1)

const startGame = async (cookie?: string) => {
  const res = await send('POST', '/games', cookie)
  const { gameId } = (await res.json()) as { gameId: string }
  return { gameId, cookies: [cookie, cookiesOf(res)].filter(Boolean).join('; ') }
}

const joinGame = async (gameId: string, cookie?: string) => {
  const res = await send('POST', `/games/${gameId}/join`, cookie)
  return {
    status: res.status,
    body: (await res.json()) as { seat?: string },
    cookies: [cookie, cookiesOf(res)].filter(Boolean).join('; '),
  }
}

async function connect(cookie?: string): Promise<Client> {
  const socket: Client = io(url, {
    transports: ['websocket'],
    forceNew: true,
    reconnection: false,
    extraHeaders: { origin: WEB, ...(cookie ? { cookie } : {}) },
  })
  sockets.push(socket)
  await new Promise<void>((resolve, reject) => {
    socket.once('connect', resolve)
    socket.once('connect_error', reject)
  })
  return socket
}

const subscribe = (socket: Client, gameId: string) => socket.emitWithAck('subscribe', { gameId })
const play = (col: number, row: number): Action => ({ type: 'play', point: { col, row } })
const act = (socket: Client, gameId: string, action: Action) =>
  socket.emitWithAck('action', { gameId, action })
const disconnected = (socket: Client) =>
  new Promise<void>((resolve) =>
    socket.connected ? socket.once('disconnect', () => resolve()) : resolve(),
  )
const viewOf = async (socket: Client, gameId: string): Promise<GameView> => {
  const ack = await subscribe(socket, gameId)
  if (!ack.ok) throw new Error(`could not subscribe: ${ack.reason}`)
  return ack.view
}

describe('playing as an account', () => {
  it('shows an account by its username as typed, and a guest as "Guest"', async () => {
    const ana = await createAccount('ana@example.com', 'Ana_9')
    const { gameId } = await startGame(ana)
    const ben = await joinGame(gameId)
    expect(ben.body.seat).toBe('white')

    const anaView = await viewOf(await connect(ana), gameId)
    const benView = await viewOf(await connect(ben.cookies), gameId)
    expect(anaView.players).toEqual({ black: 'Ana_9', white: 'Guest' })
    expect(benView.players).toEqual({ black: 'Ana_9', white: 'Guest' })
  })

  it('shows two accounts by their usernames', async () => {
    const ana = await createAccount('ana@example.com', 'Ana_9')
    const bo = await createAccount('bo@example.com', 'bob')
    const { gameId } = await startGame(ana)
    expect((await joinGame(gameId, bo)).body.seat).toBe('white')
    expect((await viewOf(await connect(bo), gameId)).players).toEqual({
      black: 'Ana_9',
      white: 'bob',
    })
  })

  it('does not issue a guest cookie to a browser that is signed in', async () => {
    const ana = await createAccount('ana@example.com', 'Ana_9')
    const res = await send('POST', '/games', ana)
    expect(res.status).toBe(201)
    expect(res.headers.getSetCookie().filter((line) => line.startsWith('tenuki_guest'))).toEqual([])
  })

  it('does not let a third player, signed in or not, take a seat that is held', async () => {
    const ana = await createAccount('ana@example.com', 'Ana_9')
    const bo = await createAccount('bo@example.com', 'bob')
    const cy = await createAccount('cy@example.com', 'cyrus')
    const { gameId } = await startGame(ana)
    await joinGame(gameId, bo)
    expect((await joinGame(gameId, cy)).status).toBe(409)
    expect((await joinGame(gameId)).status).toBe(409)
  })

  it('plays a move as the account', async () => {
    const ana = await createAccount('ana@example.com', 'Ana_9')
    const { gameId } = await startGame(ana)
    await joinGame(gameId)
    const socket = await connect(ana)
    await subscribe(socket, gameId)
    expect(await act(socket, gameId, play(4, 4))).toEqual({ ok: true })
  })
})

describe('returning to a game from another browser', () => {
  it('gives the account its seat back, with the current board', async () => {
    const ana = await createAccount('ana@example.com', 'Ana_9')
    const { gameId } = await startGame(ana)
    const ben = await joinGame(gameId)
    const first = await connect(ana)
    await subscribe(first, gameId)
    await act(first, gameId, play(4, 4))

    const secondBrowser = await signInAgain('ana@example.com')
    expect(cookieValue(secondBrowser, 'tenuki_guest')).toBeUndefined()
    const ack = await subscribe(await connect(secondBrowser), gameId)
    expect(ack).toMatchObject({ ok: true, seat: 'black', view: { moveCount: 1 } })
    expect((await joinGame(gameId, secondBrowser)).body.seat).toBe('black')
    void ben
  })

  it('does not give the seat to another account', async () => {
    const ana = await createAccount('ana@example.com', 'Ana_9')
    const bo = await createAccount('bo@example.com', 'bob')
    const { gameId } = await startGame(ana)
    await joinGame(gameId)
    expect(await subscribe(await connect(bo), gameId)).toEqual({ ok: false, reason: 'not-seated' })
  })
})

describe('signing out and revoking sessions', () => {
  it('disconnects the sockets of the browser that signs out, and it can no longer act', async () => {
    const ana = await createAccount('ana@example.com', 'Ana_9')
    const { gameId } = await startGame(ana)
    await joinGame(gameId)
    const socket = await connect(ana)
    await subscribe(socket, gameId)

    expect((await send('POST', '/api/auth/sign-out', ana, {})).status).toBe(200)
    await disconnected(socket)
    expect(socket.connected).toBe(false)

    // The old cookie holds no session now, so nothing can be done with it, from a fresh connection either.
    const fresh = await connect(ana)
    expect(await act(fresh, gameId, play(4, 4))).toEqual({ ok: false, reason: 'not-seated' })
    expect(await subscribe(fresh, gameId)).toEqual({ ok: false, reason: 'not-seated' })
  })

  it('leaves the same account signed in on another browser connected', async () => {
    const ana = await createAccount('ana@example.com', 'Ana_9')
    const other = await signInAgain('ana@example.com')
    const { gameId } = await startGame(ana)
    await joinGame(gameId)
    const kept = await connect(other)
    await subscribe(kept, gameId)

    await send('POST', '/api/auth/sign-out', ana, {})
    expect(await act(kept, gameId, play(4, 4))).toEqual({ ok: true })
  })

  it('disconnects every socket of the account when a password reset signs every browser out', async () => {
    const ana = await createAccount('ana@example.com', 'Ana_9')
    const other = await signInAgain('ana@example.com')
    const { gameId } = await startGame(ana)
    await joinGame(gameId)
    const [one, two] = [await connect(ana), await connect(other)]
    await subscribe(one, gameId)
    await subscribe(two, gameId)

    await send('POST', '/api/auth/request-password-reset', undefined, {
      email: 'ana@example.com',
      redirectTo: `${WEB}/#/reset-password`,
    })
    const link = /https?:\/\/\S+/.exec(test.mailer.sentTo('ana@example.com').at(-1)!.text)![0]
    const landed = await send('GET', `${new URL(link).pathname}${new URL(link).search}`)
    const token = new URL(landed.headers.get('location')!).searchParams.get('token')
    await send('POST', '/api/auth/reset-password', undefined, {
      newPassword: 'another good one',
      token,
    })

    await Promise.all([disconnected(one), disconnected(two)])
    expect([one.connected, two.connected]).toEqual([false, false])
  })

  it('refuses a socket whose session ended some other way, and disconnects it', async () => {
    const ana = await createAccount('ana@example.com', 'Ana_9')
    const { gameId } = await startGame(ana)
    await joinGame(gameId)
    const socket = await connect(ana)
    await subscribe(socket, gameId)

    // The session disappears without going through any sign-out route.
    test.db.delete(session).run()

    expect(await act(socket, gameId, play(4, 4))).toEqual({ ok: false, reason: 'not-seated' })
    await disconnected(socket)
    expect(socket.connected).toBe(false)
  })
})

describe('a guest game stays a guest game', () => {
  it('keeps the guest seat after the browser signs in, and starts the next game as the account', async () => {
    const guestGame = await startGame()
    const guestCookie = cookieValue(guestGame.cookies, 'tenuki_guest')!
    await joinGame(guestGame.gameId)

    const signedIn = await createAccount('ana@example.com', 'Ana_9')
    const browser = `${signedIn}; tenuki_guest=${guestCookie}`

    const ack = await subscribe(await connect(browser), guestGame.gameId)
    expect(ack).toMatchObject({ ok: true, seat: 'black', view: { players: { black: 'Guest' } } })

    const next = await startGame(browser)
    expect((await viewOf(await connect(browser), next.gameId)).players.black).toBe('Ana_9')
  })

  it('keeps the guest seat after signing out too, because the guest cookie is still there', async () => {
    const guestGame = await startGame()
    const guestCookie = `tenuki_guest=${cookieValue(guestGame.cookies, 'tenuki_guest')}`
    await joinGame(guestGame.gameId)
    const signedIn = await createAccount('ana@example.com', 'Ana_9')
    const browser = `${signedIn}; ${guestCookie}`
    await send('POST', '/api/auth/sign-out', browser, {})

    expect(await subscribe(await connect(guestCookie), guestGame.gameId)).toMatchObject({
      ok: true,
      seat: 'black',
    })
  })
})
