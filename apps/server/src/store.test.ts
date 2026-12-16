import { describe, expect, it } from 'vitest'
import type { Limits } from './expiry.ts'
import { newRoom } from './room.ts'
import { guest } from './who.ts'
import { createStore } from './store.ts'

const HOUR = 60 * 60 * 1000
const limits: Limits = { maxGames: 100, endedKeepMs: HOUR, idleKeepMs: 24 * HOUR }

describe('store', () => {
  it('holds rooms by id', () => {
    const store = createStore()
    const room = newRoom('a', guest('token'), 0)
    store.set(room)
    expect(store.get('a', 0, limits)).toEqual(room)
    expect(store.get('b', 0, limits)).toBeUndefined()
    expect(store.count()).toBe(1)
  })

  it('does not give out a room that is gone, and drops it', () => {
    const store = createStore()
    store.set(newRoom('a', guest('token'), 0))
    expect(store.get('a', 25 * HOUR, limits)).toBeUndefined()
    expect(store.count()).toBe(0)
  })

  it('sweeps every room that is gone and keeps the rest', () => {
    const store = createStore()
    store.set(newRoom('old', guest('token'), 0))
    store.set(newRoom('new', guest('token'), 20 * HOUR))
    store.sweep(25 * HOUR, limits)
    expect(store.count()).toBe(1)
    expect(store.get('new', 25 * HOUR, limits)).toBeDefined()
  })
})
