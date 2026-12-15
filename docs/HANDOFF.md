# Handoff notes (assembled 2026-12-09)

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
1. Email service for account verification and password reset.
2. Foldkit / Effect UI as a frontend experiment.
3. BDD tooling: @vitest/bdd or Cucumber.js (decide at POC test setup).
4. Hosting and production database.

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
