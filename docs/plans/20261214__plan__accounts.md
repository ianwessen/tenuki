# Accounts Plan — Who You Are on Tenuki

_Status: Locked | Date: 2026-12-14_
Spec: [accounts.spec.md](/docs/specs/accounts.spec.md) (v0.2, Locked)
Decisions: [accounts ADR](/docs/adr/20261210__adr__accounts-with-better-auth.md), [guest play ADR](/docs/adr/20261210__adr__guest-play.md), [architecture.spec.md](/docs/specs/architecture.spec.md) (v0.11)

Slice: all 17 acceptance criteria. No saved games, no history, no real email provider.

Better Auth's behavior below comes from its documentation as read on 2026-12-14. Anything marked
**verify** was not stated there, and is checked by a test or by the compiler when it is built.

## Approach
Better Auth does the accounts, in one server module, on a SQLite database through Drizzle. The rest
of the server asks that module one question: who is this request from? The game code then holds a
seat for a user or for a guest, and shows each player's name.

```
packages/protocol/src/
  game.ts          GameView gains `players`: the name shown for each seat
apps/server/src/
  db/
    schema.ts      Better Auth's tables (generated once, then ours) and the `attempt` table
    index.ts       opens the database; applies the migrations
  mail.ts          the Mailer interface; a console mailer and a memory mailer
  auth/
    index.ts       the only file that imports Better Auth; builds the auth handler
    attempts.ts    pure: when is an account locked out (failures in a window)
    limits.ts      the edge: stores failures in `attempt`, and answers "locked?"
  viewer.ts        who a request or a connection is from: a user, a guest, or nobody
  room.ts          seats hold an identity and a name, not a bare token
  app.ts           mounts the auth handler; viewers replace tokens in the routes and sockets
apps/server/drizzle/   generated SQL migrations, committed
apps/server/e2e/server.ts   memory mailer, /__test/emails, time shifting for sessions and links
apps/web/src/
  auth/client.ts   sign up, sign in, sign out, reset, "who am I": the one module that calls them
  auth/*.svelte    the forms and notices
  route.ts         gains the account screens
```
The web app and the server still share only `protocol` and `engine`.

## Decisions
**Database:** SQLite through `better-sqlite3`. Drizzle 0.45 has no driver for Node's built-in
`node:sqlite`; that exists only in the 1.0 release candidate. `better-sqlite3` works in both lines
and is the proven choice. It is a native module, so CI must be able to install it (see Risks).
Production is assumed to be PostgreSQL (architecture spec). The schema is written for SQLite now, and
a production database will need the same tables written again for it. That is a later cost, not
hidden.

**Email:** the provider is not chosen. Everything sends through a small `Mailer` interface:
`send({ to, subject, text })`. In development a console mailer prints the email, link included. In
tests a memory mailer keeps it so a test can read it. A real provider is added behind the same
interface when hosting is decided (HANDOFF question 1 stays open, needed before deployment).

**Who someone is:** `viewer.ts` answers with `{ user, guestToken }`. A request can carry both a
signed-in account and a guest cookie, and the two are kept apart:
- A viewer proves one or two *identities*: `user:<id>` and `guest:<token>`.
- A seat is found if it is held by any identity the viewer proves. So a signed-in browser still holds
  its earlier guest seat (spec 15).
- A new seat is taken as the account when signed in, and as the guest otherwise (spec 13).
- Each seat stores its identity and the name to show: the username, or "Guest".

**Limits on attempts:** Better Auth limits requests per address and path, and counts all of them. The
spec asks for something different: 5 *failed* attempts on one account, and 3 reset requests for one
address. So the plan adds a small limiter of our own, keyed this way:
- Failed sign-ins are counted against the account's id if the identifier matches one, and against
  the identifier text if it does not. Unknown and known accounts therefore lock out the same way, so
  the lock does not reveal which exist (spec 14). Counting by account id also stops someone using the
  email and the username in turn to double their tries.
- Reset requests count every request, by lowercased email, so the answer never depends on whether an
  account exists.
- The rule is pure (`attempts.ts`: the failures inside a window, and when the lock ends) and takes a
  clock, so it is tested without waiting. Failures are stored in an `attempt` table.
- Better Auth's own per-address limit stays on in production as a second layer. Behind a proxy it
  reads the address from `X-Forwarded-For`, so `advanced.ipAddress.trustedProxies` must be set once
  hosting is known, or the address can be forged.
- A lock lets anyone lock someone else out of their account for 15 minutes by guessing wrongly. The
  spec accepts this.

**Signing in with either:** the plugin has separate endpoints for email and for username. The web
module sends the identifier to the email endpoint if it contains `@` and to the username endpoint if
not. A username cannot contain `@`, so the two never clash.

**Time in tests:** Better Auth checks token and session expiry against the real clock, which our test
clock cannot move. So the test entry's `/__test/advance` also moves the stored expiry times of
confirmation and reset links and of sessions back by the same amount. Expiry then behaves as if that
time had passed. Our own limiter uses the injected clock and needs nothing. This lives only in
`apps/server/e2e/server.ts`.

## Better Auth configuration
Set explicitly, because the docs do not give a default or because the spec differs:

| Setting | Value | Why |
|---|---|---|
| `emailAndPassword.requireEmailVerification` | true | spec 3; also makes sign-up on an existing address answer as success, which is spec 6 and 14 |
| password length | 8 to 128 | spec 5 (the docs say these are the defaults; **verify** the option names) |
| confirmation link lifetime | 24 hours | spec 2 (option name and default not in the docs: **verify**) |
| reset link lifetime | 1 hour | spec 12 (same: **verify**) |
| `emailAndPassword.revokeSessionsOnPasswordReset` | true | spec 12: off by default |
| `session.expiresIn`, `updateAge` | 30 days, 1 day | spec 10 and assumption 7: 30 days since last use |
| `session.cookieCache` | off | accounts ADR 3: revoking must take effect at once |
| `trustedOrigins` | `config.origins` | the web app is a different origin from the API; the default trusts only the API's own address |
| username | 3 to 20 characters of letters, digits and underscores; reserved names refused | spec 4; the plugin's own default allows dots and 30 characters |
| `displayUsername` | on | the username is lowercased for uniqueness; the typed capitalization is kept for display (spec 4) |
| cookies | defaults: `HttpOnly`, `SameSite=Lax`, host-only, `Secure` over HTTPS | accounts ADR 4; set `useSecureCookies` from `NODE_ENV` as for the guest cookie |
| `onExistingUserSignUp` | sends "you already have an account" | spec 14, so the person who forgot is not left waiting |

Our `requireOrigin` check stays in front of the auth handler. Better Auth lets a request with no
`Origin` through, and the guest play ADR (rule 9) does not.

## Data model
```typescript
// protocol
type GameView = { ...existing, players: { black: string | null; white: string | null } }

// server
type Viewer = { user: { id: string; username: string } | null; guestToken: string | null }
type Holder = { identity: string; name: string }      // identity: 'user:<id>' or 'guest:<token>'
type Who = { identities: string[]; as: Holder }       // what a viewer can prove; who they would sit as

Room.seats: { black: Holder; white: Holder | null }
seatFor(room, identities): Color | null
join(room, who, now), act(room, who, action, now)    // `token` becomes `who`

interface Mailer { send(message: { to: string; subject: string; text: string }): Promise<void> }
lockedUntil(failures: number[], now: number, rule: { max: number; windowMs: number }): number | null
viewerOf(headers): Promise<Viewer>                     // the cookie, and Better Auth's session
```
Better Auth's own endpoints (sign-up, sign-in, reset and the rest) are the library's contract and are
not copied into `protocol`. The architecture spec says protocol is the source for REST payloads, so
that spec gets a one-line exception when this is built.

## Steps
Each step: failing test, then code, then the next. Commit at every green step.
1. **Scaffold.** Add `better-auth`, `drizzle-orm`, `better-sqlite3`, and `drizzle-kit` for generating
   migrations. Open the database, apply migrations, add `data/` to `.gitignore`. Generate Better Auth's
   Drizzle schema once with its CLI (run with `npx`, not installed), commit it with the first
   migration. Confirm CI installs `better-sqlite3`.
2. **Mailer.** The interface, the console and memory mailers.
3. **Seats by identity** (Vitest, no I/O). Change `room.ts` first: a user seat, a guest seat, a viewer
   with both, names in the view, and every existing room test still passing with `Who` in place of
   `token`. Add `players` to `GameView`.
4. **Limiter rule.** `attempts.ts` with a fake clock: 5 in 15 minutes locks for 15, the 6th is
   refused, 16 minutes later it is open; 3 resets in an hour.
5. **Auth module** (Vitest, a real server on port 0, an in-memory database, the memory mailer).
   Sign-up and the email, confirming, signing in with either identifier, unconfirmed, wrong details,
   usernames and passwords, an address that exists, reset (unknown address too), sessions revoked on
   reset, expiry by shifting stored times, a wrong `Origin`. **Verify** here: option names, the
   response to a reset for an unknown address, case handling of emails, and whether Better Auth tells
   an expired link from a used one (spec 2 and 12 want different words).
6. **Limiter wiring.** Count failures and reset requests through Better Auth's hooks and refuse when
   locked. If a hook cannot refuse cleanly, put the check in Express in front of the handler.
7. **Viewers in the game routes and sockets.** `viewerOf` reads the guest cookie and Better Auth's
   session for the REST calls and for the socket handshake (**verify** that the handshake headers
   work as the session source). Signing out or revoking a session disconnects the sockets that
   belonged to it (accounts ADR 9). Tests: a seat held as an account from two browsers, a guest seat
   kept after signing in, a signed-out browser unable to act, `players` in the view.
8. **Test entry and Playwright.** The memory mailer, `GET /__test/emails?to=`, the time shift, and
   reset also emptying the database.
9. **Web, in slices, e2e first.**
   1. Create an account, confirm by the link, the confirmation scenarios, usernames and passwords.
   2. Sign in with either, wrong details, unconfirmed, stay signed in, sign out.
   3. Forgot and reset, every browser signed out, links that work once or expire.
   4. Limits on attempts, nothing given away, an action from another site.
   5. Seats and names: playing as an account, returning from another browser, signing out gives up
      the seat, a guest game stays a guest game.
10. **Close out.** `lint`, `check`, `test`, `build`, `e2e`. Update the guest play runbook or add an
    accounts one. Architecture spec: the driver, and the protocol exception. Outcome notes below.

## Interface
- A header on the start screen: "Sign in" and "Create account" for a guest, or the username and "Sign
  out" when signed in.
- Screens at `#/sign-in`, `#/create-account`, `#/forgot-password`, `#/reset-password`. The emailed
  links go through the API and come back to the web app, which shows the result.
- Every message is the spec's wording, exactly. A reset or sign-up always shows the same notice,
  whatever the server answered.
- The reset link returns with a token that may arrive in the page's query or inside the `#` part,
  depending on how the library builds the address. **Verify**; `route.ts` reads both.
- The server needs `BETTER_AUTH_SECRET` and `BETTER_AUTH_URL`. In production it refuses to start
  without them. Development has fixed non-secret values in the `dev` script.
- The web module that calls Better Auth uses its client package (`better-auth/client`), so the
  endpoint names are not repeated by hand. This is the web's one module for sign-in, sign-out and
  "who am I".

## Testing
- **Vitest** for seats by identity, the limiter rule, the mailer, and the server through real HTTP and
  sockets with an in-memory database.
- **Playwright**, one test per spec scenario with the spec's name, in `apps/web/e2e/accounts.e2e.ts`.
  Like guest play they share the test server, which is emptied before each test, so every account
  scenario stays in that one file. The guest play, Primitive and POC tests must still pass.
- Emails are read from the memory mailer through the test entry. The browser opens the link it finds.

## Dependencies
Added on approval, each for one job:
- `better-auth`: the accounts. The web uses its client from the same package.
- `drizzle-orm`: queries and migrations in code.
- `better-sqlite3`: the SQLite driver. `@types/better-sqlite3` for its types.
- `drizzle-kit` (dev): generates the migration SQL.

Not added: a Better Auth CLI install (one-off `npx`), an email library, a rate limit library, a
dependency for Postgres.

## Risks and open implementation questions
- **Native install in CI.** `better-sqlite3` downloads a prebuilt binary or compiles. The runner has
  a compiler, but a Node 24 binary may not exist. npm also asks that install scripts be approved.
  Checked in step 1, on CI, before anything is built on it.
- **The expired and the used link.** Better Auth's docs show only an invalid token. If it cannot tell
  the two apart, spec scenarios 3 and 4 need either our own check or one wording for both, which is a
  spec revision.
- **Option names and defaults.** The compiler and the tests settle them in step 5. A wrong name for
  a lifetime would silently leave a default, so each lifetime has a test.
- **The `#` in links.** The reset and confirmation links return to a hash-routed app. See Interface.
- **Better Auth's security record.** The library has had many advisories in 2026 (accounts ADR). It is kept up to date, and only one module touches it.
- **One server process.** Failures are in the database, so they survive a restart, but the games do
  not. Guest play already says so.
- **A signed-in player who is also a guest in the same game** is allowed, and can hold both seats in
  one game from two identities. It is the same person playing themselves.
- **Not in this plan:** a per-person limit on creating games, a Postgres schema, a real email
  provider, account deletion, saved games.

## Outcome notes
_Filled in as it is built._

Found while building step 5, from the library's own code (better-auth 1.7.30):
- **Used and expired links.** A reset link is a stored random id, deleted when used, so a used link
  and an expired one both fail as "invalid token". A confirmation link is a signed token with no
  stored copy, so it cannot be marked used, and opening it again simply succeeds. The risk "the
  expired and the used link" came true. We chose to revise the spec (accounts v0.2) over writing our
  own checks: one message for a reset link, and "already confirmed" for a confirmation link opened
  again.
- **Link lifetimes.** `emailVerification.expiresIn` defaults to 1 hour, so it is set to 24 hours.
  `emailAndPassword.resetPasswordTokenExpiresIn` is already 1 hour and is set anyway.
  `emailAndPassword.minPasswordLength` and `maxPasswordLength` are the password options.
- **Time in tests.** The plan said to move stored expiry times. That cannot work for the confirmation
  link, which carries its expiry inside the signed token and is checked against the real clock. The
  test server instead shifts the clock itself (the global `Date`), which moves every expiry at once.
  Vitest tests in the same process use fake timers.
- **Origin checks are off under `NODE_ENV=test`.** Better Auth skips its own origin checks in test
  mode unless `advanced.disableOriginCheck` is set. With it unset, a sign-up with a foreign
  `callbackURL` was accepted, and the confirmation link redirected to that site. Production would have
  been safe, but the tests could not see it. The option is now set to `false` outright, and tests cover
  a foreign callback address at sign-up, on a confirmation link, on a reset link and on a reset request.
  Setting it to `true` makes four of them fail.
- **The reset and confirmation links return `?token=` or `?error=` in the page's own query**, before
  the `#`, not inside it. `route.ts` reads `location.search` as well as the hash.
- **Unknown address on a reset request** gets the same answer as a known one, with equal work done.
  A second sign-up with an address in other capitals counts as the same address and emails the owner.
- **Better Auth does not wait for our mailer.** Emails are sent without waiting, so how long an answer
  takes does not show whether an account exists. Tests that read mail do so after the answer.
- **The tables came from `@better-auth/cli`** (run once with `npx`; the package is marked deprecated,
  but its output matched the installed library: the user, session, account and verification tables,
  with the username fields). The command is in `apps/server/auth.cli.ts`. Migration `0001_accounts`.
- **Mailer in production.** `main.ts` refuses to start in production until an email provider exists
  (HANDOFF question 1), so emails with links cannot reach a log by accident. It also requires
  `BETTER_AUTH_SECRET` (32 characters or more) and `BETTER_AUTH_URL`.
- **Limiter wiring (step 6).** Better Auth's `hooks.before` refuses a request by throwing an API
  error, and `hooks.after` sees the endpoint's error, so the limiter needed no Express workaround.
  Only a 401 from a sign-in counts as a failure; the right password to an unconfirmed account is a 403
  and is not counted. Failures are kept in the `attempt` table, so a lock survives a restart. A refused
  attempt, and a refused reset request, are never recorded, so they cannot extend a lock or a wait.
  Better Auth's own per-address limiter stays on in production as a second layer; it answers with its
  own 429, so the web treats any 429 as "Too many attempts, try again later".
- **Viewers (step 7).** `viewer.ts` reads the guest cookie and calls `auth.api.getSession` with the
  request's headers. It returns null when there is no session, and the socket handshake's headers work
  as the session source: the verify item is settled by tests. A browser with a session and no guest
  cookie is given no guest cookie (it is the account); a browser with neither becomes a new guest, as before.
- **Sockets look the session up with every message, not once.** A connection records which account it
  connected as. Every `subscribe` and `action` looks the session up again; if the account is no longer
  signed in, the message is refused and the socket is disconnected. That covers every way a session can
  end, including expiry. The ADR's "signing out disconnects its sockets" is also done at once: after a
  sign-out, a revoked session or a password reset, a hook checks every connected socket and
  disconnects those whose account is no longer signed in. That is one lookup per signed-in socket, which
  is fine at this size; it would need a map from session to sockets if there were thousands.
- **A connection keeps the identity it connected with.** The handshake's headers do not change, so a
  browser that signs in or out must open a new socket for the change to count. The web does this in
  step 9 (it reconnects when "who am I" changes).
- **The game logic reads state only after the lookup.** Each handler awaits the viewer and then
  reads and writes the room with no further waiting, so two moves cannot interleave.
- **The test server (step 8).** `apps/server/e2e/server.ts` keeps the emails in the memory mailer
  (`GET /__test/emails?to=`), empties the accounts, sessions, links and attempts on `/__test/reset`, and
  moves the clock by replacing the global `Date` with a shifted one (a `Proxy`), so a confirmation
  link's own expiry, sessions, reset links, the limits and the games all move together. Three tests in
  `apps/web/e2e/test-server.e2e.ts` check it, and breaking either the shift or the reset fails them.
- **One Playwright worker.** Every file that uses the test server empties it first, so `playwright.config.ts`
  now runs one file at a time (`workers: 1`). The suite takes about 20 seconds.
- **Browser cookies do not move with the server clock.** The browser expires cookies by its own clock, so
  an end-to-end test cannot show a 30-day session lapsing. That is covered by the server-level tests.
- **Step 9, slice 1 (create and confirm).** `apps/web/src/account/client.ts` is the web's one module for
  accounts (Better Auth's client; failures come back as values). `messages.ts` holds the spec's wording
  and maps the server's codes to it (unit tested). Two things the server's codes do not say, which the
  web works out: a reserved name arrives as `INVALID_USERNAME`, the same as a name with bad characters,
  so the web says "not available" when the name is made only of allowed characters; and a reopened
  confirmation link looks like any success, so the web says "already confirmed" when the link worked
  and nobody is signed in. The expired page cannot know the address, so it asks for it. The forms use
  `novalidate`, so the server's rules decide and every refusal is worded the same way. Signing out
  returns to the start screen, so a page about being signed in does not stay up. Installing
  `better-auth` in the web package moved the family from 1.7.30 to 1.7.31 (patch, in range).
- **Step 9, slice 2 (sign in and out).** `#/sign-in` takes one field for an email address or a username:
  an `@` means email, because a username cannot contain one. Wrong details come back under two codes
  (`INVALID_EMAIL_OR_PASSWORD`, `INVALID_USERNAME_OR_PASSWORD`) and the web gives both the one message.
  An unconfirmed account gets "Confirm your email address first" and the same form as an expired link
  (`ResendConfirmation`), with the address filled in when that is what was typed and asked for when it
  was a username. "Staying signed in" and "Signing out" passed as soon as the tests were written,
  because slice 1 already built them; the sign-out test fails if the server is not told.
- **Step 9, slice 3 (forgot and reset).** The reset link comes back to `#/reset-password` with `?token=`
  or `?error=INVALID_TOKEN` in the page query, before the `#`. It is not inside the `#`, so `route.ts` reads
  only the query. A request for a reset shows the same notice whatever the server answered (only a
  refusal for too many requests shows a different message). A link that is used, expired, missing its
  token or carrying an error shows one message and the form for a new reset email. The "signs out every
  browser" test fails if the server stops revoking sessions on a reset.
- **Step 9, slice 4 (limits, nothing given away, other sites).** No new web code: the earlier slices already
  show the server's "too many attempts" answer, and the forgot form already says the same thing whatever
  the server answered. The tests were checked by breaking things: the limiter off, the web's wording, and
  another site's origin allowed. The first attempt at the other-site test used a fake page in the browser,
  and it passed even with the other site allowed, because Chromium blocks a page that is not local from
  calling `localhost` whatever our server says. So that test sends the request with the other site's
  `Origin` header and checks that the server answers 403 and sets no cookie.
- **Step 9, slice 5 (seats and names), and the end of step 9.** The only web change is two lines on the game
  screen, "Black: Ana_9" and "White: Guest" (nothing after the colour for an empty seat). The other three
  scenarios passed as soon as they were written, because the server already holds seats by identity and
  the web already leaves the game screen on a sign-in or sign-out, which closes the old connection and
  opens a new one when a game is opened again. They were checked by breaking things: the account
  forgetting its guest cookie (fails "A guest game stays a guest game"), sessions ignored (fails all four),
  and a sign-out that does not tell the server (fails "Signing out gives up the seat"). All 25 scenarios
  now have a Playwright test with the spec's name, in `apps/web/e2e/accounts.e2e.ts`.
