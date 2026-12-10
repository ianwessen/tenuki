import { describe, expect, it } from 'vitest'
import { applyMove, createGame, passTurn, resign, type GameState, type Point } from './game.ts'

/** Applies a move that is expected to be accepted. */
function move(state: GameState, point: Point): GameState {
  const outcome = applyMove(state, point)
  if (!outcome.ok) throw new Error(`refused: ${outcome.reason} at ${point.col},${point.row}`)
  return outcome.state
}

/** Plays moves written as in the spec, for example "B(1,0) W(1,1)". */
function play(moves: string, from: GameState = createGame()): GameState {
  return moves.split(' ').reduce((state, text) => {
    const [, color, col, row] = /^([BW])\((\d),(\d)\)$/.exec(text)!
    expect(state.currentPlayer).toBe(color === 'B' ? 'black' : 'white')
    return move(state, { col: Number(col), row: Number(row) })
  }, from)
}

const at = (state: GameState, col: number, row: number) => state.board[row]?.[col]
const KO = 'B(1,0) W(2,0) B(0,1) W(3,1) B(1,2) W(2,2) B(8,8) W(1,1) B(2,1)'

describe('createGame', () => {
  it('starts an empty 9x9 game with black to move', () => {
    const game = createGame()
    expect(game.board).toHaveLength(9)
    expect(game.board.flat()).toEqual(Array(81).fill('empty'))
    expect(game.currentPlayer).toBe('black')
    expect(game.moveCount).toBe(0)
    expect(game.captures).toEqual({ black: 0, white: 0 })
    expect(game.result).toBeNull()
  })
})

describe('applyMove', () => {
  it('places the current player stone at (col, row) and nowhere else', () => {
    const game = move(createGame(), { col: 2, row: 6 })
    expect(at(game, 2, 6)).toBe('black')
    expect(game.board.flat().filter((point) => point !== 'empty')).toHaveLength(1)
    expect(game.currentPlayer).toBe('white')
    expect(game.moveCount).toBe(1)
  })

  it('refuses an occupied point', () => {
    const game = play('B(3,3)')
    expect(applyMove(game, { col: 3, row: 3 })).toEqual({ ok: false, reason: 'occupied' })
  })

  it('does not modify the state it was given', () => {
    const game = createGame()
    move(game, { col: 0, row: 0 })
    expect(game).toEqual(createGame())
  })
})

describe('capture', () => {
  it('removes a single stone', () => {
    const game = play('B(1,0) W(1,1) B(0,1) W(8,8) B(2,1) W(8,7) B(1,2)')
    expect(at(game, 1, 1)).toBe('empty')
    expect(game.captures).toEqual({ black: 1, white: 0 })
  })

  it('removes a group', () => {
    const game = play('B(0,1) W(0,0) B(1,1) W(1,0) B(2,0)')
    expect(at(game, 0, 0)).toBe('empty')
    expect(at(game, 1, 0)).toBe('empty')
    expect(game.captures.black).toBe(2)
  })

  it('counts a group once when it touches the played stone on two sides', () => {
    const game = play('B(2,0) W(0,0) B(0,2) W(1,0) B(8,8) W(0,1) B(1,1)')
    expect(game.captures.black).toBe(3)
  })
})

describe('suicide', () => {
  it('is refused', () => {
    const game = play('B(8,8) W(1,0) B(8,7) W(0,1)')
    expect(applyMove(game, { col: 0, row: 0 })).toEqual({ ok: false, reason: 'suicide' })
  })
})

describe('ko', () => {
  it('refuses an immediate retake', () => {
    expect(applyMove(play(KO), { col: 1, row: 1 })).toEqual({ ok: false, reason: 'ko' })
  })

  it('allows the retake after playing elsewhere', () => {
    const game = play('W(6,6) B(6,7) W(1,1)', play(KO))
    expect(at(game, 2, 1)).toBe('empty')
    expect(game.captures).toEqual({ black: 1, white: 1 })
  })

  it('is lifted by a pass', () => {
    // White passes, black plays elsewhere, and white may then retake.
    const game = move(passTurn(play(KO)), { col: 7, row: 7 })
    expect(applyMove(game, { col: 1, row: 1 }).ok).toBe(true)
  })
})

describe('passing', () => {
  it('gives up the turn without placing a stone', () => {
    const first = play('B(3,3)')
    const passed = passTurn(first)
    expect(passed.board).toEqual(first.board)
    expect(passed.currentPlayer).toBe('black')
    expect(passed.result).toBeNull()
  })

  it('ends the game after two passes in a row', () => {
    const game = passTurn(passTurn(createGame()))
    expect(game.result).toEqual({ by: 'passes' })
    expect(applyMove(game, { col: 0, row: 0 })).toEqual({ ok: false, reason: 'over' })
    expect(passTurn(game)).toBe(game)
    expect(resign(game)).toBe(game)
  })

  it('does not end the game when a stone is played in between', () => {
    const game = passTurn(move(passTurn(createGame()), { col: 4, row: 4 }))
    expect(game.result).toBeNull()
  })
})

describe('resign', () => {
  it('makes the other player the winner', () => {
    expect(resign(createGame()).result).toEqual({ by: 'resignation', winner: 'white' })
    expect(resign(play('B(0,0)')).result).toEqual({ by: 'resignation', winner: 'black' })
  })
})
