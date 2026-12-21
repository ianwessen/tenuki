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

describe('parseRoute for accounts', () => {
  it('shows the create-account form', () => {
    expect(parseRoute('#/create-account')).toEqual({ screen: 'create-account' })
  })

  it('shows the sign-in form', () => {
    expect(parseRoute('#/sign-in')).toEqual({ screen: 'sign-in' })
  })

  it('shows the forgot-password form', () => {
    expect(parseRoute('#/forgot-password')).toEqual({ screen: 'forgot-password' })
  })

  it('reads the token a reset link came back with from the page query, before the #', () => {
    expect(parseRoute('#/reset-password', '?token=abc123')).toEqual({
      screen: 'reset-password',
      token: 'abc123',
      error: null,
    })
  })

  it('reads the error a reset link came back with, and copes with neither', () => {
    expect(parseRoute('#/reset-password', '?error=INVALID_TOKEN')).toEqual({
      screen: 'reset-password',
      token: null,
      error: 'INVALID_TOKEN',
    })
    expect(parseRoute('#/reset-password')).toEqual({
      screen: 'reset-password',
      token: null,
      error: null,
    })
  })

  it('shows where a confirmation link lands, with no error when it worked', () => {
    expect(parseRoute('#/confirmed')).toEqual({ screen: 'confirmed', error: null })
    expect(parseRoute('#/confirmed', '')).toEqual({ screen: 'confirmed', error: null })
  })

  it('reads the error a link came back with from the page query, before the #', () => {
    expect(parseRoute('#/confirmed', '?error=TOKEN_EXPIRED')).toEqual({
      screen: 'confirmed',
      error: 'TOKEN_EXPIRED',
    })
  })

  it('ignores a query on the other screens', () => {
    expect(parseRoute('#/create-account', '?error=TOKEN_EXPIRED')).toEqual({
      screen: 'create-account',
    })
    expect(parseRoute('', '?error=TOKEN_EXPIRED')).toEqual({ screen: 'local' })
  })
})

describe('gameLink', () => {
  it('builds the invite link that parseRoute reads back', () => {
    const link = gameLink('http://localhost:4173', 'abc-123_X')
    expect(link).toBe('http://localhost:4173/#/game/abc-123_X')
    expect(parseRoute(new URL(link).hash)).toEqual({ screen: 'game', gameId: 'abc-123_X' })
  })
})
