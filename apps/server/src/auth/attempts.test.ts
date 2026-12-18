import { describe, expect, it } from 'vitest'
import { isLimited, lockedUntil, RESET_REQUESTS, SIGN_IN_FAILURES } from './attempts.ts'

const SECOND = 1000
const MINUTE = 60 * SECOND
const HOUR = 60 * MINUTE
const T0 = 1_000_000

/** `count` failures, one second apart, from `start`. */
const failures = (count: number, start = T0): number[] =>
  Array.from({ length: count }, (_, i) => start + i * SECOND)

describe('the rules from the spec', () => {
  it('lock an account after 5 failures within 15 minutes, for 15 minutes', () => {
    expect(SIGN_IN_FAILURES).toEqual({ max: 5, windowMs: 15 * MINUTE })
  })

  it('allow 3 reset requests an hour for one address', () => {
    expect(RESET_REQUESTS).toEqual({ max: 3, windowMs: HOUR })
  })
})

describe('lockedUntil', () => {
  const rule = SIGN_IN_FAILURES

  it('is null with no failures, and with fewer than 5', () => {
    expect(lockedUntil([], T0, rule)).toBeNull()
    expect(lockedUntil(failures(4), T0 + 10 * SECOND, rule)).toBeNull()
  })

  it('locks on the 5th failure, until 15 minutes after it', () => {
    const fifth = T0 + 4 * SECOND
    expect(lockedUntil(failures(5), fifth, rule)).toBe(fifth + 15 * MINUTE)
    expect(lockedUntil(failures(5), fifth + 15 * MINUTE - 1, rule)).toBe(fifth + 15 * MINUTE)
  })

  it('is open again 15 minutes after the 5th failure, and so at 16 as the spec says', () => {
    const fifth = T0 + 4 * SECOND
    expect(lockedUntil(failures(5), fifth + 15 * MINUTE, rule)).toBeNull()
    expect(lockedUntil(failures(5), fifth + 16 * MINUTE, rule)).toBeNull()
  })

  it('does not count failures that are more than 15 minutes apart', () => {
    const spread = [T0, T0 + 4 * MINUTE, T0 + 8 * MINUTE, T0 + 12 * MINUTE, T0 + 16 * MINUTE]
    expect(lockedUntil(spread, T0 + 16 * MINUTE, rule)).toBeNull()
  })

  it('counts 5 failures spread over 14 minutes, and locks for 15 minutes from the last', () => {
    const spread = [T0, T0 + 3 * MINUTE, T0 + 6 * MINUTE, T0 + 10 * MINUTE, T0 + 14 * MINUTE]
    expect(lockedUntil(spread, T0 + 14 * MINUTE, rule)).toBe(T0 + 29 * MINUTE)
  })

  it('is not extended by attempts made while locked, even a whole run of them', () => {
    const during = [...failures(5), ...failures(5, T0 + 5 * MINUTE)]
    const fifth = T0 + 4 * SECOND
    expect(lockedUntil(during, T0 + 10 * MINUTE, rule)).toBe(fifth + 15 * MINUTE)
    expect(lockedUntil(during, fifth + 15 * MINUTE, rule)).toBeNull()
  })

  it('starts counting from nothing once a lock has ended', () => {
    const afterLock = T0 + 20 * MINUTE
    expect(
      lockedUntil([...failures(5), ...failures(4, afterLock)], afterLock + 4 * SECOND, rule),
    ).toBeNull()
    const again = [...failures(5), ...failures(5, afterLock)]
    expect(lockedUntil(again, afterLock + 4 * SECOND, rule)).toBe(
      afterLock + 4 * SECOND + 15 * MINUTE,
    )
  })

  it('gives the same answer whatever order the failures arrive in, and changes nothing', () => {
    const shuffled = [T0 + 3 * SECOND, T0, T0 + 4 * SECOND, T0 + SECOND, T0 + 2 * SECOND]
    const copy = [...shuffled]
    expect(lockedUntil(shuffled, T0 + 5 * SECOND, rule)).toBe(T0 + 4 * SECOND + 15 * MINUTE)
    expect(shuffled).toEqual(copy)
  })

  it('ignores failures that have not happened yet', () => {
    expect(lockedUntil(failures(5, T0 + MINUTE), T0, rule)).toBeNull()
  })
})

describe('isLimited', () => {
  const rule = RESET_REQUESTS

  it('allows the first 3 requests and refuses the 4th', () => {
    expect(isLimited([], T0, rule)).toBe(false)
    expect(isLimited(failures(2), T0 + 10 * SECOND, rule)).toBe(false)
    expect(isLimited(failures(3), T0 + 10 * SECOND, rule)).toBe(true)
  })

  it('lets requests through again as the oldest one passes an hour', () => {
    const times = [T0, T0 + 20 * MINUTE, T0 + 40 * MINUTE]
    expect(isLimited(times, T0 + HOUR - 1, rule)).toBe(true)
    expect(isLimited(times, T0 + HOUR, rule)).toBe(false)
    expect(isLimited(times, T0 + HOUR + 20 * MINUTE - 1, rule)).toBe(false)
  })

  it('does not count requests that have not happened yet', () => {
    expect(isLimited(failures(3, T0 + MINUTE), T0, rule)).toBe(false)
  })
})
