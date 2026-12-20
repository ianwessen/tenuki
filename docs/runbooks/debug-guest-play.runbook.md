# Debugging Guest Play

_Last updated: 2026-12-14 (after the web slices)_
_Behavior: [guest-play.spec.md](/docs/specs/guest-play.spec.md). Reasons: [guest play ADR](/docs/adr/20261210__adr__guest-play.md). Build: [guest play plan](/docs/plans/20261214__plan__guest-play.md)._

For when two people playing over the network is not working, or you come back to this after a break
and need to find your feet. No networking knowledge is assumed. Terms are explained where they first
matter.

## 1. The picture
Three programs are involved.
- **The web app** runs in each player's browser. It draws the board and sends what the player does.
- **The server** (`apps/server`) holds every game in its memory and decides what is allowed. It is
  the only place a move is judged. The browsers are only screens.
- **The rules** (`packages/engine`) are used by the server. The same code also runs the local game.

A game goes like this.
1. Black presses "Play a friend online". The browser asks the server to make a game. The server
   answers with a short random id (10 letters and digits) and hands the browser a **cookie**: a small private note the
   browser keeps and shows the server on every later visit. The cookie is how the server knows "this
   is the same person" without any account. It says nothing else.
2. Black is sent to a link that ends in the game id, and sends it to a friend.
3. The friend opens the link. The browser asks the server to join. The server sees there is no cookie
   yet, makes a new one, and gives the friend the White seat. A person who already holds a seat gets
   the same seat back. A third person is told the game is full.
4. Each browser opens a **live connection** to the server (a socket: a line that stays open, so the
   server can send news without being asked). Each player's moves go down that line. The server
   checks them, and tells both browsers the new board.

Two things follow that explain most problems.
- **Who you are is only the cookie.** A different browser, a private window, or cleared cookies is a
  different person, who has lost the seat for good.
- **The server keeps games in memory only.** Restarting the server ends every game.

## 2. Running it
Run these from the repository root.

| To do | Command |
|---|---|
| Start the web app for development | `npm run dev` (at http://localhost:5173) |
| Start the server for development | `npm run dev:server` (at http://localhost:3000) |
| Run the rule and server tests | `npm test` |
| Run the browser tests | `npm run e2e` |

To play against yourself, start both, then use two **separate browser profiles** (or one normal window
and one private window). Two tabs in the same window share a cookie, so they are the same person.

The server will not start without `ORIGINS`, the list of web addresses allowed to talk to it. The
`dev:server` script sets it to the dev web app's address. In production it must list the real
address of the web app, exactly as it appears in the browser's address bar (see below).

## 3. Symptom, likely cause, how to check

### "Could not start a game" or "Could not reach the game"
The browser could not get a good answer from the server.
- **The server is not running.** Check the terminal running `npm run dev:server`. Open
  http://localhost:3000/games in a browser: "Cannot GET /games" means it is running.
- **The web app is pointed at the wrong server.** It uses `VITE_SERVER_URL`, or
  http://localhost:3000 if that is not set. A production build bakes the value in when it is built.
- **The server refuses this web address.** It only answers addresses in `ORIGINS`. The match is
  exact: `http://localhost:5173` is not `http://127.0.0.1:5173`, is not `https://...`, and a trailing
  `/` breaks it. Open the browser's developer tools, Network tab, find the request, and look for the
  status **403**. That is this problem.

### The server stops at once, saying "ORIGINS is required"
`ORIGINS` was not set. Give it a comma-separated list, for example
`ORIGINS=http://localhost:5173 npm run dev:server`.

### "This game no longer exists"
One of four things. The server holds nothing after it forgets a game, so it cannot tell which.
1. **The server was restarted.** Every game is gone. This includes a development server that
   restarted itself after you edited a file.
2. **The game ended more than an hour ago.** Ended games are kept for one hour.
3. **Nobody has done anything in it for a day.**
4. **The link was copied wrongly.** Compare it with the link Black was shown.

### "This game is full" when you are one of the players
The server does not recognise your browser as either player.
- You are in a different browser, profile or private window from the one that joined.
- Cookies were cleared.
- The cookie is not being kept (see "works locally but not when deployed" below).
There is no way back into the seat. Start a new game.

### Moves do not show up on the other screen
The live connection is down or never opened.
- Open the browser's developer tools, Network tab, filter on `socket.io`. A line that keeps failing
  means no connection. A working one shows a status 101 (the browser asking to switch to the
  live line) or repeating requests that stay open.
- **A proxy or hosting setup that does not pass live connections through.** Test without it first.
- **The connection was refused for its origin.** The server checks the web address on the live
  connection as well as on ordinary requests. The same exact-match rule as above applies.
- If a player's connection drops, the page reconnects by itself, usually within a few seconds, and
  then shows the current board. A player who closes and reopens the link also gets the current board.

### "Too many games right now, try again later"
The server already holds its limit of games (100 by default, `MAX_GAMES`). Games that have ended or
gone quiet are dropped automatically (see section 4), so this clears by itself. Games already in
progress are not affected, and neither is joining them. To allow more, raise `MAX_GAMES`. A limit per
person or per address does not exist yet, so one script can use up all the room.

### I pressed "New game" in the middle of a game
Expected. A game in progress asks first. Leaving does not end it: the opponent can carry on, and you
can return to it by opening its link again in the same browser. A game that has not started, or has
ended, does not ask.

### "It is not your turn" when you think it is
The server believes it is the other colour's turn, and the server is right. Check the status line
above the board on both screens. A move that was refused changes nothing, so the board is the truth.

### Works locally but not when deployed
Almost always the cookie. The browser only sends it when:
- the web app and the server are on the **same site**, meaning subdomains of one registrable domain
  (for example `play.example.com` and `api.example.com`). Different domains will not work. The
  reasons are in the guest play ADR.
- the cookie is marked **Secure** exactly when the pages are served over HTTPS. The server does this
  when `NODE_ENV` is `production`. A production server reached over plain HTTP loses the cookie, so
  nobody keeps a seat.
- `ORIGINS` lists the deployed web address, spelt exactly as in the address bar.
To see it: Network tab, click the request to the server, look at the Response Headers for
`Set-Cookie`, then the next request's Request Headers for `Cookie`. If the first has it and the
second does not, the browser refused to keep it.

### Games disappear after a deploy
Expected. Games live in the server's memory and a deploy restarts it.

## 4. Where the limits are set
These are environment variables for the server, with defaults.

| Variable | Default | What it limits |
|---|---|---|
| `PORT` | 3000 | where the server listens |
| `MAX_GAMES` | 100 | games held at once |
| `ENDED_KEEP_MS` | 1 hour | how long an ended game stays |
| `IDLE_KEEP_MS` | 24 hours | how long a game with no activity stays |

## 5. When a test fails
`npm test` checks the rules and the server on their own. `npm run e2e` starts a web build **and** a
test server, opens real browsers, and plays games between two of them.
- **"port already in use"** (3001 or 4173): another copy is running. Stop it. The tests will not
  reuse one.
- **Every guest play test must stay in `apps/web/e2e/guest-play.e2e.ts`.** They share one test
  server which is emptied before each test. In two files they could run at the same moment and
  clear each other's games.
- **Time-based tests move the clock, they do not wait.** "An ended game is kept for one hour" asks
  the test server to jump forward 59 and then 61 minutes.
- **The test server is not the real one.** `apps/server/e2e/server.ts` is the same server with a
  clock the tests can move forward (to test "an hour later") and a reset. The real entry point
  does not include these.
- **The "Catching up after a disconnection" test takes a few seconds on purpose.** It cuts one
  player's live connection, lets the other play, then lets the first back in and waits for the page
  to reconnect on its own. Simply going offline would not test this: the browser holds the messages
  and delivers them afterwards, and nothing reconnects. The test waits for the connection to finish
  upgrading before it cuts, because cutting too early leaves a fallback line open that still
  delivers.
- To see what a failed browser test saw, run `npx playwright show-trace` on the file it names under
  `apps/web/test-results/`.
