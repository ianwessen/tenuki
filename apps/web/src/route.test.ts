import { describe, expect, it } from 'vitest'
import { gameLink, parseRoute } from './route.ts'

describe('parseRoute', () => {
  it('shows the local game by default', () => {
    expect(parseRoute('')).toEqual({ screen: 'local' })
    expect(parseRoute('#')).toEqual({ screen: 'local' })
    expect(parseRoute('#/')).toEqual({ screen: 'local' })
  })

  it('shows an online game for an invite link', () => {
    expect(parseRoute('#/game/abc123')).toEqual({ screen: 'game', gameId: 'abc123' })
    expect(parseRoute('#/game/A-b_9')).toEqual({ screen: 'game', gameId: 'A-b_9' })
  })

  it('shows the local game for anything else', () => {
    expect(parseRoute('#/game/')).toEqual({ screen: 'local' })
    expect(parseRoute('#/game/a/b')).toEqual({ screen: 'local' })
    expect(parseRoute('#/game/a b')).toEqual({ screen: 'local' })
    expect(parseRoute('#/games/abc')).toEqual({ screen: 'local' })
    expect(parseRoute('#/other')).toEqual({ screen: 'local' })
  })
})

describe('gameLink', () => {
  it('builds the invite link that parseRoute reads back', () => {
    const link = gameLink('http://localhost:4173', 'abc-123_X')
    expect(link).toBe('http://localhost:4173/#/game/abc-123_X')
    expect(parseRoute(new URL(link).hash)).toEqual({ screen: 'game', gameId: 'abc-123_X' })
  })
})
