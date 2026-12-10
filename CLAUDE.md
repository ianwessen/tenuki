# Tenuki

A TypeScript app for learning and playing the board game Go.
The POC is built: `apps/web` and `packages/engine`.

## Read in this order
1. `docs/specs/taxonomy.spec.md` (v1.2, Locked): document types, naming, rules
2. `docs/adr/20261207__adr__split-frontend-backend-svelte.md` (Accepted)
   and `docs/adr/20261209__adr__esm-with-ts-import-extensions.md` (Accepted)
3. `docs/specs/architecture.spec.md` (v0.8, Locked)
4. `apps/web/src/board/poc.spec.md` (v0.5, Locked)
5. `apps/web/src/primitive.spec.md` (v0.1, Locked)
6. `docs/HANDOFF.md`: how these files were assembled, open questions, unapproved proposals

If documents disagree: an Accepted ADR beats the architecture spec, which beats older chat-era wording.
Raise the conflict instead of picking silently.

## How to work with me
- Validate decisions with me before writing code.
- State assumptions explicitly. Do not bury them in artifacts.
- Items listed as open or proposed in HANDOFF.md are not decided. Ask.
- Keep it simple. Prefer fewer tools, and add one only when it is needed.
- Prefer proven, generic technology over framework-specific features.

## Development patterns

### Spec-driven (SDD)
- No code ahead of its spec.
- Spec just in time: only what the current phase needs.
- Specs are living. When behavior changes: spec first, then tests, then code.

### Behavior-driven (BDD)
- Each acceptance criterion in a spec is covered by a Gherkin scenario.

### Test-driven (TDD)
- Write the test, see it fail, then write the code that makes it pass.

### Done means
- Spec reviewed, and scenarios cover every acceptance criterion.
- `npm run lint`, `npm run check`, `npm test` and `npm run build` pass.
- Spec updated if building revealed something new.
- Spec index regenerated.

## Code
- TypeScript, ES modules. Relative imports name the `.ts` file. Only erasable syntax (see the ESM ADR).
- Game rules are pure code in `packages/engine`, with no I/O or framework dependencies.
- The web app and the server never import from each other.

## Documents
- Specs sit next to the components they describe.
- ADRs, decisions and every other document go in `docs/`.
- ADRs are append-only once Accepted.
- `docs/INDEX.md` is generated. Never edit it by hand.

## Git
- One branch: `main`.
- Commit and push only when I ask.
- Use [Conventional Commits](https://www.conventionalcommits.org/): `type(scope): summary`.
  - Types: `feat`, `fix`, `docs`, `test`, `refactor`, `build`, `ci`, `chore`.
  - Scope is optional, for example `web` or `engine`.
  - Summary in the imperative, lower case, no final period.
  - A breaking change takes `!` after the type or scope.

## Commands
`npm run dev`, `npm test`, `npm run check`, `npm run lint`, `npm run build`, `npm run specs:index`.

## Phases
POC -> Primitive -> MVP -> Feature Sets. Current: POC built.

## Next steps, in order
1. Review `docs/plans/20261209__plan__primitive.md`. No code until it is approved.
2. Build the Primitive phase.
