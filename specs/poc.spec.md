# POC Spec — Go Board Render & Stone Placement

_Version: 0.2 | Status: Draft | Last updated: 2026-12-09_
_Parent: [architecture.spec.md](./architecture.spec.md)_

## 1. Purpose
Prove the core loop: a browser renders a Go board, a user places a stone on an intersection, and
state reflects it. Not a shippable product.

## 2. Scope
In: 9x9 board; placing black or white stones; state; turn display; hover preview.
Out: rules (captures, ko, suicide), persistence, auth, other sizes, any backend, error handling, scoring.

## 3. Domain model
Intersections are addressed (col, row), zero-indexed from top-left. Black moves first; players
alternate; no passing.
```typescript
type Intersection = 'empty' | 'black' | 'white'
type BoardState = Intersection[][] // [row][col], 9x9
type GameState = { board: BoardState; currentPlayer: 'black' | 'white'; moveCount: number }
```

## 4. Acceptance criteria
1. **Board renders** — a 9x9 grid of intersections is visible on load.
2. **Intersections are identifiable** — each is visually distinct and hoverable.
3. **Valid placement** — clicking an empty intersection places the current player's stone.
4. **Occupied** — clicking an occupied intersection does nothing.
5. **Turn alternates** — after a placement the other player is current.
6. **Turn indicator** — the UI shows whose turn it is.
7. **Hover feedback** — hovering an empty intersection shows a ghost stone.
8. **Consistency** — the visual board always matches game state.

## 5. BDD scenarios
```gherkin
Feature: Go Board Render

  Scenario: Board renders on load
    Given the application has loaded
    Then I should see a 9x9 grid of intersections
    And all intersections should be empty

  Scenario: Stone placement on empty intersection
    Given the application has loaded
    And it is black's turn
    When I click on intersection (3, 3)
    Then a black stone should appear at intersection (3, 3)
    And it should be white's turn

  Scenario: Stone placement on occupied intersection
    Given a black stone is at intersection (3, 3)
    When I click on intersection (3, 3)
    Then the board should be unchanged
    And it should still be the same player's turn

  Scenario: Turn alternates correctly
    Given the application has loaded
    When black places a stone at (2, 2)
    And white places a stone at (4, 4)
    Then it should be black's turn again

  Scenario: Turn indicator reflects current player
    Given the application has loaded
    Then the turn indicator should show "Black's turn"
    When black places a stone
    Then the turn indicator should show "White's turn"

  Scenario: Hover shows ghost stone
    Given the application has loaded
    And it is black's turn
    When I hover over empty intersection (5, 5)
    Then a semi-transparent black stone should appear at (5, 5)
    When I move my cursor away
    Then the ghost stone should disappear
```

## 6. Spike goals
| Question | How |
|---|---|
| Does SVG work well for the board? | Build it and note tradeoffs |
| Is local Svelte state enough, with rules kept in plain TypeScript? | Try it |
| Does (col, row) map cleanly to game logic? | Try it |
| What is the engine package boundary? | Extract GameState and applyMove as pure code |

## 7. Success criteria
All 6 scenarios pass (manual is fine), spike answers are appended here.

## 8. Open questions
- ? Coordinate order, and whether the UI shows letter-number notation
- ? Stone appearance: flat circles or more realistic
- ? Component breakdown: one Board, or Board with Intersection children
