# Accounts Spec — Who You Are on Tenuki

_Version: 0.2 | Status: Locked | Last updated: 2026-12-17_
_Parent: [architecture.spec.md](./architecture.spec.md)_
_Builds on: [guest-play.spec.md](./guest-play.spec.md)_

## 1. Purpose
A person can make an account, sign in on any browser, and be the same player there. Their games
belong to them rather than to one browser. Playing without an account stays possible and unchanged.

## 2. Scope
In: creating an account with an email address, a username and a password; confirming the email
address; signing in and out; staying signed in; resetting a forgotten password; limiting repeated
attempts; a signed-in player keeping their seat in a game across browsers, and showing their
username to their opponent.

Out: saved games and a history of them (the next slice), profile pages, changing the email address,
password or username while signed in, deleting an account, signing in through another service, two-step
sign-in, signing out of every browser at once, blocking or reporting other players, administration.

## 3. Domain model
- An **account** has an email address, a username and a password. The email address and the password
  are private to the owner. Nobody else is ever shown either.
- A **username** is the player's name on the site. It is chosen once and does not change, apart from
  a single change of capitalization.
- An account is **unconfirmed** until its owner has used the link sent to its email address, and
  **confirmed** after. Only a confirmed account can sign in.
- A **signed-in** browser is one that has proved it belongs to an account. A **guest** is any browser
  that has not.
- A seat in a game is held by a guest browser, as in the guest play spec, or by an account.

Behavior from the guest play spec still applies to guests.

## 4. Assumptions
Confirmed on 2026-12-14 for this stage.
1. This slice is about identity only. Saving games, and a history of them, is the next slice.
2. A player can sign in with either their email address or their username, and their password. The
   accounts ADR says sign-in is by email and also that players sign in with their username, so this
   is a reading of both. It can be narrowed to one.
3. A username is 3 to 20 characters: letters, digits and underscores. Two usernames that differ only in
   capitalization are the same name. A few names are reserved (for example "admin", "guest",
   "anonymous", "tenuki").
4. A password is 8 to 128 characters, with no other rules about what it contains.
5. A confirmation link works for 24 hours and a reset link for 1 hour. A reset link works once. A
   confirmation link opened again after the account is confirmed does nothing more than say so.
6. After 5 failed sign-in attempts for one account within 15 minutes, further attempts for it are
   refused for 15 minutes. Requests for a reset email are limited to 3 per hour for one address.
7. A signed-in browser stays signed in until it has not been used for 30 days, or until the owner
   signs out.
8. A signed-in player's seat belongs to their account. They can return to the game from any browser
   where they are signed in, and their username is shown to their opponent in place of "Guest".
   Without this, an account would offer nothing over a guest until games are saved.
9. Signing in while a guest game is open leaves that game as it is: the browser keeps its guest seat.
   The account applies to games started or joined after signing in.
10. The site never reveals whether an email address has an account. Asking for a reset, creating an
    account with an address that already has one, and a failed sign-in all answer the same way
    whatever the truth is.
11. Deleting an account is not handled in this slice. When it is, it will be a soft delete: the account
    is marked as deleted and is no longer shown or signed in to, and its record is kept.

## 5. Acceptance criteria
1. **Create an account** — with an email address, a username and a password, a person can create an
   account. They are told to check their email, and they are not signed in.
2. **Confirm the email address** — the link in the email confirms the account and signs the person in.
   A link works for 24 hours. An expired link says so and offers a new one. A link opened again, once
   the account is confirmed, says the address is already confirmed and offers a way to sign in.
3. **Unconfirmed accounts cannot sign in** — the person is told the address is not confirmed and is
   offered another email.
4. **Usernames** — a username outside the rules, a reserved one, and one already taken (ignoring
   capitalization) are each refused with the reason. A username is shown exactly as it was typed.
5. **Passwords** — a password outside the rules is refused with the reason.
6. **One account for each email address** — and capitalization of the address does not matter. Creating
   an account with an address that already has one gives the same answer as any new account (see 14).
7. **Sign in** — with an email address or a username, and the password. A signed-in player sees their
   username and a way to sign out.
8. **Wrong details** — a wrong password, and an unknown email address or username, give one message that
   does not say which was wrong.
9. **Limits on attempts** — too many failed attempts, or too many requests for a reset email, are
   refused with a message that says to try again later.
10. **Staying signed in** — a signed-in browser is still signed in after the page is refreshed or the
    browser is closed and opened again.
11. **Sign out** — signs the browser out, and it can no longer act as the account in any game.
12. **Reset a forgotten password** — a person asks for a reset with their email address, and the email
    contains a link. The link lets them choose a new password. A link works once and for 1 hour. A link
    that has expired or been used says so and offers a new one. After a reset the old password no
    longer works, and every browser signed in to the account is signed out.
13. **Seats belong to the account** — a signed-in player who starts or joins a game holds their seat
    as the account. They can return to it from another browser by signing in, and their opponent sees
    their username. A guest opponent is shown as "Guest".
14. **Nothing is given away** — asking for a reset, creating an account with an address that already has
    one, and signing in with details that do not match all answer in the same words, whether or not an
    account exists.
15. **A game already open** — signing in does not change a guest game that is open in the same browser.
16. **Guests are unaffected** — nothing in guest play needs an account, and every guest play scenario
    still passes.
17. **Other sites** — an account action sent from any page other than Tenuki's own is refused and
    changes nothing.

## 6. BDD scenarios
```gherkin
Feature: Accounts

  Scenario: Creating an account
    Given I have no account
    When I create an account with "ana@example.com", the username "Ana_9" and a good password
    Then I should see "Check your email to confirm your account"
    And I should not be signed in

  Scenario: Confirming the email address
    Given I have created an account and not confirmed it
    When I open the link in the confirmation email
    Then I should be signed in as "Ana_9"

  Scenario: A confirmation link opened again
    Given I have confirmed my account with the link in the email
    And I have signed out
    When I open the same link again
    Then I should see "Your email address is already confirmed"
    And I should see a way to sign in
    And I should not be signed in

  Scenario: An old confirmation link
    Given I have created an account and not confirmed it
    When 25 hours pass
    And I open the link in the confirmation email
    Then I should see "This link has expired"
    And I should be offered a new confirmation email

  Scenario: Signing in before confirming
    Given I have created an account and not confirmed it
    When I sign in with the right details
    Then I should see "Confirm your email address first"
    And I should be offered another confirmation email
    And I should not be signed in

  Scenario: Usernames are checked
    When I try to create an account with the username "ab"
    Then I should see "Usernames are 3 to 20 letters, digits or underscores"
    When I try to create an account with the username "admin"
    Then I should see "That username is not available"

  Scenario: A username that is taken, ignoring capitalization
    Given an account with the username "Ana_9"
    When I try to create an account with the username "ana_9"
    Then I should see "That username is not available"

  Scenario: A username is shown as typed
    Given I have confirmed an account with the username "Ana_9"
    Then I should see "Ana_9"

  Scenario: Passwords are checked
    When I try to create an account with a password of 7 characters
    Then I should see "Passwords are at least 8 characters"

  Scenario: Signing in with an email address
    Given a confirmed account
    When I sign in with its email address and password
    Then I should be signed in as its username

  Scenario: Signing in with a username
    Given a confirmed account
    When I sign in with its username and password
    Then I should be signed in as its username

  Scenario: Wrong details
    Given a confirmed account
    When I sign in with its username and a wrong password
    Then I should see "Wrong username, email address or password"
    When I sign in with an unknown username and any password
    Then I should see "Wrong username, email address or password"

  Scenario: Too many failed attempts
    Given a confirmed account
    When I fail to sign in 5 times
    And I sign in with the right details
    Then I should see "Too many attempts, try again later"
    When 16 minutes pass
    And I sign in with the right details
    Then I should be signed in

  Scenario: Too many reset requests
    When I ask for a password reset 3 times for one address
    And I ask a fourth time
    Then I should see "Too many attempts, try again later"

  Scenario: Staying signed in
    Given I am signed in
    When I refresh the page
    Then I should still be signed in
    When I close the browser and open the site again
    Then I should still be signed in

  Scenario: Signing out
    Given I am signed in
    When I sign out
    Then I should not be signed in
    And I should see a way to sign in

  Scenario: Resetting a password
    Given a confirmed account
    When I ask for a password reset with its email address
    Then I should see "If that address has an account, we have sent an email"
    When I open the link in the reset email and choose a new password
    Then I should be able to sign in with the new password
    And the old password should no longer work

  Scenario: A reset signs out every browser
    Given a confirmed account signed in on two browsers
    When the owner resets the password on one of them
    Then the other browser should no longer be signed in

  Scenario: A reset link works once and for an hour
    Given I have asked for a password reset
    When I use the link and choose a new password
    And I open the same link again
    Then I should see "This link has expired or has already been used"
    And I should be offered a new reset email
    Given I have asked for another reset
    When 61 minutes pass
    And I open that link
    Then I should see "This link has expired or has already been used"
    And I should be offered a new reset email

  Scenario: Nothing is given away
    Given a confirmed account for "ana@example.com" and no account for "nobody@example.com"
    When I ask for a password reset for each address
    Then I should see the same message for both
    When I try to create an account with "ana@example.com"
    Then I should see "Check your email to confirm your account"

  Scenario: Playing as an account
    Given Ana is signed in and Ben is a guest
    When Ana starts a game and Ben joins it
    Then Ben should see that Ana's username is "Ana_9"
    And Ana should see that Ben is "Guest"

  Scenario: Returning to a game from another browser
    Given Ana is signed in and in a game in progress
    When Ana signs in on a second browser and opens the game's link
    Then Ana should be in her seat, with the current board

  Scenario: Signing out gives up the seat
    Given Ana is signed in and in a game in progress
    When Ana signs out
    Then that browser should be unable to act in the game as Ana

  Scenario: A guest game stays a guest game
    Given I am a guest in a game in progress
    When I sign in in the same browser
    Then I should still hold my seat in that game as a guest
    And a game I start next should be held by my account

  Scenario: An account action from another site is refused
    Given a confirmed account
    When a page on another site asks to sign in as the account
    Then the request should be refused
    And nobody should be signed in
```

## 7. Success criteria
All 25 scenarios pass in end-to-end tests, and every guest play, Primitive and POC scenario still
passes. The emails an account sends can be read by the tests.

## 8. Open questions
- ? Which service sends the emails. It does not change this spec: the behavior is that an email
  arrives, with a link.
- ? Soft deleting an account (decided, later): whether its username and email address stay reserved or
  are released, and how its games are shown to opponents.
- ? What a signed-in player sees that a guest does not, once games are saved (the next spec).
- ? Whether a guest can later claim the games they played before they made an account.

## Changelog
- 0.1: first draft. Assumptions confirmed and the spec locked.
- 0.2: the library cannot tell a used reset link from an expired one, and a confirmation link opened
  again looks like success. A used or expired reset link now has one message. A confirmation link
  opened again says the address is already confirmed. Decided with the owner on 2026-12-17.
