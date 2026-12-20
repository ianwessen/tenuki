import { describe, expect, it } from 'vitest'
import { ALPHABET, ID_LENGTH, newGameId } from './ids.ts'

/** A random source that hands out the given bytes once, then the same again, so tests can aim. */
const fixed =
  (...values: number[]) =>
  (size: number) =>
    Uint8Array.from({ length: size }, (_, i) => values[i % values.length]!)

/** A random source that answers each call with the next list of bytes, whatever size is asked for. */
const inTurn = (...calls: number[][]) => {
  let next = 0
  return () => {
    const call = calls[Math.min(next, calls.length - 1)]!
    next += 1
    return Uint8Array.from(call)
  }
}

describe('newGameId', () => {
  it('is 10 letters and digits, with no hyphen or underscore to break a double-click', () => {
    expect(ID_LENGTH).toBe(10)
    expect(newGameId()).toMatch(/^[A-Za-z0-9]{10}$/)
  })

  it('has the 62 letters and digits in a fixed order', () => {
    expect(ALPHABET).toBe('ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789')
  })

  it('turns each random byte into one character', () => {
    const random = inTurn([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 25, 26, 52, 61, 62, 247])
    expect(newGameId(() => false, random)).toBe('ABCDEFGHIJ')
  })

  it('wraps from 62 on, so 62 is the first character again', () => {
    expect(newGameId(() => false, fixed(62, 63, 61, 52, 26, 25, 0, 1, 2, 3))).toBe('AB90aZABCD')
  })

  it('skips the bytes from 248 up, which would make some characters likelier than others', () => {
    const random = inTurn([255, 248, 249, 250, 251, 252, 253, 254, 0, 1, 2, 3, 4, 5, 6, 7, 8, 9])
    expect(newGameId(() => false, random)).toBe('ABCDEFGHIJ')
  })

  it('asks for more bytes when too few were usable', () => {
    const random = inTurn([255, 0, 1, 2], [3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13])
    expect(newGameId(() => false, random)).toBe('ABCDEFGHIJ')
  })

  it('does not hand out an id that is already in use', () => {
    const random = inTurn([0, 1, 2, 3, 4, 5, 6, 7, 8, 9], [10, 11, 12, 13, 14, 15, 16, 17, 18, 19])
    expect(newGameId((id) => id === 'ABCDEFGHIJ', random)).toBe('KLMNOPQRST')
  })

  it('makes ids that differ, and that use every character', () => {
    const ids = Array.from({ length: 5000 }, () => newGameId())
    expect(new Set(ids).size).toBe(ids.length)
    expect(new Set(ids.join('')).size).toBe(62)
  })
})
