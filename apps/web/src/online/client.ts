// Every call to the server is here, so the rest of the app never touches the network.
import type { Color } from '@tenuki/engine'
import {
  actionAck,
  createResponse,
  gameView,
  joinResponse,
  restError,
  subscribeAck,
  type Action,
  type ActionAck,
  type ClientToServerEvents,
  type GameView,
  type Reason,
  type RestError,
  type ServerToClientEvents,
} from '@tenuki/protocol'
import { io, type Socket } from 'socket.io-client'

const SERVER_URL: string = import.meta.env.VITE_SERVER_URL ?? 'http://localhost:3000'

export type Failure = RestError['reason'] | 'unreachable'

export type Created = { ok: true; gameId: string } | { ok: false; reason: Failure }
export type Joined = { ok: true; seat: Color } | { ok: false; reason: Failure }

/** The cookie that makes this browser a guest goes with every call. */
const post = (path: string): Promise<Response | null> =>
  fetch(`${SERVER_URL}${path}`, { method: 'POST', credentials: 'include' }).catch(() => null)

async function failureOf(response: Response): Promise<Failure> {
  const parsed = restError.safeParse(await response.json().catch(() => null))
  return parsed.success ? parsed.data.reason : 'unreachable'
}

export async function createGame(): Promise<Created> {
  const response = await post('/games')
  if (!response) return { ok: false, reason: 'unreachable' }
  if (!response.ok) return { ok: false, reason: await failureOf(response) }
  const parsed = createResponse.safeParse(await response.json().catch(() => null))
  return parsed.success
    ? { ok: true, gameId: parsed.data.gameId }
    : { ok: false, reason: 'unreachable' }
}

/** Takes the empty seat, or gets back the seat this browser already holds. */
export async function joinGame(gameId: string): Promise<Joined> {
  const response = await post(`/games/${encodeURIComponent(gameId)}/join`)
  if (!response) return { ok: false, reason: 'unreachable' }
  if (!response.ok) return { ok: false, reason: await failureOf(response) }
  const parsed = joinResponse.safeParse(await response.json().catch(() => null))
  return parsed.success
    ? { ok: true, seat: parsed.data.seat }
    : { ok: false, reason: 'unreachable' }
}

export type Watch = {
  act: (action: Action) => Promise<ActionAck>
  close: () => void
}

export type WatchHandlers = {
  /** The first look at the game, and again after every reconnection. */
  onSeated: (seat: Color, view: GameView) => void
  onView: (view: GameView) => void
  onRefused: (reason: Reason) => void
}

/** Follows a game live. Whatever the server decides arrives as a view. */
export function watchGame(gameId: string, handlers: WatchHandlers): Watch {
  const socket: Socket<ServerToClientEvents, ClientToServerEvents> = io(SERVER_URL, {
    withCredentials: true,
  })

  const subscribe = async () => {
    const ack = subscribeAck.safeParse(await socket.emitWithAck('subscribe', { gameId }))
    if (!ack.success) return
    if (ack.data.ok) handlers.onSeated(ack.data.seat, ack.data.view)
    else handlers.onRefused(ack.data.reason)
  }

  // On every connection, so a guest who was cut off catches up with what they missed.
  socket.on('connect', () => void subscribe())
  socket.on('game', (raw) => {
    const view = gameView.safeParse(raw)
    if (view.success) handlers.onView(view.data)
  })

  return {
    act: async (action) => {
      const ack = actionAck.safeParse(await socket.emitWithAck('action', { gameId, action }))
      return ack.success ? ack.data : { ok: false, reason: 'invalid' }
    },
    close: () => void socket.close(),
  }
}
