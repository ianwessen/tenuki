# Go

_Version: 0.2 | Status: Locked | Last updated: 2026-12-14_

Go (Japanese *igo*, Chinese *weiqi*, Korean *baduk*) is a two-player board game in which each player
tries to secure more of the board than the other.

Rulesets differ in places. Where they do, this document takes the **Japanese rules** as the reference.

## Equipment
- **Board:** a square grid of lines. Play happens on the **intersections** (also called **points**),
  not in the squares. 19x19 is standard; 13x13 and 9x9 are common for shorter games.
- **Stones:** black for one player, white for the other.
- **Star points** (hoshi): small dots marked on certain intersections to help the eye find its way
  about the board. They change nothing about play, though handicap stones are placed on them. A 9x9
  board has five: the four points on the third line from the edges nearest each corner, and the
  centre point (tengen).

## Play
1. The board starts empty, except in a handicap game.
2. Black moves first. Players then alternate.
3. A turn is either placing one stone on an empty point or **passing**.
4. A placed stone never moves. It leaves the board only if captured.

## Connection and capture
- Two points are **adjacent** if a line joins them directly. Diagonals do not count.
- A **group** is a set of same-colored stones connected through adjacency.
- A **liberty** is an empty point adjacent to a group.
- A group with no liberties is **captured** and removed.
- A group with exactly one liberty is in **atari**.

After a stone is placed, opposing groups without liberties are removed first. Only then are the
mover's own liberties judged. A move that captures is therefore legal even if the stone had no
liberty at the moment it was placed.

In this diagram (`X` black, `O` white, `.` empty), Black playing at `a` captures the white stone:

```
. X . .
X O a .
. X . .
```

## Restrictions on moves
- **Suicide:** a move that leaves the mover's own group without liberties, after captures. Japanese
  and most other rulesets forbid it; some, such as New Zealand rules, allow it.
- **Ko:** a player may not immediately recapture in a way that restores the position that existed
  before the opponent's last move. They must play elsewhere (or pass) first.
- **Superko:** some rulesets extend this to forbid repeating any earlier position. Variants differ on
  whether whose turn it is counts. Japanese rules instead treat a long repeating cycle as no result.

## Life and death
- An **eye** is an empty area enclosed by one group that the opponent cannot easily fill.
- A group with two separate true eyes cannot be captured. It is **alive**.
- A **dead** group is still on the board but cannot avoid capture.
- **Seki** is a standoff in which neither side can attack the other without losing, so both live.

## End of the game
A game ends in one of these ways:
- **Two consecutive passes.** The players then agree which groups are dead. Dead stones are removed
  and the result is counted. If they cannot agree, play resumes to settle the question; the exact
  procedure depends on the ruleset.
- **Resignation.** The other player wins.
- **Time.** In a timed game, a player who exceeds the limit loses.

## Scoring
**Territory** is the set of empty points surrounded by one player's living stones. Empty points that
belong to neither side are **neutral points** (*dame*).

| Method | Score counts | Typical use |
|---|---|---|
| Territory | Territory, plus stones captured from the opponent (including dead stones) | Japanese, Korean |
| Area | Territory, plus the player's own stones on the board | Chinese |

The two methods usually give the same winner. Seki is also treated differently: under Japanese rules,
empty points in a seki count for neither side.

## Balancing the game
- **Komi:** points added to White's score to offset Black's first move. 6.5 and 7.5 are common. The
  half point prevents a draw.
- **Handicap:** between players of unequal strength, Black begins with two or more stones already
  placed, and White moves first.

## Ranks
Players are graded in **kyu** (student grades, improving as the number falls) and then **dan**
(master grades, improving as the number rises).

## Term
**Tenuki:** playing elsewhere instead of answering the opponent's last local move.
