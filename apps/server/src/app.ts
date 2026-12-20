import { createServer } from 'node:http'
import {
  actionRequest,
  subscribeRequest,
  type ActionAck,
  type ClientToServerEvents,
  type CreateResponse,
  type JoinResponse,
  type RestError,
  type ServerToClientEvents,
  type SubscribeAck,
} from '@tenuki/protocol'
import { toNodeHandler } from 'better-auth/node'
import cors from 'cors'
import express, { type Request, type Response } from 'express'
import { Server } from 'socket.io'
import { createAuth } from './auth/index.ts'
import type { Db } from './db/index.ts'
import { hasRoomFor, type Limits } from './expiry.ts'
import { newGameId } from './ids.ts'
import { newToken, setCookieHeader } from './guest.ts'
import type { Mailer } from './mail.ts'
import { createViewerOf } from './viewer.ts'
import { guest as guestWho, type Who } from './who.ts'
import { isAllowedOrigin, requireOrigin } from './origin.ts'
import { act, join, newRoom, seatFor, view, type Room } from './room.ts'
import { createStore } from './store.ts'

export type Config = {
  origins: string[] // the only origins that may call the server
  limits: Limits
  secureCookies: boolean
  now: () => number
  db: Db
  mailer: Mailer
  authSecret: string
  /** This server's public address, for links in emails. Left out, it is read from the request. */
  baseURL?: string
  /** Better Auth's own limit on requests per address. Off in tests that send many. */
  rateLimit: boolean
}

const refusal = (reason: RestError['reason']): RestError => ({ reason })

const roomName = (gameId: string) => `game:${gameId}`

/** A client may leave out the ack function. */
const replyWith =
  <T>(ack: unknown) =>
  (response: T) => {
    if (typeof ack === 'function') ack(response)
  }

export function createApp(config: Config) {
  const store = createStore()
  const app = express()

  app.disable('x-powered-by')
  app.use(cors({ origin: config.origins, credentials: true }))
  app.use(requireOrigin(config.origins))

  const auth = createAuth({
    db: config.db,
    mailer: config.mailer,
    baseURL: config.baseURL,
    secret: config.authSecret,
    origins: config.origins,
    secureCookies: config.secureCookies,
    rateLimit: config.rateLimit,
    now: config.now,
    // Defined below, with the sockets it needs to look at.
    onSessionsEnded: () => sweepSockets(),
  })
  const viewerOf = createViewerOf(auth)
  // Better Auth reads the request body itself, so this comes before any body parser.
  app.all('/api/auth/*splat', toNodeHandler(auth))

  const server = createServer(app)
  const io = new Server<
    ClientToServerEvents,
    ServerToClientEvents,
    Record<string, never>,
    { userId: string | null }
  >(server, {
    cors: { origin: config.origins, credentials: true },
    // The `cors` option does not cover WebSocket connections, so every connection is checked here.
    allowRequest: (req, callback) =>
      callback(null, isAllowedOrigin(req.headers.origin, config.origins)),
  })

  /** Tells everyone watching a game what it now looks like. */
  const publish = (room: Room) => io.to(roomName(room.id)).emit('game', view(room))

  /**
   * Who a request is from. A browser with neither a session nor a guest cookie becomes a new guest, and
   * `newGuestToken` is the cookie to hand out if the request goes ahead.
   */
  const identify = async (req: Request): Promise<{ who: Who; newGuestToken: string | null }> => {
    const { who } = await viewerOf(req.headers)
    if (who) return { who, newGuestToken: null }
    const token = newToken()
    return { who: guestWho(token), newGuestToken: token }
  }
  const issueCookie = (res: Response, token: string | null) => {
    if (token) res.append('Set-Cookie', setCookieHeader(token, config.secureCookies))
  }

  app.post('/games', async (req, res) => {
    const now = config.now()
    store.sweep(now, config.limits)
    if (!hasRoomFor(store.count(), config.limits)) {
      res.status(503).json(refusal('busy'))
      return
    }
    const { who, newGuestToken } = await identify(req)
    const taken = (id: string) => store.get(id, now, config.limits) !== undefined
    const room = newRoom(newGameId(taken), who, now)
    store.set(room)
    issueCookie(res, newGuestToken)
    res.status(201).json({ gameId: room.id } satisfies CreateResponse)
  })

  app.post('/games/:id/join', async (req, res) => {
    const { who, newGuestToken } = await identify(req)
    const now = config.now()
    const room = store.get(req.params.id, now, config.limits)
    if (!room) {
      res.status(404).json(refusal('gone'))
      return
    }
    const joined = join(room, who, now)
    if ('full' in joined) {
      res.status(409).json(refusal('full'))
      return
    }
    store.set(joined.room)
    if (joined.room !== room) publish(joined.room) // White has taken the seat
    issueCookie(res, newGuestToken)
    res.status(200).json({ seat: joined.seat } satisfies JoinResponse)
  })

  // Who a connection is, as of when it connected. A session that ends later does not change this, but it
  // is looked up again with every message, so an ended session stops counting at once.
  io.use((socket, next) => {
    viewerOf(socket.handshake.headers).then(
      (viewer) => {
        socket.data.userId = viewer.userId
        next()
      },
      () => next(new Error('unavailable')),
    )
  })

  type Socket = Parameters<Parameters<typeof io.on<'connection'>>[1]>[0]

  /** The viewer behind a connection now. `ended` is true if the account it connected as is signed out. */
  const viewerOfSocket = async (socket: Socket) => {
    const viewer = await viewerOf(socket.handshake.headers)
    return { who: viewer.who, ended: viewer.userId !== socket.data.userId }
  }

  /** Disconnects every socket whose account is no longer signed in (ADR: signing out ends its sockets). */
  const sweepSockets = async (): Promise<void> => {
    await Promise.all(
      [...io.sockets.sockets.values()].map(async (socket) => {
        if (socket.data.userId !== null && (await viewerOfSocket(socket)).ended)
          socket.disconnect(true)
      }),
    )
  }

  io.on('connection', (socket) => {
    socket.on('subscribe', async (request: unknown, ack: unknown) => {
      const reply = replyWith<SubscribeAck>(ack)
      const parsed = subscribeRequest.safeParse(request)
      if (!parsed.success) return reply({ ok: false, reason: 'invalid' })

      const { who, ended } = await viewerOfSocket(socket)
      if (ended) {
        reply({ ok: false, reason: 'not-seated' })
        return void socket.disconnect(true)
      }
      const room = store.get(parsed.data.gameId, config.now(), config.limits)
      if (!room) return reply({ ok: false, reason: 'gone' })
      const seat = who === null ? null : seatFor(room, who.identities)
      if (!seat) return reply({ ok: false, reason: 'not-seated' })

      void socket.join(roomName(room.id))
      reply({ ok: true, seat, view: view(room) })
    })

    socket.on('action', async (request: unknown, ack: unknown) => {
      const reply = replyWith<ActionAck>(ack)
      const parsed = actionRequest.safeParse(request)
      if (!parsed.success) return reply({ ok: false, reason: 'invalid' })

      const { who, ended } = await viewerOfSocket(socket)
      if (ended) {
        reply({ ok: false, reason: 'not-seated' })
        return void socket.disconnect(true)
      }
      const now = config.now()
      const room = store.get(parsed.data.gameId, now, config.limits)
      if (!room) return reply({ ok: false, reason: 'gone' })
      if (who === null) return reply({ ok: false, reason: 'not-seated' })

      const outcome = act(room, who, parsed.data.action, now)
      if (!outcome.ok) return reply({ ok: false, reason: outcome.reason })

      store.set(outcome.room)
      publish(outcome.room)
      reply({ ok: true })
    })
  })

  return {
    app,
    store,
    auth,
    /** Starts listening and answers with the base URL. Port 0 picks a free port. */
    listen: (port: number) =>
      new Promise<string>((resolve) =>
        server.listen(port, () => {
          const address = server.address()
          resolve(
            `http://localhost:${typeof address === 'object' && address ? address.port : port}`,
          )
        }),
      ),
    close: () =>
      new Promise<void>((resolve) => {
        server.closeAllConnections()
        void io.close(() => resolve()) // also closes the HTTP server
      }),
  }
}
