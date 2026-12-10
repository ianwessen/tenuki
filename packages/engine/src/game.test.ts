import { describe, expect, it } from 'vitest'
import { applyMove, createGame, passTurn } from './game.ts'

describe('createGame', () => {
  it('starts with an empty 9x9 board and black to move', () => {
    const game = createGame()
    expect(game.board).toHaveLength(9)
    expect(game.board.every((row) => row.length === 9)).toBe(true)
    expect(game.board.flat().every((point) => point === 'empty')).toBe(true)
    expect(game.currentPlayer).toBe('black')
    expect(game.moveCount).toBe(0)
  })
})

describe('applyMove', () => {
  it('places the current player stone at (col, row) and nowhere else', () => {
    const game = applyMove(createGame(), { col: 2, row: 6 })
    expect(game.board[6]?.[2]).toBe('black')
    expect(game.board.flat().filter((point) => point !== 'empty')).toHaveLength(1)
    expect(game.moveCount).toBe(1)
  })

  it('alternates turns', () => {
    const first = applyMove(createGame(), { col: 2, row: 2 })
    expect(first.currentPlayer).toBe('white')
    const second = applyMove(first, { col: 4, row: 4 })
    expect(second.board[4]?.[4]).toBe('white')
    expect(second.currentPlayer).toBe('black')
  })

  it('leaves the game unchanged on an occupied point', () => {
    const first = applyMove(createGame(), { col: 3, row: 3 })
    expect(applyMove(first, { col: 3, row: 3 })).toBe(first)
  })

  it('does not modify the state it was given', () => {
    const game = createGame()
    applyMove(game, { col: 0, row: 0 })
    expect(game).toEqual(createGame())
  })
})

describe('passTurn', () => {
  it('gives the turn to the other player without placing a stone', () => {
    const first = applyMove(createGame(), { col: 3, row: 3 })
    const passed = passTurn(first)
    expect(passed.board).toEqual(first.board)
    expect(passed.currentPlayer).toBe('black')
    expect(passed.moveCount).toBe(2)
  })

  it('allows two passes in a row without ending the game', () => {
    const game = passTurn(passTurn(createGame()))
    expect(game.currentPlayer).toBe('black')
    expect(applyMove(game, { col: 0, row: 0 }).board[0]?.[0]).toBe('black')
  })
})
