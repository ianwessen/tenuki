# Guest Play Spec — Two People, Two Screens, No Accounts

_Version: 0.2 | Status: Locked | Last updated: 2026-12-14_
_Parent: [architecture.spec.md](./architecture.spec.md)_
_Builds on: [primitive.spec.md](/apps/web/src/primitive.spec.md)_

## 1. Purpose
Two people, each on their own device, can play a full game of Go against each other without making an
account. One starts a game and sends the other an invite link. Nothing is saved once the game is gone.

## 2. Scope
In: starting a game, inviting by link, taking a seat, playing live, keeping your seat across a page
refresh, ending the game, and what happens to games that end or are left behind.

Out: accounts and sign-in (the next slice), saved games and history, a public lobby or matchmaking,
spectating, chat, clocks, undo, rematch, counting the score, marking dead stones, other board sizes,
showing whether the opponent is connected, and forfeiting a game for leaving it.

## 3. Domain model
Terms and rules are defined in [go-game.domain.md](/docs/domain/go-game.domain.md). Behavior from the
Primitive spec still applies: captures, suicide, ko, two passes, resigning and the game-over display.
- A **guest** is a person playing without an account. A browser is one guest.
- A **game** has two **seats**, Black and White. A seat is held by one guest.
- An **invite link** points to one game. Anyone who opens it can try to take the empty seat.
- A game is **waiting** (Black seated, White empty), **in progress**, or **over**.
- A game that no longer exists is **gone**. Its invite link leads nowhere.

## 4. Assumptions
Confirmed on 2026-12-14 for this stage only. Most games are expected to start from a lobby later, so
assumption 1 in particular will change in a later slice.
1. The invite link is the only way to start or join a game. There is no public lobby.
2. The person who starts the game takes Black. The first other guest to open the link takes White.
3. A third guest is turned away. They cannot watch.
4. An ended game is kept for 1 hour, then it is gone. A game with no activity for 24 hours is gone.
   At most 100 games exist at once. These numbers are guesses.
5. Both guests may leave and come back. A game waits for them and has no clock.
6. A guest who clears their browser data or uses another browser has lost their seat for good.

## 5. Acceptance criteria
1. **Start a game** — a guest can start a new game. They are given an invite link, they take Black, and
   they see that the game is waiting for an opponent.
2. **Join by link** — the first other guest to open the invite link takes White. The game goes in
   progress, and both guests see it begin with Black to move.
3. **Full game** — a guest who is not seated in a game, and opens its link while both seats are taken, is
   told the game is full. They see no board and can take no action.
4. **Waiting** — while a game is waiting, Black cannot place a stone, pass or resign.
5. **Only your turn, only your colour** — a guest can place a stone, pass or resign only when it is
   their colour's turn. The server decides this, whatever the guest's screen shows.
6. **Live play** — each accepted action shows on both screens without either guest refreshing: the
   board, the capture counts and whose turn it is.
7. **Refusals are private** — a refused move (suicide, ko or out of turn) changes nothing on either
   screen. Only the guest who tried it is told why. As in the Primitive, clicking an occupied point
   stays silent.
8. **Keeping your seat** — a guest who refreshes the page, or closes it and opens the invite link in the
   same browser, returns to their seat and sees the current position.
9. **Catching up** — a guest who was disconnected sees every move made meanwhile once they reconnect.
10. **Ending** — two passes in a row, or a resignation, end the game on both screens, saying how it
    ended. The final board stays visible and no further actions are possible.
11. **Gone** — a link to a game that does not exist, or is gone, says so. This holds for an ended game
    after it has been kept for 1 hour, and for a game with no activity for 24 hours.
12. **Busy** — when 100 games exist, starting another is refused with a message to try again later.
    Games that already exist are unaffected.
13. **Other sites** — an action sent from any page other than Tenuki's own is refused and changes
    nothing.
14. **Another game** — a guest can leave their game and start a new one. If their game is in progress,
    they are asked to confirm first. Leaving does not end the game for the other guest, and the guest
    can come back to it by its invite link.
15. **Preview on your turn only** — a guest sees a preview stone under the pointer only while the game
    is in progress and it is their colour's turn. The preview is in their colour.

## 6. BDD scenarios
```gherkin
Feature: Guest play

  Scenario: Starting a game
    Given I have no game
    When I start a game
    Then I should see an invite link
    And I should see that the game is waiting for an opponent
    And I should be Black

  Scenario: Joining by link
    Given Black has started a game
    When a second guest opens the invite link
    Then the second guest should be White
    And both guests should see an empty board
    And both guests should see that it is Black's turn

  Scenario: A third guest is turned away
    Given a game in progress between Black and White
    When a third guest opens the invite link
    Then the third guest should see "This game is full"
    And the third guest should see no board

  Scenario: Waiting for an opponent
    Given Black has started a game and nobody has joined
    Then Black should be unable to place a stone, pass or resign

  Scenario: Playing out of turn is refused
    Given a game in progress between Black and White
    When White tries to play at (4,4)
    Then intersection (4,4) should be empty for both guests
    And it should still be Black's turn for both guests
    And White should see "It is not your turn"
    And Black should see no message

  Scenario: A guest cannot act for the other colour
    Given a game in progress between Black and White
    When White sends a move for Black at (4,4)
    Then intersection (4,4) should be empty for both guests
    And it should still be Black's turn for both guests

  Scenario: A move shows on both screens
    Given a game in progress between Black and White
    When Black plays at (4,4)
    Then both guests should see a black stone at (4,4)
    And both guests should see that it is White's turn

  Scenario: A refused move stays private
    Given a game in progress between Black and White
    And these moves have been played: B(8,8) W(1,0) B(8,7) W(0,1)
    When Black plays at (0,0)
    Then Black should see "Suicide is not allowed"
    And White should see no message
    And the board should be unchanged for both guests

  Scenario: Captures show on both screens
    Given a game in progress between Black and White
    When these moves are played: B(1,0) W(1,1) B(0,1) W(8,8) B(2,1) W(8,7) B(1,2)
    Then intersection (1,1) should be empty for both guests
    And both guests should see that Black has captured 1 stone

  Scenario: Refreshing keeps my seat
    Given a game in progress between Black and White with a black stone at (4,4)
    When White refreshes the page
    Then White should still be White
    And White should see a black stone at (4,4)

  Scenario: Reopening the link keeps my seat
    Given a game in progress between Black and White
    When White closes the page and opens the invite link in the same browser
    Then White should still be White
    And White should be able to play when it is White's turn

  Scenario: Catching up after a disconnection
    Given a game in progress between Black and White
    And White is disconnected
    When Black plays at (4,4)
    And White reconnects
    Then White should see a black stone at (4,4)
    And it should be White's turn

  Scenario: Two passes end the game for both
    Given a game in progress between Black and White
    When Black passes
    And White passes
    Then both guests should see "Game over: both players passed"
    And no further actions should be possible

  Scenario: Resigning ends the game for both
    Given a game in progress between Black and White
    When Black resigns and confirms
    Then both guests should see "Game over: White wins by resignation"

  Scenario: A link to a game that does not exist
    When a guest opens an invite link to a game that does not exist
    Then the guest should see "This game no longer exists"

  Scenario: An ended game is kept for one hour
    Given a game that ended 59 minutes ago
    Then its invite link should still show the final board
    When 2 more minutes pass
    Then its invite link should show "This game no longer exists"

  Scenario: An abandoned game is dropped after a day
    Given a game in progress with no activity for 24 hours
    Then its invite link should show "This game no longer exists"

  Scenario: The server is busy
    Given 100 games exist
    When I try to start a game
    Then I should see "Too many games right now, try again later"
    And the existing games should be unaffected

  Scenario: An action from another site is refused
    Given a game in progress between Black and White
    When a page on another site sends a move for Black
    Then the move should be refused
    And the board should be unchanged for both guests

  Scenario: Leaving a game in progress
    Given a game in progress between Black and White
    When Black starts another game and confirms
    Then Black should have a new game waiting for an opponent
    And White should still see the first game in progress
    When Black opens the first game's invite link
    Then Black should still be Black in the first game, in progress

  Scenario: A preview only on my turn
    Given a game in progress between Black and White
    When White points at (4,4)
    Then White should see no preview stone
    When Black points at (4,4)
    Then Black should see a black preview stone at (4,4)
    When Black plays at (4,4)
    And White points at (0,0)
    Then White should see a white preview stone at (0,0)
```

## 7. Success criteria
All 21 scenarios pass in end-to-end tests that use two separate browsers for the two seats, and the
Primitive scenarios still pass.

## 8. Open questions
- ? A lobby for finding a game, replacing the invite link as the main way in. A later slice.
- ? Should a guest see whether their opponent is connected? Out of scope for now.
- ? How do the players settle a game that ends by two passes? It needs a way to agree the result and is
  left to a later spec.

## Changelog
- 0.2: a guest who leaves a game can come back to it by its link (was an open question, and is how it
  was built). New criterion 15: the preview stone shows only on your own turn.
- 0.1: first draft. Assumptions confirmed for this stage and the spec locked.
