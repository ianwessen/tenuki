# POC Spec — Go Board Render & Stone Placement

_Version: 0.6 | Status: Locked | Last updated: 2026-12-14_
_Parent: [architecture.spec.md](/docs/specs/architecture.spec.md)_

## 1. Purpose
Prove the core loop: a player sees a Go board, places a stone on an intersection, and the game
reflects it. Not a shippable product.

## 2. Scope
In: a 9x9 board; placing black and white stones; passing; turn display; hover preview.

Out: captures, ko, suicide, ending the game, scoring, other board sizes, saving games, accounts, play over a
network, error handling.

## 3. Domain model
Terms are defined in [go-game.domain.md](/docs/domain/go-game.domain.md).
- The board has 81 intersections, each empty, black or white.
- Black moves first and the players alternate. A turn is a placed stone or a pass.
- Scenarios name an intersection as (column, row), counted from 0 at the top left. The player sees no
  coordinate labels.
- Stones are plain flat circles.
- The board marks its star points, defined in the domain document, with small dots. They are only a
  guide: they cannot be clicked, and a point holding a stone shows the stone alone.

## 4. Acceptance criteria
1. **Board renders** — an empty 9x9 board is visible on load.
2. **Intersections are identifiable** — each is visually distinct and can be hovered.
3. **Valid placement** — clicking an empty intersection places the current player's stone.
4. **Occupied** — clicking an occupied intersection does nothing.
5. **Turn alternates** — after a placement it is the other player's turn.
6. **Turn indicator** — the player can see whose turn it is.
7. **Hover preview** — hovering an empty intersection shows a faint stone of the current color.
8. **Consistency** — the board always shows exactly the stones that have been placed.
9. **Pass** — a player can pass, which places no stone and gives the turn to the other player.
10. **Star points** — the board marks its five star points, and no other intersection.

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
    And no other intersection should have a stone
    And it should be white's turn

  Scenario: Stone placement on occupied intersection
    Given a black stone is at intersection (3, 3)
    And it is white's turn
    When I click on intersection (3, 3)
    Then the board should be unchanged
    And it should still be white's turn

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

  Scenario: Hover shows a preview stone
    Given the application has loaded
    And it is black's turn
    When I hover over empty intersection (5, 5)
    Then a faint black stone should appear at (5, 5)
    When I move my cursor away
    Then the faint stone should disappear

  Scenario: No preview over an occupied intersection
    Given a black stone is at intersection (3, 3)
    When I hover over intersection (3, 3)
    Then no faint stone should appear

  Scenario: The board marks its star points
    Given the application has loaded
    Then I should see star points at (2, 2), (6, 2), (2, 6), (6, 6) and (4, 4)
    And I should see no other star points
    When I place a stone at (4, 4)
    Then I should see star points at (2, 2), (6, 2), (2, 6) and (6, 6) only

  Scenario: Passing gives up the turn
    Given the application has loaded
    And it is black's turn
    When I pass
    Then all intersections should be empty
    And it should be white's turn
```

## 6. Success criteria
All 9 scenarios pass. Checking them by hand is acceptable for the POC.
