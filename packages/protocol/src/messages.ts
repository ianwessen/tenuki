import { z } from 'zod'
import { action, color, gameView, reason, type GameView } from './game.ts'

const gameId = z.string().min(1)

// REST. Create and join are the only calls that issue the guest cookie.

export const createResponse = z.object({ gameId })
export const joinResponse = z.object({ seat: color })

/** Sent with a 403 (forbidden), 404 (gone), 409 (full) or 503 (busy). */
export const restError = z.object({ reason: z.enum(['gone', 'full', 'busy', 'forbidden']) })

// Socket. Who the guest is comes from the connection's cookie, never from a message.

export const subscribeRequest = z.object({ gameId })
export const actionRequest = z.object({ gameId, action })

export const subscribeAck = z.discriminatedUnion('ok', [
  z.object({ ok: z.literal(true), seat: color, view: gameView }),
  z.object({ ok: z.literal(false), reason }),
])

export const actionAck = z.discriminatedUnion('ok', [
  z.object({ ok: z.literal(true) }),
  z.object({ ok: z.literal(false), reason }),
])

export type CreateResponse = z.infer<typeof createResponse>
export type JoinResponse = z.infer<typeof joinResponse>
export type RestError = z.infer<typeof restError>
export type SubscribeRequest = z.infer<typeof subscribeRequest>
export type ActionRequest = z.infer<typeof actionRequest>
export type SubscribeAck = z.infer<typeof subscribeAck>
export type ActionAck = z.infer<typeof actionAck>

export type ClientToServerEvents = {
  subscribe: (request: SubscribeRequest, ack: (response: SubscribeAck) => void) => void
  action: (request: ActionRequest, ack: (response: ActionAck) => void) => void
}

/** `game` goes to everyone in the room after every accepted change. */
export type ServerToClientEvents = {
  game: (view: GameView) => void
}
