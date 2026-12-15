import { randomBytes } from 'node:crypto'
import { createServer } from 'node:http'
import type { CreateResponse, JoinResponse, RestError } from '@tenuki/protocol'
import cors from 'cors'
import express, { type Request, type Response } from 'express'
import { hasRoomFor, type Limits } from './expiry.ts'
import { newToken, readToken, setCookieHeader } from './guest.ts'
import { requireOrigin } from './origin.ts'
import { join, newRoom } from './room.ts'
import { createStore } from './store.ts'

export type Config = {
  origins: string[] // the only origins that may call the server
  limits: Limits
  secureCookies: boolean
  now: () => number
}

const refusal = (reason: RestError['reason']): RestError => ({ reason })

export function createApp(config: Config) {
  const store = createStore()
  const app = express()

  app.disable('x-powered-by')
  app.use(cors({ origin: config.origins, credentials: true }))
  app.use(requireOrigin(config.origins))

  /** The guest behind a request. A browser with no valid cookie is a new guest. */
  const guestOf = (req: Request) => {
    const existing = readToken(req.headers.cookie)
    return { token: existing ?? newToken(), isNew: existing === null }
  }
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
    const room = newRoom(randomBytes(16).toString('base64url'), guest.token, now)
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
    const joined = join(room, guest.token, now)
    if ('full' in joined) {
      res.status(409).json(refusal('full'))
      return
    }
    store.set(joined.room)
    issueCookie(res, guest)
    res.status(200).json({ seat: joined.seat } satisfies JoinResponse)
  })

  const server = createServer(app)

  return {
    store,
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
        server.close(() => resolve())
      }),
  }
}
