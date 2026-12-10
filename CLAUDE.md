# Tenuki

A TypeScript app for learning and playing the board game Go. Spec-first (SDD, then BDD, then TDD).
No application code exists yet.

## Read in this order
1. `specs/taxonomy.spec.md` (v1.1, Locked): document types, naming, rules
2. `specs/adr/20261207__adr__split-frontend-backend-svelte.md` (Accepted)
3. `specs/architecture.spec.md` (v0.5, Review)
4. `specs/poc.spec.md` (v0.2, Draft)
5. `specs/HANDOFF.md`: how these files were assembled, open questions, unapproved proposals

If documents disagree: an Accepted ADR beats the architecture spec, which beats older chat-era wording.
Raise the conflict instead of picking silently.

## How to work with me
- Validate decisions with me before writing code. No code ahead of its spec.
- State assumptions explicitly. Do not bury them in artifacts.
- Spec just in time: only what the current phase needs.
- When behavior changes: spec first, then tests, then code.
- ADRs are append-only once Accepted.
- Items listed as open or proposed in HANDOFF.md are not decided. Ask.

## Phases
POC -> Primitive -> MVP -> Feature Sets. Current: pre-POC.

## Next steps, in order
1. Review `specs/domain/go-game.domain.md` (Draft), and decide whether to lock the architecture spec.
2. Write the ESM-throughout ADR, covering import specifiers under TypeScript.
3. Review and lock `specs/poc.spec.md`.
4. Write a POC plan (`YYYYMMDD__plan__[subject].md`), then scaffold and build the POC.
