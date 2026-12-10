# Primitive Spec — A Playable Game

_Version: 0.1 | Status: Locked | Last updated: 2026-12-09_
_Parent: [architecture.spec.md](../../../docs/specs/architecture.spec.md)_
_Builds on: [poc.spec.md](./board/poc.spec.md)_

## 1. Purpose
Two people at one screen can play a game of Go from the first stone to the end, with the rules
enforced. Barely usable is enough.

## 2. Scope
In: capturing, the ban on suicide, ko, ending by two passes, resigning, starting a new game.

Out: counting the score, marking dead stones, undo, other board sizes, long repeating cycles (superko),
saving games, accounts, play over a network.

## 3. Domain model
Terms and rules are defined in [go-game.domain.md](../../../docs/domain/go-game.domain.md), which takes
the Japanese rules as the reference.
- A game is either **in progress** or **over**. It is over after two passes in a row, or a resignation.
- Each player has a count of the stones they have captured.
- Moves are written as colour and (column, row), counted from 0 at the top left.

Behavior from the POC spec still applies.

## 4. Acceptance criteria
1. **Capture** — placing a stone removes every opposing group it leaves without liberties.
2. **Capture count** — the player can see how many stones each side has captured.
3. **No suicide** — a move that would leave the mover's own group without liberties, after any
   captures, is refused.
4. **Ko** — a player cannot immediately retake a stone in a way that restores the position from before
   the opponent's last move. It is allowed again after they have played or passed elsewhere.
5. **Refusals are explained** — a suicide or ko refusal says why. The board and turn do not change.
   The message goes away at the next accepted action. Clicking an occupied point stays silent.
6. **Two passes** — two passes in a row end the game.
7. **Resign** — the player whose turn it is can resign, after confirming. The other player wins.
8. **Game over** — the player can see that the game is over and how it ended. No stones can be placed,
   and passing and resigning are unavailable. The final board stays visible.
9. **New game** — a new game can be started at any time. If a game is in progress with at least one
   turn taken, it asks to confirm first.

## 5. BDD scenarios
```gherkin
Feature: A playable game

  Scenario: Capturing a single stone
    Given a new game
    When these moves are played: B(1,0) W(1,1) B(0,1) W(8,8) B(2,1) W(8,7) B(1,2)
    Then intersection (1,1) should be empty
    And black should have captured 1 stone

  Scenario: Capturing a group
    Given a new game
    When these moves are played: B(0,1) W(0,0) B(1,1) W(1,0) B(2,0)
    Then intersections (0,0) and (1,0) should be empty
    And black should have captured 2 stones

  Scenario: Suicide is refused
    Given a new game
    And these moves have been played: B(8,8) W(1,0) B(8,7) W(0,1)
    When black plays at (0,0)
    Then intersection (0,0) should be empty
    And it should still be black's turn
    And I should see "Suicide is not allowed"

  Scenario: Retaking a ko is refused
    Given a new game
    And these moves have been played: B(1,0) W(2,0) B(0,1) W(3,1) B(1,2) W(2,2) B(8,8) W(1,1) B(2,1)
    When white plays at (1,1)
    Then intersection (2,1) should still have a black stone
    And it should still be white's turn
    And I should see "Ko: you cannot retake yet"

  Scenario: A ko can be retaken after playing elsewhere
    Given a new game
    And these moves have been played: B(1,0) W(2,0) B(0,1) W(3,1) B(1,2) W(2,2) B(8,8) W(1,1) B(2,1)
    When these moves are played: W(6,6) B(6,7) W(1,1)
    Then intersection (2,1) should be empty
    And white should have captured 1 stone

  Scenario: Two passes end the game
    Given a new game
    When black passes
    And white passes
    Then I should see "Game over: both players passed"
    And clicking an intersection should place no stone
    And passing and resigning should be unavailable

  Scenario: Passes that are not in a row
    Given a new game
    When black passes
    And white plays at (4,4)
    And black passes
    Then the game should still be in progress

  Scenario: Resigning
    Given a new game
    When black resigns and confirms
    Then I should see "Game over: White wins by resignation"

  Scenario: Cancelling a resignation
    Given a new game
    When black chooses to resign and cancels
    Then the game should still be in progress
    And it should still be black's turn

  Scenario: Starting again
    Given a game that is over
    When I start a new game
    Then the board should be empty
    And both capture counts should be 0
    And it should be black's turn

  Scenario: Abandoning a game in progress
    Given a game in progress with a stone on the board
    When I choose a new game and cancel
    Then the board should be unchanged
```

## 6. Success criteria
All 11 scenarios pass, and the POC scenarios still pass.
