# Handoff notes (assembled 2026-12-09)

## Where we stopped
_Last refreshed: 2026-12-15, after accounts step 6._

- **Built and pushed:** guest play (spec v0.2, 21 scenarios), star points on the board, the CI check that
  the spec index is current. Accounts, step 1 of 10: the database layer (`openDatabase`, the `attempt`
  table and its migration), commit `3298e0e`.
- **CI:** green for `3298e0e` (run 49477009042), the last code change. `better-sqlite3` installs and runs on
  the Linux runner, so the risk the plan listed for it is settled. Commits after it are documents only
  (this handoff, `CLAUDE.md`); glance at the latest run on GitHub Actions to confirm it is green too.
- **Accounts step 2 done:** `apps/server/src/mail.ts` (the `Mailer` type, `consoleMailer`, `memoryMailer`),
  with tests.
- **Accounts step 3 done:** seats record who holds them (`who.ts`: `guest(token)` and `account(id, username,
  guestToken?)`), `room.ts` takes a `Who`, and `GameView` has `players` (the name per seat, null while
  free). The server routes still pass guests only; real viewers come in step 7. All 41 e2e tests pass.
  Commits `c5cc45b` and the step 3 commit may not be pushed; check `git status`.
- **Accounts step 4 done:** `apps/server/src/auth/attempts.ts`, the pure limiter rule: `lockedUntil` (5
  failures in 15 minutes lock for 15 minutes from the 5th; attempts while locked are ignored; a finished
  lock starts the count again) and `isLimited` (3 reset requests an hour), with the spec's numbers as
  `SIGN_IN_FAILURES` and `RESET_REQUESTS`. For step 6: record a failure only when the attempt was
  actually made; do not record attempts the lock refused, and do not record refused reset requests.
- **Spec revised to v0.2 (2026-12-17):** the library cannot tell a used reset link from an expired one,
  and a confirmation link opened again looks like success. A reset link has one message for both; a
  confirmation link opened again says the address is already confirmed. Decided with the owner.
- **Accounts step 5 done:** `apps/server/src/auth/` (`createAuth` is the only file importing Better
  Auth; `username.ts`, `emails.ts`), the four auth tables (`db/auth-schema.ts`, migration `0001`), and
  the handler mounted in `createApp` at `/api/auth/*splat` behind our Origin check. 29 server-level tests
  in `auth/auth.test.ts` cover the spec's account scenarios except the limits. `main.ts` now opens the
  database and takes `BETTER_AUTH_SECRET` and `BETTER_AUTH_URL`. Found and fixed an open redirect in
  tests (see the plan's outcome notes).
- **Accounts step 6 done:** `auth/limits.ts` stores failed sign-ins and reset requests in the `attempt`
  table and `createAuth` refuses through Better Auth hooks (429, "Too many attempts, try again later").
  12 more server-level tests; a mutation check proved each claim is tested (unconfirmed sign-ins are
  not counted, refused requests are not recorded, email and username share one count).
- **Not started:** accounts steps 7 to 10 in `docs/plans/20261214__plan__accounts.md`.
- **Waiting on the owner:** whether to shorten game ids from 22 to 14 characters (80 bits). Asked, not
  yet answered. Nothing depends on it.

## What's next
In order. The plan has the detail for the first group.
1. Accounts steps 7 and 8: viewers in the routes and sockets, the test entry
   (it must now move the global `Date`, not stored expiry times; see the plan's outcome notes). Then step 9, the web in five slices, and step 10, closing out.
   Still to verify in step 7: that the socket handshake's headers work as the session source.

Later, not yet planned:
- The email provider, before deployment (open question 1).
- Saved games and a history of them: the next spec after accounts.
- Soft deletion of accounts. A lobby for finding a game. A limit on starting games per person.
- Hosting, and the production database. The schema is SQLite now and would need writing again.
- Small visual polish, as it comes up.

## Provenance
- taxonomy.spec.md: the March original from git (commit 8037922), with the year in its date corrected.
- architecture.spec.md: v0.3 rebuilt from that chat's draft and edits, then updated to v0.4 with the
  December 2026 change set and later decisions.
- ADR: December 2026 draft, renamed to the taxonomy pattern and corrected (see its note).
- poc.spec.md: v0.1 updated to remove React assumptions.
- scripts/index-specs.js: the March original from git (commit 8037922), renamed from .mjs.
- The other documents were rebuilt from chat history. The original v0.3 architecture spec is in git at
  commit 8037922.

## Open questions
1. Email service for account verification and password reset. Leaning towards Resend (simplest to set
   up; check its current free tier and pricing first). Postmark and Amazon SES are the alternatives.
   Needs a domain you own to send from (SPF, DKIM and DMARC records), so it cannot be finished without
   one. Switching later costs one file: the `Mailer` interface in `apps/server/src/mail.ts`. The server
   refuses to start in production until a provider exists.
2. Foldkit / Effect UI as a frontend experiment.
3. BDD tooling: @vitest/bdd or Cucumber.js (decide at POC test setup).
4. Hosting and production database. The code is SQLite-only today (`better-sqlite3`). Moving to
   PostgreSQL means writing the 5 tables again with Drizzle's Postgres definitions, swapping the
   driver and regenerating the migrations. A host with a persistent disk may keep SQLite sufficient for
   a long time; serverless hosting or a managed database means PostgreSQL. Decide with hosting.

## Proposed by Claude, not approved
- Domain errors returned by the engine as values, not thrown.
- Contract tests for the protocol package.
- shadcn-svelte (on Bits UI) with CSS-variable design tokens in a shared package.
- Order of UI work: UI spec, mockups, theme, components, a /dev/components gallery.

## Decided 2026-12-09
- ADR on the frontend and backend split: accepted.
- Taxonomy: exception for the root architecture spec.
- MVP games end by resignation, or by two passes with the players agreeing the result.
- Scoring and reference ruleset: Japanese.
- Locked: POC spec, Primitive spec, architecture spec, Go domain doc.
- Frontend: plain Svelte with Vite, not SvelteKit.
- Imports use `.ts` extensions (ESM ADR, accepted).
- Tools: npm workspaces (replacing pnpm), Tailwind CSS, Vitest, ESLint, Prettier, GitHub Actions. Turbo, Husky,
  lint-staged and Supertest are added when needed. Playwright was added at the Primitive phase.

## Decided 2026-12-10
- ADR on guest play without accounts: accepted.
- ADR on accounts with Better Auth: accepted.

## Decided 2026-12-14
- Guest play spec: locked (v0.1). Its assumptions hold for this stage only; a lobby is expected later.
- Schema library for packages/protocol: Zod. Effect Schema was the alternative.
- Guest play plan: locked. The local game stays at `/`; online games are at `#/game/<id>`; the guest cookie
  lasts 7 days; a test-only server entry (`apps/server/e2e/server.ts`) gives e2e a clock and a reset.
- First runbook: docs/runbooks/debug-guest-play.runbook.md. The taxonomy reserved runbooks for after the
  MVP; written early because the owner relies on plain-English docs to debug and maintain the project.
- Dependencies approved for guest play: zod, express, cors, socket.io, socket.io-client, @types/express,
  @types/cors.

## Decided 2026-12-14 (accounts)
- Accounts spec: locked (v0.1), with its assumptions as drafted: sign in with email or username; seats
  belong to the account; a guest game stays a guest game when you sign in; no account existence is ever
  revealed; the numbers for usernames, passwords, link lifetimes, attempt limits and 30 days signed in.
- Account deletion is deferred, and will be a soft delete.
- Accounts plan: locked. SQLite through better-sqlite3 (Drizzle 0.45 has no node:sqlite driver); a
  limiter of our own for the spec's per-account rule; the email provider stays undecided behind a
  Mailer interface (question 1 stays open, needed before deployment); Better Auth's own
  endpoints are not copied into packages/protocol; test-only time shifting in the test entry.
- Dependencies approved for accounts: better-auth, drizzle-orm, better-sqlite3, @types/better-sqlite3,
  drizzle-kit (dev).

## Not written yet
Other domain docs, any feature spec.
