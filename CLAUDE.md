# Tenuki

A TypeScript app for learning and playing the board game Go. Spec-first (SDD, then BDD, then TDD).
The POC is built: `apps/web` and `packages/engine`.

## Read in this order
1. `docs/specs/taxonomy.spec.md` (v1.2, Locked): document types, naming, rules
2. `docs/adr/20261207__adr__split-frontend-backend-svelte.md` (Accepted)
   and `docs/adr/20261209__adr__esm-with-ts-import-extensions.md` (Accepted)
3. `docs/specs/architecture.spec.md` (v0.8, Locked)
4. `apps/web/src/board/poc.spec.md` (v0.3, Locked)
5. `docs/HANDOFF.md`: how these files were assembled, open questions, unapproved proposals

If documents disagree: an Accepted ADR beats the architecture spec, which beats older chat-era wording.
Raise the conflict instead of picking silently.

## Where documents live
Specs sit next to the components they describe. ADRs, decisions and every other document go in `docs/`.

## Commands
`npm run dev`, `npm test`, `npm run check`, `npm run lint`, `npm run build`, `npm run specs:index`.

## How to work with me
- Validate decisions with me before writing code. No code ahead of its spec.
- State assumptions explicitly. Do not bury them in artifacts.
- Spec just in time: only what the current phase needs.
- When behavior changes: spec first, then tests, then code.
- ADRs are append-only once Accepted.
- Items listed as open or proposed in HANDOFF.md are not decided. Ask.

## Phases
POC -> Primitive -> MVP -> Feature Sets. Current: POC built, not yet reviewed.

## Next steps, in order
1. Review the POC.
2. Spec the Primitive phase.
