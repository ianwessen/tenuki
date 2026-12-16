import { describe, expect, it } from 'vitest'
import {
  actionAck,
  actionRequest,
  createResponse,
  joinResponse,
  restError,
  subscribeAck,
  subscribeRequest,
} from './messages.ts'

const emptyBoard = Array.from({ length: 9 }, () => Array.from({ length: 9 }, () => 'empty'))
const view = {
  id: 'abc',
  phase: 'playing',
  board: emptyBoard,
  currentPlayer: 'black',
  captures: { black: 0, white: 0 },
  result: null,
  moveCount: 0,
  players: { black: 'Guest', white: null },
}

describe('REST messages', () => {
  it('describes a created game and a joined seat', () => {
    expect(createResponse.safeParse({ gameId: 'abc' }).success).toBe(true)
    expect(createResponse.safeParse({ gameId: '' }).success).toBe(false)
    expect(joinResponse.safeParse({ seat: 'white' }).success).toBe(true)
    expect(joinResponse.safeParse({ seat: 'green' }).success).toBe(false)
  })

  it('describes the ways a request is refused', () => {
    ;['gone', 'full', 'busy', 'forbidden'].forEach((reason) =>
      expect(restError.safeParse({ reason }).success).toBe(true),
    )
    expect(restError.safeParse({ reason: 'ko' }).success).toBe(false)
  })
})

describe('socket messages', () => {
  it('accepts a subscribe request and an action request', () => {
    expect(subscribeRequest.safeParse({ gameId: 'abc' }).success).toBe(true)
    expect(subscribeRequest.safeParse({}).success).toBe(false)
    expect(actionRequest.safeParse({ gameId: 'abc', action: { type: 'pass' } }).success).toBe(true)
    expect(actionRequest.safeParse({ gameId: 'abc', action: { type: 'undo' } }).success).toBe(false)
  })

  it('does not accept a seat or token from the client', () => {
    const parsed = actionRequest.parse({
      gameId: 'abc',
      action: { type: 'pass' },
      seat: 'white',
      token: 'x',
    })
    expect(Object.keys(parsed).toSorted()).toEqual(['action', 'gameId'])
  })

  it('acknowledges a subscription with a seat and a view, or a reason', () => {
    expect(subscribeAck.safeParse({ ok: true, seat: 'black', view }).success).toBe(true)
    expect(subscribeAck.safeParse({ ok: false, reason: 'not-seated' }).success).toBe(true)
    expect(subscribeAck.safeParse({ ok: true, seat: 'black' }).success).toBe(false)
  })

  it('acknowledges an action, or refuses it with a reason', () => {
    expect(actionAck.safeParse({ ok: true }).success).toBe(true)
    expect(actionAck.safeParse({ ok: false, reason: 'not-your-turn' }).success).toBe(true)
    expect(actionAck.safeParse({ ok: false, reason: 'because' }).success).toBe(false)
  })
})
