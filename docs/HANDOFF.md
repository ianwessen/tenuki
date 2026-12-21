# Handoff notes (assembled 2026-12-09)

## Where we stopped
_Last refreshed: 2026-12-20, after accounts step 9 slice 1._

- **State:** pushed through `6e06266` (CI green). Two commits are local until the owner says to push:
  `better-auth` added to the web package (`c2e187e`) and step 9 slice 1 (`765655e`). Check `git status`.
- **Built:** guest play (spec v0.2, 21 scenarios), star points, the CI check that the spec index is
  current, game ids of 10 letters and digits (ADR 20261220), `npm run db:studio` to browse the dev
  database, and accounts steps 1 to 8 of 10 and step 9 slice 1 of 5 (create an account and confirm it: header,
  `#/create-account`, `#/confirmed`, sign-out) (`docs/plans/20261214__plan__accounts.md`, outcome notes at
  its end):
  1. Database layer: `openDatabase`, SQLite through `better-sqlite3` and Drizzle, migrations
     `0000_attempts` and `0001_accounts`.
  2. `Mailer` (`mail.ts`): a console mailer for development and a memory mailer for tests.
  3. Seats held by identity (`who.ts`, `room.ts`): `guest(token)` and `account(id, username,
     guestToken?)`; `GameView.players` names each seat. The server routes still treat everyone as a
     guest.
  4. The limiter rule (`auth/attempts.ts`), pure.
  5. Better Auth (`auth/index.ts` is the only file importing it), mounted in `createApp` at
     `/api/auth/*splat` behind our Origin check. 29 server-level tests.
  6. The limiter wired in (`auth/limits.ts`): 5 failed sign-ins lock an account for 15 minutes; 3
     reset requests an hour; kept in the database.
  7. Viewers (`viewer.ts`): `POST /games`, `POST /games/:id/join` and the sockets know who is asking,
     from the guest cookie and Better Auth's session. A seat is held by the account or the guest;
     a signed-in browser keeps its guest seat; each message re-checks the session; sign-out, revoked
     sessions and password resets disconnect the account's sockets.
  8. The test server (`apps/server/e2e/server.ts`): `GET /__test/emails?to=`, a reset that empties
     accounts, and a clock that moves the global `Date`. Tests in `apps/web/e2e/test-server.e2e.ts`;
     helpers `emailsTo` and `linkIn`. Playwright now runs with one worker.
- **Tests:** 226 Vitest and 52 Playwright, all passing (`apps/web/e2e/accounts.e2e.ts` has the first 8
  account scenarios).
- **Spec change this week:** accounts spec is v0.2 (2026-12-17). A reset link has one message for
  expired or used; a confirmation link opened again says the address is already confirmed. Decided with
  the owner, recorded in the spec changelog and the plan.
- **Not started:** accounts step 9 slices 2 to 5, and step 10. The header's "Sign in" link points at
  `#/sign-in`, which does not exist yet (slice 2).
- **Waiting on the owner:** nothing is blocking. The domain name is deferred (the owner is struggling to
  find one, 2026-12-20); it is needed only before deployment, for the email provider. Registrar notes:
  Cloudflare Registrar sells at cost (about $9 to $10 a year for `.com`) and needs Cloudflare's
  nameservers; Porkbun and Namecheap are close; prices change, so confirm at checkout. Also open for
  later: when to move to PostgreSQL (the owner is happy to wait until it makes sense).
- **Worth knowing:** the server refuses to start in production until an email provider exists
  (question 1); `npm run dev` works. Better Auth skips its origin checks under `NODE_ENV=test`, so
  `createAuth` sets `disableOriginCheck: false` outright (found as an open redirect; see the plan).

## What's next
In order. The plan has the detail.
1. **Step 9: the web, in five slices, e2e first.** Slice 1 (create and confirm) is done. Next: sign in
   and out (slice 2); forgot and reset; limits and other-site requests; seats and names. The web sends an identifier containing `@` to the
   email sign-in and any other to the username sign-in. After a sign-in or sign-out the web must open a
   new socket, because a connection keeps the identity it connected with. `route.ts` must read `?token=` and `?error=` from
   the page query as well as the hash. Any 429 shows "Too many attempts, try again later".
2. **Step 10: close out.** Full gate, a runbook for accounts (including: after upgrading better-auth,
   regenerate `src/db/auth-schema.ts` with `npx auth@latest generate`), architecture spec updates (the
   driver; protocol exception for Better Auth's endpoints), plan outcome notes.

Later, not yet planned:
- A URL shortener to make selected games extremely shareable, as a bookmark or "noteworthy games" feature
  alongside saved games (the owner's idea, 2026-12-20). Game ids are now 10 letters and digits (ADR
  20261220), which already keeps links short.
- The email provider and a domain to send from, before deployment (open question 1).
- Saved games and a history of them: the next spec after accounts.
- Soft deletion of accounts. A lobby for finding a game. A limit on starting games per person.
- Hosting and the production database (question 4). The schema is SQLite now.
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
   one; the domain is deferred until the owner picks a name. Switching later costs one file: the `Mailer` interface in `apps/server/src/mail.ts`. The server
   refuses to start in production until a provider exists.
2. Foldkit / Effect UI as a frontend experiment.
3. BDD tooling: @vitest/bdd or Cucumber.js (decide at POC test setup).
4. Hosting and production database. The owner has high conviction that PostgreSQL will be the
   production database (2026-12-20); not yet recorded as decided. The code is SQLite-only today (`better-sqlite3`). Moving to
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
