import type { Action, ClientToServerEvents, GameView, ServerToClientEvents } from '@tenuki/protocol'
import { io, type Socket } from 'socket.io-client'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createApp, type Config } from './app.ts'
import { testAuthConfig } from './testing.ts'

const WEB = 'http://web.test'
const MINUTE = 60 * 1000
const HOUR = 60 * MINUTE

type Client = Socket<ServerToClientEvents, ClientToServerEvents>

let clock = 0
const config = (): Config => ({
  origins: [WEB],
  limits: { maxGames: 100, endedKeepMs: HOUR, idleKeepMs: 24 * HOUR },
  secureCookies: false,
  now: () => clock,
  ...testAuthConfig(),
})

const apps: Array<{ close: () => Promise<void> }> = []
const sockets: Client[] = []

afterEach(async () => {
  sockets.splice(0).forEach((socket) => socket.close())
  await Promise.all(apps.splice(0).map((app) => app.close()))
  clock = 0
})

const start = async () => {
  const app = createApp(config())
  apps.push(app)
  return app.listen(0)
}

const post = (url: string, path: string, cookie?: string) =>
  fetch(`${url}${path}`, {
    method: 'POST',
    headers: { origin: WEB, ...(cookie ? { cookie } : {}) },
  })

const cookieFrom = (response: Response) => response.headers.get('set-cookie')!.split(';')[0]!

/** A guest starts a game. */
async function createGame(url: string) {
  const response = await post(url, '/games')
  const { gameId } = (await response.json()) as { gameId: string }
  return { gameId, cookie: cookieFrom(response) }
}

/** A guest opens the invite link. */
async function joinGame(url: string, gameId: string, cookie?: string) {
  const response = await post(url, `/games/${gameId}/join`, cookie)
  return { status: response.status, cookie: cookie ?? cookieFrom(response) }
}

async function connect(url: string, cookie?: string, origin: string | null = WEB): Promise<Client> {
  const socket: Client = io(url, {
    transports: ['websocket'],
    forceNew: true,
    reconnection: false,
    extraHeaders: { ...(origin ? { origin } : {}), ...(cookie ? { cookie } : {}) },
  })
  sockets.push(socket)
  await new Promise<void>((resolve, reject) => {
    socket.once('connect', resolve)
    socket.once('connect_error', reject)
  })
  return socket
}

/** Records every `game` event a socket receives. */
const recordGames = (socket: Client): GameView[] => {
  const seen: GameView[] = []
  socket.on('game', (view) => seen.push(view))
  return seen
}

const play = (col: number, row: number): Action => ({ type: 'play', point: { col, row } })
const act = (socket: Client, gameId: string, action: Action) =>
  socket.emitWithAck('action', { gameId, action })
const subscribe = (socket: Client, gameId: string) => socket.emitWithAck('subscribe', { gameId })

/** Two guests in a game in progress, both connected and subscribed. */
async function twoPlayers() {
  const url = await start()
  const black = await createGame(url)
  const white = await joinGame(url, black.gameId)
  const blackSocket = await connect(url, black.cookie)
  const whiteSocket = await connect(url, white.cookie)
  await subscribe(blackSocket, black.gameId)
  await subscribe(whiteSocket, black.gameId)
  return {
    url,
    gameId: black.gameId,
    blackCookie: black.cookie,
    whiteCookie: white.cookie,
    blackSocket,
    whiteSocket,
    blackSeen: recordGames(blackSocket),
    whiteSeen: recordGames(whiteSocket),
  }
}

describe('connecting', () => {
  it('refuses a connection from another site, or with no Origin', async () => {
    const url = await start()
    const { cookie } = await createGame(url)
    await expect(connect(url, cookie, 'https://evil.test')).rejects.toThrow()
    await expect(connect(url, cookie, null)).rejects.toThrow()
  })

  it('accepts a connection from the listed origin', async () => {
    const url = await start()
    const { cookie } = await createGame(url)
    await expect(connect(url, cookie)).resolves.toBeDefined()
  })
})

describe('subscribe', () => {
  it('gives a seated guest their seat and the current game', async () => {
    const url = await start()
    const { gameId, cookie } = await createGame(url)
    const socket = await connect(url, cookie)
    const ack = await subscribe(socket, gameId)
    expect(ack).toMatchObject({ ok: true, seat: 'black', view: { id: gameId, phase: 'waiting' } })
  })

  it('refuses a guest who holds no seat, and sends them nothing', async () => {
    const { url, gameId, blackSocket } = await twoPlayers()
    const stranger = await connect(url)
    const strangerSeen = recordGames(stranger)
    expect(await subscribe(stranger, gameId)).toEqual({ ok: false, reason: 'not-seated' })

    const withCookie = await createGame(url) // a guest with a cookie, but no seat in this game
    const other = await connect(url, withCookie.cookie)
    expect(await subscribe(other, gameId)).toEqual({ ok: false, reason: 'not-seated' })

    await act(blackSocket, gameId, play(4, 4))
    await vi.waitFor(() => expect(blackSocket.connected).toBe(true))
    expect(strangerSeen).toEqual([])
  })

  it('says a game that does not exist is gone', async () => {
    const url = await start()
    const { cookie } = await createGame(url)
    const socket = await connect(url, cookie)
    expect(await subscribe(socket, 'does-not-exist')).toEqual({ ok: false, reason: 'gone' })
  })

  it('refuses a request of the wrong shape', async () => {
    const url = await start()
    const { cookie } = await createGame(url)
    const socket = await connect(url, cookie)
    const ack = await socket.emitWithAck('subscribe', {} as never)
    expect(ack).toEqual({ ok: false, reason: 'invalid' })
  })
})

describe('the game starting', () => {
  it('tells Black when White takes the seat', async () => {
    const url = await start()
    const black = await createGame(url)
    const socket = await connect(url, black.cookie)
    const seen = recordGames(socket)
    await subscribe(socket, black.gameId)

    await joinGame(url, black.gameId)
    await vi.waitFor(() => expect(seen).toHaveLength(1))
    expect(seen[0]).toMatchObject({ phase: 'playing', currentPlayer: 'black' })
  })

  it('does not let Black act while the game is waiting', async () => {
    const url = await start()
    const { gameId, cookie } = await createGame(url)
    const socket = await connect(url, cookie)
    expect(await act(socket, gameId, play(4, 4))).toEqual({ ok: false, reason: 'waiting' })
  })
})

describe('action', () => {
  it('shows an accepted move to both guests', async () => {
    const { gameId, blackSocket, blackSeen, whiteSeen } = await twoPlayers()
    expect(await act(blackSocket, gameId, play(4, 4))).toEqual({ ok: true })
    await vi.waitFor(() => expect(whiteSeen).toHaveLength(1))
    await vi.waitFor(() => expect(blackSeen).toHaveLength(1))
    expect(whiteSeen[0]).toMatchObject({ currentPlayer: 'white', moveCount: 1 })
    expect(whiteSeen[0]?.board[4]?.[4]).toBe('black')
    expect(blackSeen[0]).toEqual(whiteSeen[0])
  })

  it('tells only the sender about a refused move, and changes nothing', async () => {
    const { gameId, blackSocket, whiteSocket, blackSeen, whiteSeen } = await twoPlayers()
    expect(await act(whiteSocket, gameId, play(4, 4))).toEqual({
      ok: false,
      reason: 'not-your-turn',
    })

    // Black's own refused move: an occupied point.
    await act(blackSocket, gameId, play(4, 4))
    expect(await act(whiteSocket, gameId, play(4, 4))).toEqual({ ok: false, reason: 'occupied' })

    // The only events are the one accepted move; the refusals sent nothing to anyone.
    await vi.waitFor(() => expect(blackSeen).toHaveLength(1))
    await vi.waitFor(() => expect(whiteSeen).toHaveLength(1))
    expect(blackSeen[0]?.moveCount).toBe(1)
  })

  it('refuses a suicide to the mover alone', async () => {
    const { gameId, blackSocket, whiteSocket, blackSeen, whiteSeen } = await twoPlayers()
    const moves: Array<[Client, Action]> = [
      [blackSocket, play(8, 8)],
      [whiteSocket, play(1, 0)],
      [blackSocket, play(8, 7)],
      [whiteSocket, play(0, 1)],
    ]
    await moves.reduce(
      (previous, [socket, action]) =>
        previous.then(() => act(socket, gameId, action).then(() => undefined)),
      Promise.resolve(),
    )
    await vi.waitFor(() => expect(whiteSeen).toHaveLength(4))

    expect(await act(blackSocket, gameId, play(0, 0))).toEqual({ ok: false, reason: 'suicide' })
    expect(whiteSeen).toHaveLength(4)
    expect(blackSeen).toHaveLength(4)
  })

  it('ignores any seat the client claims, and uses the one its cookie holds', async () => {
    const { gameId, whiteSocket, whiteSeen } = await twoPlayers()
    const ack = await whiteSocket.emitWithAck('action', {
      gameId,
      action: play(0, 0),
      seat: 'black',
    } as never)
    expect(ack).toEqual({ ok: false, reason: 'not-your-turn' })
    expect(whiteSeen).toEqual([])
  })

  it('refuses a guest who holds no seat', async () => {
    const { url, gameId, blackSeen } = await twoPlayers()
    const stranger = await createGame(url)
    const socket = await connect(url, stranger.cookie)
    expect(await act(socket, gameId, play(4, 4))).toEqual({ ok: false, reason: 'not-seated' })
    const noCookie = await connect(url)
    expect(await act(noCookie, gameId, play(4, 4))).toEqual({ ok: false, reason: 'not-seated' })
    expect(blackSeen).toEqual([])
  })

  it('refuses an action of the wrong shape', async () => {
    const { gameId, blackSocket } = await twoPlayers()
    const ack = await blackSocket.emitWithAck('action', {
      gameId,
      action: { type: 'play', point: { col: 99, row: 0 } },
    } as never)
    expect(ack).toEqual({ ok: false, reason: 'invalid' })
  })
})

describe('ending', () => {
  it('ends the game for both after two passes, and refuses anything further', async () => {
    const { gameId, blackSocket, whiteSocket, blackSeen, whiteSeen } = await twoPlayers()
    await act(blackSocket, gameId, { type: 'pass' })
    await act(whiteSocket, gameId, { type: 'pass' })
    await vi.waitFor(() => expect(whiteSeen).toHaveLength(2))
    await vi.waitFor(() => expect(blackSeen).toHaveLength(2))
    expect(whiteSeen[1]).toMatchObject({ phase: 'over', result: { by: 'passes' } })
    expect(blackSeen[1]).toEqual(whiteSeen[1])
    expect(await act(blackSocket, gameId, play(4, 4))).toEqual({ ok: false, reason: 'over' })
  })

  it('ends the game for both when the player to move resigns', async () => {
    const { gameId, blackSocket, whiteSocket, whiteSeen } = await twoPlayers()
    expect(await act(whiteSocket, gameId, { type: 'resign' })).toEqual({
      ok: false,
      reason: 'not-your-turn',
    })
    await act(blackSocket, gameId, { type: 'resign' })
    await vi.waitFor(() => expect(whiteSeen).toHaveLength(1))
    expect(whiteSeen[0]).toMatchObject({
      phase: 'over',
      result: { by: 'resignation', winner: 'white' },
    })
  })
})

describe('coming back', () => {
  it('gives a returning guest their seat and every move made meanwhile', async () => {
    const { url, gameId, blackSocket, whiteSocket, whiteCookie } = await twoPlayers()
    whiteSocket.close()

    await act(blackSocket, gameId, play(4, 4))

    const again = await connect(url, whiteCookie)
    const ack = await subscribe(again, gameId)
    expect(ack).toMatchObject({
      ok: true,
      seat: 'white',
      view: { moveCount: 1, currentPlayer: 'white' },
    })
    if (ack.ok) expect(ack.view.board[4]?.[4]).toBe('black')
    expect(await act(again, gameId, play(0, 0))).toEqual({ ok: true })
  })

  it('lets the same guest hold a game open in two tabs', async () => {
    const { url, gameId, blackCookie, blackSocket } = await twoPlayers()
    const tab = await connect(url, blackCookie)
    const seen = recordGames(tab)
    await subscribe(tab, gameId)
    await act(blackSocket, gameId, play(4, 4))
    await vi.waitFor(() => expect(seen).toHaveLength(1))
  })
})

describe('time', () => {
  it('keeps an ended game for an hour, then it is gone', async () => {
    const { url, gameId, blackSocket, blackCookie } = await twoPlayers()
    await act(blackSocket, gameId, { type: 'resign' })

    clock = 59 * MINUTE
    const early = await connect(url, blackCookie)
    expect(await subscribe(early, gameId)).toMatchObject({
      ok: true,
      view: { phase: 'over' },
    })

    clock = 61 * MINUTE
    expect(await subscribe(early, gameId)).toEqual({ ok: false, reason: 'gone' })
    expect(await act(early, gameId, { type: 'pass' })).toEqual({ ok: false, reason: 'gone' })
  })

  it('drops a game with no activity for a day', async () => {
    const { gameId, blackSocket } = await twoPlayers()
    clock = 25 * HOUR
    expect(await act(blackSocket, gameId, play(4, 4))).toEqual({ ok: false, reason: 'gone' })
  })
})
