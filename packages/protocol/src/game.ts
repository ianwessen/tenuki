import { BOARD_SIZE } from '@tenuki/engine'
import { z } from 'zod'

export const color = z.enum(['black', 'white'])

export const boardView = z
  .array(z.array(z.enum(['empty', 'black', 'white'])).length(BOARD_SIZE))
  .length(BOARD_SIZE)

const coordinate = z
  .int()
  .min(0)
  .max(BOARD_SIZE - 1)
export const point = z.object({ col: coordinate, row: coordinate })

export const result = z.discriminatedUnion('by', [
  z.object({ by: z.literal('passes') }),
  z.object({ by: z.literal('resignation'), winner: color }),
])

export const phase = z.enum(['waiting', 'playing', 'over'])

/** The name shown for a seat: a username as typed, or "Guest". Null while the seat is free. */
const playerName = z.string().min(1).nullable()

/** What a client may see of a game. It holds no guest tokens, no account ids and no ko state. */
export const gameView = z.object({
  id: z.string().min(1),
  phase,
  board: boardView,
  currentPlayer: color,
  captures: z.object({ black: z.int().min(0), white: z.int().min(0) }),
  result: result.nullable(),
  moveCount: z.int().min(0),
  players: z.object({ black: playerName, white: playerName }),
})

export const action = z.discriminatedUnion('type', [
  z.object({ type: z.literal('play'), point }),
  z.object({ type: z.literal('pass') }),
  z.object({ type: z.literal('resign') }),
])

/** Why an action or a request was refused. The first four come from the engine. */
export const reason = z.enum([
  'occupied',
  'suicide',
  'ko',
  'over',
  'not-your-turn',
  'waiting',
  'not-seated',
  'gone',
  'invalid',
])

export type Phase = z.infer<typeof phase>
export type GameView = z.infer<typeof gameView>
export type Action = z.infer<typeof action>
export type Reason = z.infer<typeof reason>
