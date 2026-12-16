import { describe, expect, it } from 'vitest'
import { hasRoomFor, isGone, type Limits } from './expiry.ts'
import { act, join, newRoom, type Room } from './room.ts'
import { guest } from './who.ts'

const HOUR = 60 * 60 * 1000
const MINUTE = 60 * 1000
const limits: Limits = { maxGames: 100, endedKeepMs: HOUR, idleKeepMs: 24 * HOUR }
const T0 = 10_000_000

const inProgress = (): Room => {
  const joined = join(newRoom('g', guest('b'), T0), guest('w'), T0)
  if ('full' in joined) throw new Error('fixture')
  return joined.room
}

const ended = (): Room => {
  const outcome = act(inProgress(), guest('b'), { type: 'resign' }, T0)
  if (!outcome.ok) throw new Error('fixture')
  return outcome.room
}

describe('isGone: an ended game', () => {
  it('is kept for one hour', () => {
    expect(isGone(ended(), T0 + 59 * MINUTE, limits)).toBe(false)
  })

  it('is gone after one hour', () => {
    expect(isGone(ended(), T0 + 61 * MINUTE, limits)).toBe(true)
  })
})

describe('isGone: a game that has not ended', () => {
  it('is kept while there is activity within a day', () => {
    expect(isGone(inProgress(), T0 + 23 * HOUR, limits)).toBe(false)
  })

  it('is gone after a day with no activity', () => {
    expect(isGone(inProgress(), T0 + 24 * HOUR + MINUTE, limits)).toBe(true)
  })

  it('counts a move as activity', () => {
    const moved = act(
      inProgress(),
      guest('b'),
      { type: 'play', point: { col: 4, row: 4 } },
      T0 + 20 * HOUR,
    )
    if (!moved.ok) throw new Error('fixture')
    expect(isGone(moved.room, T0 + 30 * HOUR, limits)).toBe(false)
    expect(isGone(moved.room, T0 + 45 * HOUR, limits)).toBe(true)
  })

  it('applies to a game still waiting for an opponent', () => {
    const waiting = newRoom('g', guest('b'), T0)
    expect(isGone(waiting, T0 + 23 * HOUR, limits)).toBe(false)
    expect(isGone(waiting, T0 + 25 * HOUR, limits)).toBe(true)
  })
})

describe('hasRoomFor', () => {
  it('allows a new game below the limit and refuses one at the limit', () => {
    expect(hasRoomFor(99, limits)).toBe(true)
    expect(hasRoomFor(100, limits)).toBe(false)
    expect(hasRoomFor(250, limits)).toBe(false)
  })
})
