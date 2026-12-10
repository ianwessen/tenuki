export const BOARD_SIZE = 9

export type Color = 'black' | 'white'
export type Intersection = 'empty' | Color
export type BoardState = Intersection[][] // [row][col]
export type Point = { col: number; row: number }

export function emptyBoard(): BoardState {
  return Array.from({ length: BOARD_SIZE }, () =>
    Array.from({ length: BOARD_SIZE }, (): Intersection => 'empty'),
  )
}

export function neighbors({ col, row }: Point): Point[] {
  return [
    { col: col - 1, row },
    { col: col + 1, row },
    { col, row: row - 1 },
    { col, row: row + 1 },
  ].filter((p) => p.col >= 0 && p.col < BOARD_SIZE && p.row >= 0 && p.row < BOARD_SIZE)
}

/** The connected stones of the color at `start`, and whether they have any liberty. */
export function groupAt(board: BoardState, start: Point) {
  const color = board[start.row]![start.col]
  const stones = [start]
  const seen = new Set([`${start.col},${start.row}`])
  let hasLiberty = false

  // `stones` grows while it is being walked.
  for (const stone of stones) {
    for (const next of neighbors(stone)) {
      const value = board[next.row]![next.col]
      const key = `${next.col},${next.row}`
      if (value === 'empty') {
        hasLiberty = true
      } else if (value === color && !seen.has(key)) {
        seen.add(key)
        stones.push(next)
      }
    }
  }
  return { stones, hasLiberty }
}

export function sameBoard(a: BoardState, b: BoardState): boolean {
  return a.every((line, row) => line.every((value, col) => value === b[row]![col]))
}
