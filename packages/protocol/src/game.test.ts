import type { BoardState, Color, Point, Result } from '@tenuki/engine'
import { describe, expect, expectTypeOf, it } from 'vitest'
import { action, boardView, gameView, type Action, type GameView } from './game.ts'

const emptyRow = Array.from({ length: 9 }, () => 'empty')
const emptyBoard = Array.from({ length: 9 }, () => emptyRow)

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

describe('the protocol types match the engine', () => {
  it('uses the engine board, colours, points and results', () => {
    expectTypeOf<GameView['board']>().toEqualTypeOf<BoardState>()
    expectTypeOf<GameView['currentPlayer']>().toEqualTypeOf<Color>()
    expectTypeOf<GameView['result']>().toEqualTypeOf<Result | null>()
    expectTypeOf<Extract<Action, { type: 'play' }>['point']>().toEqualTypeOf<Point>()
  })
})

describe('gameView', () => {
  it('accepts a view', () => {
    expect(gameView.safeParse(view).success).toBe(true)
  })

  it('accepts a finished game with a result', () => {
    const over = { ...view, phase: 'over', result: { by: 'resignation', winner: 'white' } }
    expect(gameView.safeParse(over).success).toBe(true)
  })

  it('rejects a board of the wrong size', () => {
    expect(boardView.safeParse(emptyBoard.slice(1)).success).toBe(false)
    expect(boardView.safeParse(emptyBoard.map((row) => row.slice(1))).success).toBe(false)
  })

  it('rejects an unknown phase and a resignation without a winner', () => {
    expect(gameView.safeParse({ ...view, phase: 'paused' }).success).toBe(false)
    expect(gameView.safeParse({ ...view, result: { by: 'resignation' } }).success).toBe(false)
  })

  it('names the players, with no name for a free seat', () => {
    const both = { ...view, players: { black: 'Ana_Go', white: 'Guest' } }
    expect(gameView.parse(both).players).toEqual({ black: 'Ana_Go', white: 'Guest' })
    expect(gameView.parse(view).players).toEqual({ black: 'Guest', white: null })
  })

  it('rejects a view without players, and a player with an empty name', () => {
    const without = { ...view, players: undefined }
    expect(gameView.safeParse(without).success).toBe(false)
    expect(gameView.safeParse({ ...view, players: { black: '', white: null } }).success).toBe(false)
  })

  it('carries no tokens and no ko state', () => {
    const parsed = gameView.parse({ ...view, previousBoard: emptyBoard, seats: { black: 'x' } })
    expect(Object.keys(parsed).toSorted()).toEqual(Object.keys(view).toSorted())
  })
})

describe('action', () => {
  it('accepts play, pass and resign', () => {
    expect(action.safeParse({ type: 'play', point: { col: 4, row: 4 } }).success).toBe(true)
    expect(action.safeParse({ type: 'pass' }).success).toBe(true)
    expect(action.safeParse({ type: 'resign' }).success).toBe(true)
  })

  it('rejects a point off the board, a fractional point and an unknown type', () => {
    expect(action.safeParse({ type: 'play', point: { col: 9, row: 0 } }).success).toBe(false)
    expect(action.safeParse({ type: 'play', point: { col: -1, row: 0 } }).success).toBe(false)
    expect(action.safeParse({ type: 'play', point: { col: 1.5, row: 0 } }).success).toBe(false)
    expect(action.safeParse({ type: 'play' }).success).toBe(false)
    expect(action.safeParse({ type: 'undo' }).success).toBe(false)
  })
})
