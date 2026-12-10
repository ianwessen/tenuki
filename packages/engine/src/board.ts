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

export const valueAt = (board: BoardState, { col, row }: Point): Intersection | undefined =>
  board[row]?.[col]

const key = ({ col, row }: Point) => `${col},${row}`

export const uniquePoints = (points: Point[]): Point[] => [
  ...new Map(points.map((point) => [key(point), point])).values(),
]

/** A new board with `value` at each of the points. */
export const setPoints = (board: BoardState, points: Point[], value: Intersection): BoardState => {
  const targets = new Set(points.map(key))
  return board.map((line, row) =>
    line.map((current, col) => (targets.has(key({ col, row })) ? value : current)),
  )
}

/** The connected stones of the color at `start`, and whether they have any liberty. */
export function groupAt(board: BoardState, start: Point) {
  const color = valueAt(board, start)

  const grow = (stones: Point[], frontier: Point[]): Point[] => {
    if (frontier.length === 0) return stones
    const known = new Set(stones.map(key))
    const found = uniquePoints(
      frontier
        .flatMap(neighbors)
        .filter((point) => valueAt(board, point) === color && !known.has(key(point))),
    )
    return grow([...stones, ...found], found)
  }

  const stones = grow([start], [start])
  const hasLiberty = stones.flatMap(neighbors).some((point) => valueAt(board, point) === 'empty')
  return { stones, hasLiberty }
}

export const sameBoard = (a: BoardState, b: BoardState): boolean =>
  a.every((line, row) => line.every((value, col) => value === b[row]?.[col]))
