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
1. Auth across frontend and API origins, and whether Auth.js stays. Leaning: cookie sessions, with
   frontends and API on subdomains of one domain.
2. Plain Svelte with Vite, or SvelteKit with the static adapter.
3. Schema library for packages/protocol. v0.3 listed Zod; reopened in December (Effect Schema is a candidate).
4. Import specifier convention under TypeScript and ESM.
5. Foldkit / Effect UI as a frontend experiment.
6. BDD tooling: @vitest/bdd or Cucumber.js (decide at POC test setup).
7. Hosting and production database.

## Proposed by Claude, not approved
- Domain errors returned by the engine as values, not thrown.
- Contract tests for the protocol package.
- shadcn-svelte (on Bits UI) with CSS-variable design tokens in a shared package.
- Order of UI work: UI spec, mockups, theme, components, a /dev/components gallery.

## Carried over from v0.3, worth a quick confirmation
pnpm workspaces, Turbo, Tailwind CSS, Vitest, Supertest, Playwright, ESLint, Prettier, Husky,
lint-staged, GitHub Actions. These came from Claude's first draft and were not discussed one by one.

## Not written yet
Domain docs, ESM ADR, auth ADR, any plan, any feature spec.
