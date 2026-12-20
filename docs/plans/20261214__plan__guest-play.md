# Guest Play Plan — Two People, Two Screens

_Status: Locked | Date: 2026-12-14_
Spec: [guest-play.spec.md](/docs/specs/guest-play.spec.md) (v0.1, Locked)
Decisions: [guest play ADR](/docs/adr/20261210__adr__guest-play.md), [architecture.spec.md](/docs/specs/architecture.spec.md) (v0.11)

Slice: all 14 acceptance criteria. No accounts, no database.

## Approach
The server holds each game in memory and is the only place a move is judged. The browser shows what
the server sends and asks for actions. The rules stay in `packages/engine`.

```
packages/protocol/src/
  game.ts        GameView: what a client may see of a game
  rest.ts        create and join: request and response schemas
  socket.ts      subscribe and action messages, acks, and the event map
apps/server/src/
  room.ts        pure: one game, its two seats, and the rules for who may do what
  expiry.ts      pure: is a room gone, are there too many
  store.ts       the edge: the one mutable map of rooms
  guest.ts       the edge: token cookie, read and issue
  origin.ts      the Origin check for REST and for sockets
  app.ts         createApp(config): Express routes and Socket.io wiring
  main.ts        reads the environment, calls createApp, listens
apps/server/e2e/
  server.ts      the test entry: createApp with a controllable clock and /__test routes
apps/web/src/
  App.svelte     picks the screen from the URL
  LocalGame.svelte   the Primitive game, moved here unchanged, plus a "Play a friend online" button
  online/OnlineGame.svelte   waiting, full, gone, playing and over
  online/client.ts   every call to the server, in one module
  route.ts       pure: URL -> screen
```
Boundaries hold: the web and the server share only `protocol` and `engine`; neither imports the other.

## Data model
```typescript
// packages/protocol, as Zod schemas, with the types inferred from them
type Phase = 'waiting' | 'playing' | 'over'

type GameView = {
  id: string
  phase: Phase
  board: BoardState
  currentPlayer: Color
  captures: Record<Color, number>
  result: Result | null
  moveCount: number
} // no previousBoard, no tokens

type Action = { type: 'play'; point: Point } | { type: 'pass' } | { type: 'resign' }

type Reason = Refusal | 'not-your-turn' | 'waiting' | 'not-seated' | 'gone' | 'invalid'
```
```typescript
// apps/server, pure
type Room = {
  id: string
  seats: { black: string; white: string | null } // guest tokens
  game: GameState
  createdAt: number
  lastActivityAt: number
  endedAt: number | null
}

newRoom(id: string, blackToken: string, now: number): Room
seatFor(room: Room, token: string): Color | null
join(room: Room, token: string, now: number): { room: Room; seat: Color } | { full: true }
act(room: Room, token: string, action: Action, now: number): { ok: true; room: Room } | { ok: false; reason: Reason }
view(room: Room): GameView
isGone(room: Room, now: number, limits: Limits): boolean
```
- `act` refuses, in this order: `not-seated`, `waiting`, `not-your-turn`, then whatever the engine returns.
  Resigning follows the Primitive: the player whose turn it is resigns.
- `join` by a token that already holds a seat returns that seat. It never takes the second seat.
- The store is the only mutable thing: a `Map<string, Room>` replaced entry by entry. Everything else
  returns new values.

## Interface
**REST** (every `POST` needs an allowed `Origin`, else 403):
- `POST /games` creates a room, seats the caller as Black, answers `201 { gameId }`. 503 when the
  store is full.
- `POST /games/:id/join` answers `200 { seat }`, `404` if the room does not exist or is gone, `409`
  if both seats are held by others. It is also what issues the token cookie to a new browser.

**Socket.io**, connection refused in `allowRequest` unless `Origin` is allowed. Who the guest is comes
from the cookie on the handshake, never from a message:
- `subscribe { gameId }` with an ack `{ ok: true, seat, view } | { ok: false, reason }`. Refused
  with `not-seated` unless the token holds a seat, so a turned-away guest never receives a board.
- `action { gameId, action }` with an ack `{ ok: true } | { ok: false, reason }`. A refusal goes only
  to the sender, through the ack.
- Server to client: `game` with a `GameView`, sent to everyone in the room after every accepted
  change, including a second guest joining.

Reconnecting means subscribing again, which returns the current view. There is no replay of moves.

**Cookie:** a 32-byte random token, `HttpOnly`, `SameSite=Lax`, no `Domain` (API host only), `Secure`
when `NODE_ENV=production`, `Max-Age` 7 days. Game ids were 16 random bytes, base64url (22 characters); see docs/adr/20261220__adr__short-game-ids.md for the 10-character ids used now.

**Config** from the environment: `PORT`, `ORIGINS` (a comma-separated list, required), `MAX_GAMES`
(100), `ENDED_KEEP_MS` (1 hour), `IDLE_KEEP_MS` (24 hours). `createApp` takes them as an argument, with
a clock, so tests can change them.

**Web:** the URL fragment picks the screen, so no router is added and no static host needs a fallback:
`#/game/<id>` is the online game, anything else is the local game. The invite link is
`<origin>/#/game/<id>`. The server address comes from `VITE_SERVER_URL`. `Board.svelte` is narrowed to take
only the `board` and `currentPlayer` it already reads, so a `GameView` can feed it.

## Steps
Each step: failing test, then code, then the next.
1. **Scaffold.** Add the workspaces `packages/protocol` and `apps/server`, with `check` scripts, the
   root `dev:server` script and the lint and type-check wiring. Dependencies below.
2. **Room core** (Vitest, no I/O). Tests for newRoom, join, act and view, using the spec's own moves:
   waiting, out of turn, acting for the other colour, a capture, two passes, resignation, and a
   private refusal. Then `expiry.ts`: ended 59 and 61 minutes, idle 24 hours, the 100-game cap.
3. **Protocol.** Schemas for the messages above. The server parses every inbound payload; a failure
   answers `invalid`.
4. **REST and cookie** (Vitest, a real server on port 0, `fetch`). Create, join, join again, full,
   gone, busy, a wrong `Origin`, and the cookie's attributes.
5. **Sockets** (Vitest, two `socket.io-client` connections). Subscribe, action, broadcast, a refused
   `Origin`, a guest who is not seated, and reconnecting.
6. **Test entry and Playwright.** `apps/server/e2e/server.ts` and a second `webServer` entry in
   `apps/web/playwright.config.ts`. Helpers for two browser contexts.
7. **Web, in four slices, e2e first.** Each slice starts with its failing scenarios.
   1. Start, join, full, gone, waiting.
   2. Live play: out of turn, the other colour, both screens update, a private refusal, captures,
      two passes, resignation.
   3. Keeping the seat: refresh, reopening the link, catching up.
   4. Time, capacity and other sites: the 1 hour and 24 hour scenarios, busy, a foreign `Origin`,
      and leaving a game.
8. **Close out.** Run `lint`, `check`, `test`, `build` and `e2e`. Update the spec if building taught
   something. Regenerate the index. Write the outcome notes below.

## Testing
- **Vitest** covers the room core, expiry, the protocol schemas, and the server through real sockets.
  It runs in `npm test` with everything else.
- **Playwright** has one test for each of the 20 scenarios, with the same names, in
  `apps/web/e2e/guest-play.e2e.ts`. The two seats are two browser contexts, so each has its own cookie.
  The primitive and POC e2e tests stay as they are and must still pass.
- **A test-only entry.** The time scenarios and the 100-game scenario need a clock and an empty
  server. `apps/server/e2e/server.ts` builds the same app with a fake clock and adds
  `POST /__test/advance` and `POST /__test/reset`. `main.ts` never imports it, so production has no
  such routes. A test entry in the project's own repo is not production code, but a reviewer should
  confirm the import direction.
- **One file, run in order.** The guest scenarios share one test server and reset it before each test.
  Playwright runs the tests of one file in order on one worker, so this works as long as every guest
  scenario stays in that file.
- **Foreign origin scenario.** It sends the request with an `Origin` header from outside the list,
  with the real cookie, to prove the Origin check is what refuses it. The browser's `SameSite` rule is
  a second layer that this test does not cover.

## Dependencies
Added on approval, each for one job:
- `zod` in `packages/protocol`: the schemas.
- `express` and `cors` in `apps/server`: the routes, and the exact-list CORS the ADR asks for.
- `socket.io` in `apps/server` and `socket.io-client` in `apps/web` and as a dev dependency of the server's tests.
- `@types/express`, `@types/cors`: types only.

Not added: a cookie library (reading one header is a few lines), Supertest (`fetch` against a port-0
server does the job), a router, `concurrently` (two terminals run `dev` and `dev:server`), and a test
runner for the server (Vitest already runs).

## Risks and open implementation questions
- **Simulating a dropped connection.** The "catching up" scenario needs White offline while Black plays.
  `context.setOffline` may not close an open WebSocket. If it does not, intercept the socket with
  `page.routeWebSocket`. I will find out in slice 7.3 and note which worked.
- **Types drifting from the engine.** `GameView` repeats the shape of the engine's types. The protocol
  imports the engine's types, and a compile-time check fails the build if they differ.
- **Cookie behavior across ports.** In development and tests the web app is on `localhost:4173` and the
  server on `localhost:3001`. Those are the same site, so the `SameSite=Lax` cookie is sent. If a
  browser disagrees, the e2e tests will show it at step 7.1.
- **The seat is lost with the cookie.** This is in the spec's assumptions and is not a defect.
- **Memory.** Rooms are dropped lazily on access and by a periodic sweep started in `main.ts`. A leak
  would show in a test that creates and expires many games.
- **Not in this plan:** the protocol contract tests listed in HANDOFF as proposed. The socket tests
  already exercise the schemas, so I left them for you to approve separately.

## Outcome notes
Built 2026-12-14. 106 Vitest tests and 39 Playwright tests pass: the 20 guest play scenarios, one
test each with the spec's name, and the 19 POC and Primitive scenarios. The guest play file was run
repeatedly with no flakiness.

**Differences from the plan**
- The REST and socket schemas are in one `messages.ts`, not `rest.ts` and `socket.ts`.
- `act` checks "over" before "not your turn", so once a game ends both seats are told `over`.
- `createApp` also returns its Express `app`, which is how the test entry adds its routes. The test
  entry empties the server by sweeping with nothing kept, so the store has no extra method for it.
- The board stays open to clicks during a game in progress, whoever's turn it is. The spec has a
  player told "It is not your turn", so the click has to reach the server. Pass and Resign are
  disabled out of turn.
- Wording the two games share moved to `text.ts`, and `ui.ts` holds the button styles.
- At the owner's request, resigning and starting a new game use an in-app dialog
  (`ConfirmDialog.svelte`) instead of the browser's `confirm`, in the local game as well. The
  Primitive e2e tests were changed to match. The spec scenarios did not change.
- A "New game" button on the online screen starts another game, which the plan did not list. It is
  how the "Leaving a game in progress" scenario is done.
- `online/start.ts` holds the start-a-game step and its failure wording, used by both screens.
- A runbook, `docs/runbooks/debug-guest-play.runbook.md`, was added at the owner's request.

**What the tests showed**
- Several scenarios passed the first time they ran, because the server had been built and tested
  first: the foreign origin, both expiry scenarios, keeping a seat, and acting for the other colour.
  They stand as guards. The disconnection scenario was shown to fail when the client's re-subscribe
  was removed.
- The disconnection risk in this plan came true: `context.setOffline` does not force a reconnect.
  The test now cuts the connection itself. It must wait for the connection to finish upgrading to a
  WebSocket first. The runbook records this.
- Cookies across ports worked as expected: `localhost:4173` to `localhost:3001` is one site.

**Left out, on purpose**
- A limit per guest or per address on starting games.
- The protocol contract tests from HANDOFF. The socket tests exercise the schemas.
- On the other guest's screen, hovering a point shows a ghost stone in the colour of the player to
  move, even when it is not their turn.
