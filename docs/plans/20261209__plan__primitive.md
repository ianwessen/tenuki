# Primitive Plan — A Playable Game

_Status: Locked | Date: 2026-12-09_
Spec: [primitive.spec.md](../../apps/web/src/primitive.spec.md) (v0.1, Locked)

Slice: all nine acceptance criteria. No server or protocol package.

## Approach
The rules go in the engine, test first. The web app only shows state and passes on actions.
```
packages/engine/src/
  board.ts       neighbors, groups and liberties
  game.ts        game state and turns
apps/web/src/
  App.svelte     state, status line, capture counts, messages, Pass / Resign / New game
  board/Board.svelte   also takes a disabled flag, for a finished game
```

## Data model
```typescript
type Result = { by: 'passes' } | { by: 'resignation'; winner: Color }

type GameState = {
  board: BoardState
  currentPlayer: Color
  moveCount: number
  captures: Record<Color, number> // stones captured by each color
  passes: number                  // passes in a row
  previousBoard: BoardState | null // position before the last turn, for ko
  result: Result | null           // null while in progress
}

type MoveOutcome =
  | { ok: true; state: GameState }
  | { ok: false; reason: 'occupied' | 'suicide' | 'ko' | 'over' }

createGame(): GameState
applyMove(state: GameState, point: Point): MoveOutcome
passTurn(state: GameState): GameState
resign(state: GameState): GameState
```
- **Refusals are returned as values, not thrown.** This changes what `applyMove` returns, so the POC
  tests and `App` change with it.
- **Move order:** place the stone, remove opposing groups with no liberties, then check the mover's
  own group.
- **Ko:** a move is refused if the resulting board equals `previousBoard`. A pass also updates
  `previousBoard`, which lifts the ko.
- A finished game is returned unchanged by `passTurn` and `resign`.

## Interface
- Confirmations use the browser's built-in confirm dialog.
- The refusal message is held in `App` and cleared by the next accepted action.

## Steps
1. Replace the engine test that expects two passes not to end the game.
2. Write failing tests for capture, suicide and ko, using the spec's move sequences. Implement.
3. The same for two passes, resigning and finished games.
4. Update the web app: capture counts and messages, then game over, resign and new game.
5. Run the Primitive and POC scenarios in a browser and record the outcome below.

## Testing
Playwright was added on approval. `apps/web/e2e/` has one test for each of the 19 scenarios in the
POC and Primitive specs, run against a production build, locally and in CI.

## Outcome notes
Built 2026-12-09. 14 engine tests and 19 browser scenarios pass.

- The engine split into `board.ts` and `game.ts` as planned.
- The finished board is marked `aria-disabled`. Playwright waits on that, so the one test that clicks
  a finished board forces the click.
