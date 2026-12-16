import type { Action } from '@tenuki/protocol'
import { describe, expect, it } from 'vitest'
import { act, join, newRoom, seatFor, view, type Room } from './room.ts'
import { account, guest } from './who.ts'

const BLACK = guest('token-black')
const WHITE = guest('token-white')
const STRANGER = guest('token-stranger')
const T0 = 1_000

const waiting = (): Room => newRoom('game-1', BLACK, T0)

const started = (): Room => {
  const joined = join(waiting(), WHITE, T0)
  if ('full' in joined) throw new Error('fixture: the second seat should be free')
  return joined.room
}

const tokenFor = { B: BLACK, W: WHITE }

/** Plays moves written as in the specs, for example "B(1,0) W(1,1)". Every move must be accepted. */
const played = (room: Room, moves: string): Room =>
  moves.split(' ').reduce((current, text, index) => {
    const [, color, col, row] = /^([BW])\((\d),(\d)\)$/.exec(text)!
    const action: Action = { type: 'play', point: { col: Number(col), row: Number(row) } }
    const outcome = act(current, tokenFor[color as 'B' | 'W'], action, T0 + index + 1)
    if (!outcome.ok) throw new Error(`fixture: ${text} was refused as ${outcome.reason}`)
    return outcome.room
  }, room)

const play = (col: number, row: number): Action => ({ type: 'play', point: { col, row } })

describe('a new room', () => {
  it('is waiting, with Black seated and White free', () => {
    const room = waiting()
    expect(view(room).phase).toBe('waiting')
    expect(seatFor(room, BLACK.identities)).toBe('black')
    expect(seatFor(room, WHITE.identities)).toBeNull()
    expect(room.seats.white).toBeNull()
  })
})

describe('join', () => {
  it('seats the first other guest as White and starts the game', () => {
    const joined = join(waiting(), WHITE, T0 + 5)
    expect(joined).toMatchObject({ seat: 'white' })
    if ('full' in joined) throw new Error('unexpected')
    expect(view(joined.room).phase).toBe('playing')
    expect(view(joined.room).currentPlayer).toBe('black')
    expect(joined.room.lastActivityAt).toBe(T0 + 5)
  })

  it('gives a seated guest their own seat back and changes nothing', () => {
    const room = started()
    expect(join(room, BLACK, T0 + 9)).toEqual({ room, seat: 'black' })
    expect(join(room, WHITE, T0 + 9)).toEqual({ room, seat: 'white' })
  })

  it('does not let the creator take the second seat', () => {
    const joined = join(waiting(), BLACK, T0 + 1)
    expect(joined).toMatchObject({ seat: 'black' })
    if ('full' in joined) throw new Error('unexpected')
    expect(joined.room.seats.white).toBeNull()
  })

  it('turns a third guest away', () => {
    expect(join(started(), STRANGER, T0 + 1)).toEqual({ full: true })
  })
})

describe('act: who may act', () => {
  it('refuses a guest who holds no seat', () => {
    expect(act(started(), STRANGER, play(4, 4), T0 + 1)).toEqual({
      ok: false,
      reason: 'not-seated',
    })
    expect(act(waiting(), STRANGER, { type: 'pass' }, T0 + 1)).toEqual({
      ok: false,
      reason: 'not-seated',
    })
  })

  it('refuses Black to play, pass or resign while the game is waiting', () => {
    const room = waiting()
    const actions: Action[] = [play(4, 4), { type: 'pass' }, { type: 'resign' }]
    actions.forEach((action) =>
      expect(act(room, BLACK, action, T0 + 1)).toEqual({ ok: false, reason: 'waiting' }),
    )
  })

  it('refuses a play, a pass and a resignation out of turn', () => {
    const room = started()
    const actions: Action[] = [play(4, 4), { type: 'pass' }, { type: 'resign' }]
    actions.forEach((action) =>
      expect(act(room, WHITE, action, T0 + 1)).toEqual({ ok: false, reason: 'not-your-turn' }),
    )
  })

  it('does not let a seat holder act for the other colour', () => {
    const room = played(started(), 'B(4,4)')
    // It is White's turn. Black asks again, and nothing is played for White.
    expect(act(room, BLACK, play(0, 0), T0 + 9)).toEqual({ ok: false, reason: 'not-your-turn' })
  })
})

describe('act: playing', () => {
  it('places a stone and gives the turn to the other seat', () => {
    const outcome = act(started(), BLACK, play(4, 4), T0 + 7)
    if (!outcome.ok) throw new Error('unexpected')
    expect(view(outcome.room).board[4]?.[4]).toBe('black')
    expect(view(outcome.room).currentPlayer).toBe('white')
    expect(view(outcome.room).moveCount).toBe(1)
    expect(outcome.room.lastActivityAt).toBe(T0 + 7)
  })

  it('does not change the room it was given', () => {
    const room = started()
    const before = structuredClone(room)
    act(room, BLACK, play(4, 4), T0 + 7)
    expect(room).toEqual(before)
  })

  it('passes engine refusals on, and leaves the room unchanged', () => {
    const room = played(started(), 'B(4,4)')
    expect(act(room, WHITE, play(4, 4), T0 + 20)).toEqual({ ok: false, reason: 'occupied' })

    const nearCorner = played(started(), 'B(8,8) W(1,0) B(8,7) W(0,1)')
    expect(act(nearCorner, BLACK, play(0, 0), T0 + 20)).toEqual({ ok: false, reason: 'suicide' })
  })

  it('refuses the immediate retake of a ko', () => {
    const room = played(started(), 'B(1,0) W(2,0) B(0,1) W(3,1) B(1,2) W(2,2) B(8,8) W(1,1) B(2,1)')
    expect(act(room, WHITE, play(1, 1), T0 + 20)).toEqual({ ok: false, reason: 'ko' })
  })

  it('counts captures', () => {
    const room = played(started(), 'B(1,0) W(1,1) B(0,1) W(8,8) B(2,1) W(8,7) B(1,2)')
    expect(view(room).board[1]?.[1]).toBe('empty')
    expect(view(room).captures).toEqual({ black: 1, white: 0 })
  })
})

describe('act: ending', () => {
  it('ends the game after two passes in a row', () => {
    const first = act(started(), BLACK, { type: 'pass' }, T0 + 1)
    if (!first.ok) throw new Error('unexpected')
    expect(view(first.room).phase).toBe('playing')
    expect(first.room.endedAt).toBeNull()

    const second = act(first.room, WHITE, { type: 'pass' }, T0 + 2)
    if (!second.ok) throw new Error('unexpected')
    expect(view(second.room)).toMatchObject({ phase: 'over', result: { by: 'passes' } })
    expect(second.room.endedAt).toBe(T0 + 2)
  })

  it('does not end the game for passes that are not in a row', () => {
    const room = played(started(), 'B(4,4)')
    const white = act(room, WHITE, { type: 'pass' }, T0 + 20)
    if (!white.ok) throw new Error('unexpected')
    const black = act(white.room, BLACK, play(0, 0), T0 + 21)
    if (!black.ok) throw new Error('unexpected')
    const again = act(black.room, WHITE, { type: 'pass' }, T0 + 22)
    if (!again.ok) throw new Error('unexpected')
    expect(view(again.room).phase).toBe('playing')
  })

  it('lets the player whose turn it is resign, and the other player wins', () => {
    const outcome = act(started(), BLACK, { type: 'resign' }, T0 + 3)
    if (!outcome.ok) throw new Error('unexpected')
    expect(view(outcome.room)).toMatchObject({
      phase: 'over',
      result: { by: 'resignation', winner: 'white' },
    })
    expect(outcome.room.endedAt).toBe(T0 + 3)
  })

  it('refuses every action once the game is over', () => {
    const over = act(started(), BLACK, { type: 'resign' }, T0 + 3)
    if (!over.ok) throw new Error('unexpected')
    const actions: Action[] = [play(4, 4), { type: 'pass' }, { type: 'resign' }]
    ;[BLACK, WHITE].forEach((token) =>
      actions.forEach((action) =>
        expect(act(over.room, token, action, T0 + 4)).toEqual({ ok: false, reason: 'over' }),
      ),
    )
  })

  it('still shows the final board after the game is over', () => {
    const room = played(started(), 'B(4,4)')
    const over = act(room, WHITE, { type: 'resign' }, T0 + 30)
    if (!over.ok) throw new Error('unexpected')
    expect(view(over.room).board[4]?.[4]).toBe('black')
  })
})

describe('view', () => {
  it('shows the game and nothing secret', () => {
    expect(view(started())).toEqual({
      id: 'game-1',
      phase: 'playing',
      board: Array.from({ length: 9 }, () => Array.from({ length: 9 }, () => 'empty')),
      currentPlayer: 'black',
      captures: { black: 0, white: 0 },
      result: null,
      moveCount: 0,
      players: { black: 'Guest', white: 'Guest' },
    })
  })

  it('names the players as typed, and has no name for a seat that is free', () => {
    const waitingOnAna = newRoom('game-2', account('u1', 'Ana_Go'), T0)
    expect(view(waitingOnAna).players).toEqual({ black: 'Ana_Go', white: null })
  })
})

describe('seats held by accounts', () => {
  const ANA = account('u1', 'Ana_Go')
  const BO = account('u2', 'bo')
  const anaVsGuest = (): Room => {
    const joined = join(newRoom('game-3', ANA, T0), WHITE, T0)
    if ('full' in joined) throw new Error('fixture: the second seat should be free')
    return joined.room
  }

  it('seats a signed-in player under their name, and a guest under "Guest"', () => {
    expect(view(anaVsGuest()).players).toEqual({ black: 'Ana_Go', white: 'Guest' })
    const joined = join(waiting(), BO, T0 + 1)
    if ('full' in joined) throw new Error('unexpected')
    expect(view(joined.room).players).toEqual({ black: 'Guest', white: 'bo' })
  })

  it('gives the account its seat back from another browser', () => {
    const otherBrowser = account('u1', 'Ana_Go', 'token-phone')
    const room = anaVsGuest()
    expect(seatFor(room, otherBrowser.identities)).toBe('black')
    expect(join(room, otherBrowser, T0 + 5)).toEqual({ room, seat: 'black' })
    expect(act(room, otherBrowser, play(4, 4), T0 + 6)).toMatchObject({ ok: true })
  })

  it('does not give the seat to a different account, or to the same browser signed out', () => {
    const room = anaVsGuest()
    expect(act(room, BO, play(4, 4), T0 + 1)).toEqual({ ok: false, reason: 'not-seated' })
    const sameBrowserSignedOut = guest('token-ana-laptop')
    expect(seatFor(room, sameBrowserSignedOut.identities)).toBeNull()
  })

  it('keeps a seat taken as a guest when the browser signs in, and the seat stays a guest seat', () => {
    const asGuest = newRoom('game-4', guest('token-laptop'), T0)
    const signedIn = account('u1', 'Ana_Go', 'token-laptop')
    expect(seatFor(asGuest, signedIn.identities)).toBe('black')
    expect(join(asGuest, signedIn, T0 + 1)).toEqual({ room: asGuest, seat: 'black' })
    expect(view(asGuest).players.black).toBe('Guest')
  })

  it('lets a signed-in browser act from its guest seat, and then signing out keeps it too', () => {
    const joined = join(newRoom('game-5', guest('token-laptop'), T0), WHITE, T0)
    if ('full' in joined) throw new Error('unexpected')
    const signedIn = account('u1', 'Ana_Go', 'token-laptop')
    expect(act(joined.room, signedIn, play(4, 4), T0 + 1)).toMatchObject({ ok: true })
    expect(act(joined.room, guest('token-laptop'), play(4, 4), T0 + 1)).toMatchObject({ ok: true })
  })
})
