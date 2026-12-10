import {
  emptyBoard,
  groupAt,
  neighbors,
  sameBoard,
  setPoints,
  uniquePoints,
  valueAt,
  type BoardState,
  type Color,
  type Point,
} from './board.ts'

export { BOARD_SIZE } from './board.ts'
export type { BoardState, Color, Intersection, Point } from './board.ts'

export type Result = { by: 'passes' } | { by: 'resignation'; winner: Color }

export type GameState = {
  board: BoardState
  currentPlayer: Color
  moveCount: number
  captures: Record<Color, number> // stones captured by each color
  passes: number // passes in a row
  previousBoard: BoardState | null // position before the last turn, for ko
  result: Result | null // null while in progress
}

export type Refusal = 'occupied' | 'suicide' | 'ko' | 'over'
export type MoveOutcome = { ok: true; state: GameState } | { ok: false; reason: Refusal }

export function createGame(): GameState {
  return {
    board: emptyBoard(),
    currentPlayer: 'black',
    moveCount: 0,
    captures: { black: 0, white: 0 },
    passes: 0,
    previousBoard: null,
    result: null,
  }
}

const opponent = (color: Color): Color => (color === 'black' ? 'white' : 'black')

const refuse = (reason: Refusal): MoveOutcome => ({ ok: false, reason })

/** The stones that a stone of `mover` at `point` leaves without liberties. */
const capturedBy = (board: BoardState, point: Point, mover: Color): Point[] =>
  uniquePoints(
    neighbors(point)
      .filter((next) => valueAt(board, next) === opponent(mover))
      .map((next) => groupAt(board, next))
      .filter((group) => !group.hasLiberty)
      .flatMap((group) => group.stones),
  )

export function applyMove(state: GameState, point: Point): MoveOutcome {
  if (state.result) return refuse('over')
  if (valueAt(state.board, point) !== 'empty') return refuse('occupied')

  const mover = state.currentPlayer
  const placed = setPoints(state.board, [point], mover)
  // Opposing stones come off first; only then are the mover's own liberties judged.
  const captured = capturedBy(placed, point, mover)
  const board = setPoints(placed, captured, 'empty')

  if (!groupAt(board, point).hasLiberty) return refuse('suicide')
  if (state.previousBoard && sameBoard(board, state.previousBoard)) return refuse('ko')

  return {
    ok: true,
    state: {
      ...state,
      board,
      currentPlayer: opponent(mover),
      moveCount: state.moveCount + 1,
      captures: { ...state.captures, [mover]: state.captures[mover] + captured.length },
      passes: 0,
      previousBoard: state.board,
    },
  }
}

/** Gives the turn to the other player. A second pass in a row ends the game. */
export function passTurn(state: GameState): GameState {
  if (state.result) return state
  const passes = state.passes + 1
  return {
    ...state,
    currentPlayer: opponent(state.currentPlayer),
    moveCount: state.moveCount + 1,
    passes,
    previousBoard: state.board,
    result: passes >= 2 ? { by: 'passes' } : null,
  }
}

/** The player whose turn it is resigns. */
export function resign(state: GameState): GameState {
  if (state.result) return state
  return { ...state, result: { by: 'resignation', winner: opponent(state.currentPlayer) } }
}
