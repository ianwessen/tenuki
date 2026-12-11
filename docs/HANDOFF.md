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
2. Schema library for packages/protocol. v0.3 listed Zod; reopened in December (Effect Schema is a candidate).
3. Foldkit / Effect UI as a frontend experiment.
4. BDD tooling: @vitest/bdd or Cucumber.js (decide at POC test setup).
5. Hosting and production database.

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

## Not written yet
Other domain docs, any feature spec.
