import { applyMove, createGame, passTurn, resign, type Color, type GameState } from '@tenuki/engine'
import type { Action, GameView, Phase, Reason } from '@tenuki/protocol'
import type { Holder, Who } from './who.ts'

/** One game and its two seats. A seat records who holds it; that never leaves the server. */
export type Room = {
  id: string
  seats: { black: Holder; white: Holder | null }
  game: GameState
  createdAt: number
  lastActivityAt: number
  endedAt: number | null
}

export type JoinOutcome = { room: Room; seat: Color } | { full: true }
export type ActOutcome = { ok: true; room: Room } | { ok: false; reason: Reason }

/** A new game, waiting for an opponent. Whoever starts it takes Black. */
export const newRoom = (id: string, creator: Who, now: number): Room => ({
  id,
  seats: { black: creator.as, white: null },
  game: createGame(),
  createdAt: now,
  lastActivityAt: now,
  endedAt: null,
})

/** The seat held by any of the given identities, or null. */
export const seatFor = (room: Room, identities: string[]): Color | null =>
  identities.includes(room.seats.black.identity)
    ? 'black'
    : room.seats.white && identities.includes(room.seats.white.identity)
      ? 'white'
      : null

const phaseOf = (room: Room): Phase =>
  room.game.result ? 'over' : room.seats.white === null ? 'waiting' : 'playing'

/** Someone who holds a seat gets it back. Otherwise the first other player takes White. */
export function join(room: Room, who: Who, now: number): JoinOutcome {
  const seat = seatFor(room, who.identities)
  if (seat) return { room, seat }
  if (room.seats.white !== null) return { full: true }
  return {
    room: { ...room, seats: { ...room.seats, white: who.as }, lastActivityAt: now },
    seat: 'white',
  }
}

const refuse = (reason: Reason): ActOutcome => ({ ok: false, reason })

const accepted = (room: Room, game: GameState, now: number): ActOutcome => ({
  ok: true,
  room: { ...room, game, lastActivityAt: now, endedAt: game.result ? now : null },
})

/** Who is acting comes from what they prove, never from the action. */
export function act(room: Room, who: Who, action: Action, now: number): ActOutcome {
  const seat = seatFor(room, who.identities)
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
  players: { black: room.seats.black.name, white: room.seats.white?.name ?? null },
})
