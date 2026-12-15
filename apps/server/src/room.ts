import { applyMove, createGame, passTurn, resign, type Color, type GameState } from '@tenuki/engine'
import type { Action, GameView, Phase, Reason } from '@tenuki/protocol'

/** One game and its two seats. Seats are held by guest tokens, which never leave the server. */
export type Room = {
  id: string
  seats: { black: string; white: string | null }
  game: GameState
  createdAt: number
  lastActivityAt: number
  endedAt: number | null
}

export type JoinOutcome = { room: Room; seat: Color } | { full: true }
export type ActOutcome = { ok: true; room: Room } | { ok: false; reason: Reason }

/** A new game, waiting for an opponent. The guest who starts it takes Black. */
export const newRoom = (id: string, blackToken: string, now: number): Room => ({
  id,
  seats: { black: blackToken, white: null },
  game: createGame(),
  createdAt: now,
  lastActivityAt: now,
  endedAt: null,
})

export const seatFor = (room: Room, token: string): Color | null =>
  room.seats.black === token ? 'black' : room.seats.white === token ? 'white' : null

const phaseOf = (room: Room): Phase =>
  room.game.result ? 'over' : room.seats.white === null ? 'waiting' : 'playing'

/** A guest who holds a seat gets it back. Otherwise the first guest takes White. */
export function join(room: Room, token: string, now: number): JoinOutcome {
  const seat = seatFor(room, token)
  if (seat) return { room, seat }
  if (room.seats.white !== null) return { full: true }
  return {
    room: { ...room, seats: { ...room.seats, white: token }, lastActivityAt: now },
    seat: 'white',
  }
}

const refuse = (reason: Reason): ActOutcome => ({ ok: false, reason })

const accepted = (room: Room, game: GameState, now: number): ActOutcome => ({
  ok: true,
  room: { ...room, game, lastActivityAt: now, endedAt: game.result ? now : null },
})

/** Who the guest is comes from their token, never from the action. */
export function act(room: Room, token: string, action: Action, now: number): ActOutcome {
  const seat = seatFor(room, token)
  if (!seat) return refuse('not-seated')
  if (phaseOf(room) === 'waiting') return refuse('waiting')
  if (room.game.result) return refuse('over')
  if (room.game.currentPlayer !== seat) return refuse('not-your-turn')

  switch (action.type) {
    case 'play': {
      const outcome = applyMove(room.game, action.point)
      return outcome.ok ? accepted(room, outcome.state, now) : refuse(outcome.reason)
    }
    case 'pass':
      return accepted(room, passTurn(room.game), now)
    case 'resign':
      return accepted(room, resign(room.game), now)
  }
}

export const view = (room: Room): GameView => ({
  id: room.id,
  phase: phaseOf(room),
  board: room.game.board,
  currentPlayer: room.game.currentPlayer,
  captures: room.game.captures,
  result: room.game.result,
  moveCount: room.game.moveCount,
})
