# Architecture Spec — Tenuki

_Version: 0.11 | Status: Locked | Last updated: 2026-12-14_

## 1. Purpose
High-level architecture, repository structure, toolchain and development philosophy for an app to
learn and play Go. Root document of the spec system.

## 2. Scope
In: package boundaries, framework choices, persistence, testing, spec organization, CI conventions.
Out: feature behavior (feature specs), game rules (domain and rules docs), deployment (post-MVP).

## 3. Development philosophy
1. Spec before code.
2. BDD bridges spec and tests: acceptance criteria become Gherkin scenarios.
3. TDD governs implementation, against locked specs.
4. Progressive elaboration: specs written just in time per phase.
5. Specs are living: spec, then tests, then code.

### Definition of done
- [ ] Spec written and reviewed
- [ ] BDD scenarios cover all acceptance criteria
- [ ] Tests written and failing before implementation
- [ ] Implementation passes
- [ ] Spec updated if implementation revealed new understanding
- [ ] Spec index regenerated

## 4. Phased delivery
| Phase | Goal | Spec location |
|---|---|---|
| POC | Render board, place stones | apps/web/src/board/poc.spec.md |
| Primitive | End-to-end game loop, barely usable | Next to the components it covers |
| MVP | Complete game for two players over the network, first as guests by invite link, then with accounts; ends by resignation, or by two passes with the players agreeing the result; Japanese (territory) scoring | Co-located feature specs |
| Feature Sets | Automated scoring, AI, history, chat and so on | Co-located feature specs |

## 5. Topology
```
apps/web (Svelte 5, static)  -- REST + Socket.io -->  apps/server (Express)
        \                                                  |  \
         +--> packages/engine, packages/protocol <---------+   Drizzle -> SQLite / PostgreSQL
```

## 6. Repository layout
```
docs/
  INDEX.md             generated, never edit
  specs/               system-wide specs: architecture, taxonomy
  adr/  domain/  plans/  research/  runbooks/
apps/
  web/                 lobby, games, chat (Svelte)
  server/              Express + Socket.io
  admin/               post-MVP, framework may differ
packages/
  engine/              pure Go rules: board, captures, ko, scoring
  protocol/            message schemas and inferred types
scripts/index-specs.js
```
Feature specs sit next to the components they describe. All other documents are in docs/.

## 7. Boundaries
1. packages/engine has no I/O and no UI or server framework dependencies.
2. packages/protocol is the single source of truth for REST payloads and socket events.
   The server validates inbound data against it.
3. apps/web and apps/server do not import from each other.
4. The server depends on no frontend framework.

## 8. Toolchain
| Concern | Choice | Notes |
|---|---|---|
| Language | TypeScript | All packages |
| Modules | ESM throughout | "type": "module"; relative imports use .ts extensions (see ADR) |
| Workspaces | npm workspaces | Turbo added when needed |
| Frontend | Svelte 5, static | Built with plain Vite, no SvelteKit |
| Styling | Tailwind CSS | |
| Board | SVG | |
| Backend | Node 24.12 or later, Express | Runs TypeScript source directly |
| API | REST | tRPC deferred |
| Real-time | Socket.io | Game play first; chat later |
| Session layer | Effect, as needed | Revisit at Primitive |
| Auth | Better Auth for accounts; cookie token for guests | See the accounts and guest play ADRs; Socket.io connections check Origin and identity |
| Validation | Zod | Schemas for packages/protocol; migrate if Effect is adopted more broadly |
| Database | SQLite local, PostgreSQL assumed for production | |
| ORM | Drizzle | |
| Tests | Vitest, Playwright | Supertest added when needed; BDD tool open |
| CI | ESLint, Prettier, GitHub Actions | Husky and lint-staged added when needed |

## 9. Spec system
Six document types, defined in [taxonomy.spec.md](./taxonomy.spec.md).
scripts/index-specs.js generates docs/INDEX.md (run by hand until CI exists; a pre-commit hook if Husky is added).
Status values: Draft, Review, Locked (implementation may begin), Superseded.

## 10. Frontend experiments
Other frameworks (Elm, React, Solid, Mithril, Foldkit) are tried behind a Web Components boundary,
first with the board as `<go-board>`: state in, events out. Deferred.

## 11. Open questions
- ? Email service for account verification and password reset
- ? BDD tooling
- ? Hosting and production database

## Changelog
- 0.11: Zod chosen for validation in packages/protocol.
- 0.10: guest play and accounts settled by ADR; MVP no longer requires accounts to play.
- 0.9: Playwright added at the Primitive phase.
- 0.8: documents moved to docs/, except specs that sit next to their components.
- 0.7: plain Vite chosen over SvelteKit.
- 0.6: import convention settled by ADR; minimum Node version set.
- 0.5: MVP game end defined; Japanese scoring chosen; npm replaces pnpm; toolchain confirmed, with some tools deferred until needed.
- 0.4: React replaced by Svelte 5; independent frontend and backend; engine and protocol replace the
  single shared package; auth and validation reopened; Effect added for the session layer.
