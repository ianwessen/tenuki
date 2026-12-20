---
type: adr
title: Short game ids
status: accepted
date: 2026-12-20
accepted: 2026-12-20
deciders: Ian
amends: guest-play ADR (decision 5, "Game ids in invite links are long and random")
---

# ADR: Short game ids

## Context
The guest play ADR said game ids in invite links are long and random. The first build used 16 random
bytes, which makes a 22-character id. Links get shared in chats and read aloud, and the owner wants them
short and dense. Later features, such as saved games and bookmarks of noteworthy ones, will make ids
something people see and share more often.

An id is not a password. It does not give a seat to anyone who holds it, only the chance to take a free
White seat in a game that is waiting, and an account or a guest cookie decides who holds a seat. So it
needs to be unguessable in practice, not to withstand an attack on its own.

## Decision
1. A game id is 10 characters, drawn from the 26 capital letters, the 26 small letters and the 10
   digits. That is about 59 bits.
2. No hyphen or underscore, so that double-clicking a link's id selects all of it.
3. Characters are chosen with no bias towards any of them, from the server's secure random source.
4. A new id is never one that an existing game already has.
5. Ids from before this change still work in links; only the shape that new games get has changed.
6. The guest cookie token stays long (32 random bytes). It is a credential, and the id is not.

## Alternatives considered
- Keep 22 characters: nothing to change, but the links are long to share.
- 14 characters with hyphen and underscore (about 84 bits): safer by a wide margin, but longer than
  needed, and the hyphen breaks double-click selection.
- 6 to 8 characters: shorter still, but a busy site would be guessable by trying ids, and saved games
  will make many ids.
- Words (three random words): easy to say aloud, but long to type and needs a word list.

## Consequences
Positive: invite links are about 12 characters shorter and the id selects whole.

Negative: 59 bits is more guessable than 128. With at most 100 games alive at once (guest play spec), a
guess hits a live game with a chance of about one in 10^16, and a guess can only take a seat that is
free. If many more games are kept, or the id ever stands in for access to something private, the length
should be raised first.

Risks: saved games and any short-link feature will want ids that are stable and unique forever, not only
among live games. That is a decision for those specs.

## Not decided here
A URL shortener for making selected games extremely shareable (an idea for later, with saved games), and
what ids saved games use.
