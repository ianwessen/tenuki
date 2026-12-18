import { randomBytes } from 'node:crypto'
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
import { newToken, readToken, setCookieHeader } from './guest.ts'
import type { Mailer } from './mail.ts'
import { guest as guestWho } from './who.ts'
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
  })
  // Better Auth reads the request body itself, so this comes before any body parser.
  app.all('/api/auth/*splat', toNodeHandler(auth))

  /** The guest behind a request. A browser with no valid cookie is a new guest. */
  const guestOf = (req: Request) => {
    const existing = readToken(req.headers.cookie)
    return { token: existing ?? newToken(), isNew: existing === null }
  }
  const server = createServer(app)
  const io = new Server<ClientToServerEvents, ServerToClientEvents>(server, {
    cors: { origin: config.origins, credentials: true },
    // The `cors` option does not cover WebSocket connections, so every connection is checked here.
    allowRequest: (req, callback) =>
      callback(null, isAllowedOrigin(req.headers.origin, config.origins)),
  })

  /** Tells everyone watching a game what it now looks like. */
  const publish = (room: Room) => io.to(roomName(room.id)).emit('game', view(room))

  const issueCookie = (res: Response, guest: ReturnType<typeof guestOf>) => {
    if (guest.isNew) res.append('Set-Cookie', setCookieHeader(guest.token, config.secureCookies))
  }

  app.post('/games', (req, res) => {
    const now = config.now()
    store.sweep(now, config.limits)
    if (!hasRoomFor(store.count(), config.limits)) {
      res.status(503).json(refusal('busy'))
      return
    }
    const guest = guestOf(req)
    const room = newRoom(randomBytes(16).toString('base64url'), guestWho(guest.token), now)
    store.set(room)
    issueCookie(res, guest)
    res.status(201).json({ gameId: room.id } satisfies CreateResponse)
  })

  app.post('/games/:id/join', (req, res) => {
    const now = config.now()
    const room = store.get(req.params.id, now, config.limits)
    if (!room) {
      res.status(404).json(refusal('gone'))
      return
    }
    const guest = guestOf(req)
    const joined = join(room, guestWho(guest.token), now)
    if ('full' in joined) {
      res.status(409).json(refusal('full'))
      return
    }
    store.set(joined.room)
    if (joined.room !== room) publish(joined.room) // White has taken the seat
    issueCookie(res, guest)
    res.status(200).json({ seat: joined.seat } satisfies JoinResponse)
  })

  io.on('connection', (socket) => {
    // Who this is comes from the cookie on the handshake, never from a message.
    const token = readToken(socket.handshake.headers.cookie)
    const who = token === null ? null : guestWho(token)

    socket.on('subscribe', (request: unknown, ack: unknown) => {
      const reply = replyWith<SubscribeAck>(ack)
      const parsed = subscribeRequest.safeParse(request)
      if (!parsed.success) return reply({ ok: false, reason: 'invalid' })

      const room = store.get(parsed.data.gameId, config.now(), config.limits)
      if (!room) return reply({ ok: false, reason: 'gone' })
      const seat = who === null ? null : seatFor(room, who.identities)
      if (!seat) return reply({ ok: false, reason: 'not-seated' })

      void socket.join(roomName(room.id))
      reply({ ok: true, seat, view: view(room) })
    })

    socket.on('action', (request: unknown, ack: unknown) => {
      const reply = replyWith<ActionAck>(ack)
      const parsed = actionRequest.safeParse(request)
      if (!parsed.success) return reply({ ok: false, reason: 'invalid' })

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
