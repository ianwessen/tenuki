export const BOARD_SIZE = 9

export type Color = 'black' | 'white'
export type Intersection = 'empty' | Color
export type BoardState = Intersection[][] // [row][col]
export type Point = { col: number; row: number }
export type GameState = { board: BoardState; currentPlayer: Color; moveCount: number }

export function createGame(): GameState {
  const board = Array.from({ length: BOARD_SIZE }, () =>
    Array.from({ length: BOARD_SIZE }, (): Intersection => 'empty'),
  )
  return { board, currentPlayer: 'black', moveCount: 0 }
}

/** Returns the next state, or the state it was given if the point is not empty. */
export function applyMove(state: GameState, { col, row }: Point): GameState {
  if (state.board[row]?.[col] !== 'empty') return state

  const board = state.board.map((line) => [...line])
  board[row]![col] = state.currentPlayer
  return endTurn(state, board)
}

/** Gives the turn to the other player without placing a stone. */
export function passTurn(state: GameState): GameState {
  return endTurn(state, state.board)
}

function endTurn(state: GameState, board: BoardState): GameState {
  return {
    board,
    currentPlayer: state.currentPlayer === 'black' ? 'white' : 'black',
    moveCount: state.moveCount + 1,
  }
}
