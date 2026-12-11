---
type: adr
title: Guest play without accounts
status: accepted
date: 2026-12-10
accepted: 2026-12-10
deciders: Ian
amends: architecture.spec.md v0.9 (MVP players and build order, auth)
---

# ADR: Guest play without accounts

## Context
People should be able to play without an account, as on lichess.org. Guest games need little support
or overhead and are not saved. The architecture spec says the MVP is a game between two authenticated
players. The server still has to know which browser holds which seat, including after a page refresh.
The frontend and the API are separate origins (see the 20261207 ADR).

## Decision
1. Two people can play without accounts, joined by an invite link. This is the first MVP slice, and accounts follow.
2. A guest is identified by a long random token in a cookie. There is no user or session table for guests.
3. A guest game lives in server memory and records which token holds Black and which holds White.
   It is dropped some time after it ends or is abandoned. A server restart ends it.
4. The server decides who is moving from the cookie, never from anything the client puts in a message.
5. Game ids in invite links are long and random.

These rules apply to every request and connection, now and once accounts exist:

6. Cookies are `HttpOnly` and `SameSite=Lax`, `Secure` wherever served over HTTPS, and set for the API host only.
7. In production the frontends and API are subdomains of one registrable domain.
8. CORS allows an exact list of origins, with credentials.
9. Every request that changes state must carry an `Origin` header from that list.
10. The server checks `Origin` on every Socket.io connection, in `allowRequest`. The `cors` option does
    not cover WebSocket connections.

## Assumptions to confirm in the guest play spec
- The invite link is the only way to start a game. There is no public lobby in the MVP.
- The player who creates the game takes Black. The first other browser to open the link takes White.
- A third visitor is turned away. Spectating is out of scope.
- How long an ended or abandoned game is kept, and a limit on games held at once.

## Alternatives considered
- Require an account: simplest to build around one identity, but puts sign-up between a friend and a game.
- Guest rows in the user table (Better Auth's anonymous plugin): one identity model, but stores data for
  people who asked for nothing to be saved, and ties guest play to the auth library.
- Save guest games in the database: survives restarts, but adds storage and cleanup for games nobody keeps.
- Token in browser storage, sent in messages: no cookie rules to configure, but any injected script can read it.

## Consequences
Positive: the server, protocol and real-time play can be built and proven before any auth library; very
little data is held about guests.

Negative: deploys end games in progress; one server process only; clearing cookies loses the seat; testing
both seats on one machine needs two browser profiles or a private window.

Risks: anyone holding the invite link first can take the empty seat. Script injected into a frontend
can act as the player, though it cannot read the cookie.

## Not decided here
Accounts (see the accounts ADR), hosting, the protocol schema library, how players agree a result.
