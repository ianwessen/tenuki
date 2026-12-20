# Tenuki

A TypeScript app for learning and playing the board game Go.
The POC is built: `apps/web` and `packages/engine`.

## Read in this order
1. `docs/specs/taxonomy.spec.md` (v1.2, Locked): document types, naming, rules
2. `docs/adr/20261207__adr__split-frontend-backend-svelte.md` (Accepted)
   and `docs/adr/20261209__adr__esm-with-ts-import-extensions.md` (Accepted),
   `docs/adr/20261210__adr__guest-play.md` (Accepted)
   and `docs/adr/20261210__adr__accounts-with-better-auth.md` (Accepted)
3. `docs/specs/architecture.spec.md` (v0.11, Locked)
4. `apps/web/src/board/poc.spec.md` (v0.6, Locked)
5. `apps/web/src/primitive.spec.md` (v0.1, Locked)
6. `docs/specs/guest-play.spec.md` (v0.2, Locked)
   and `docs/specs/accounts.spec.md` (v0.2, Locked)
7. `docs/HANDOFF.md`: where we stopped, what's next, open questions, unapproved proposals, and how these files were assembled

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
- Engine rules are tested with Vitest (`*.test.ts`), spec scenarios with Playwright
  (`apps/web/e2e/*.e2e.ts`, one test per scenario, same name).

### Done means
- Spec reviewed, and scenarios cover every acceptance criterion.
- `npm run lint`, `npm run check`, `npm test`, `npm run build` and `npm run e2e` pass.
- Spec updated if building revealed something new.
- Spec index regenerated.

## Code
- TypeScript, ES modules. Relative imports name the `.ts` file. Only erasable syntax (see the ESM ADR).
- Game rules are pure code in `packages/engine`, with no I/O or framework dependencies.
- The web app and the server never import from each other.

## Style: functional and declarative
For all JavaScript and TypeScript.
- Prefer pure functions. Return new values; do not mutate arguments or shared data.
- Say what a value is, not how to build it up: `map`, `filter`, `flatMap`, `some`, `every`, `find`,
  `reduce` or recursion, not loops that fill accumulators.
- `const` by default.
- Keep side effects at the edges: components, I/O, scripts' entry points.
- Return expected failures as values, such as a refused move. Do not throw for them.
- Exceptions: reassigning Svelte `$state`, `for...of` when each `await` must follow the last, and
  cases where the declarative version is clearly harder to read.
- No functional utility library. Use native methods and small local helpers; ask before adding one.

## Documents
- Specs sit next to the components they describe.
- Link to a file in another folder from the repo root (`/docs/...`), not with `../`.
- ADRs, decisions and every other document go in `docs/`.
- ADRs are append-only once Accepted.
- `docs/INDEX.md` is generated. Never edit it by hand.
- Keep `docs/HANDOFF.md` current, so a returning session can pick up from it alone. Update "Where we
  stopped" and "What's next" when a plan step is finished, when a decision is made, after a push and its
  CI result, and always when I sign off. Set the "last refreshed" date each time. If it disagrees with
  `git log` or the code, fix it. A stale handoff is worse than none.

## Git
- One branch: `main`.
- Commit and push only when I ask.
- Every commit follows [Conventional Commits](https://www.conventionalcommits.org/): `type(scope): summary`.
  Check the subject against these rules before committing, every time, however small the commit.
  - **Types:**
    - `feat`: behavior a player or the API can see.
    - `fix`: a bug.
    - `refactor`: a change with no behavior change.
    - `test`: tests only.
    - `docs`: any document: specs, ADRs, plans, runbooks, `CLAUDE.md`, `HANDOFF.md`.
    - `build`: dependencies and workspaces.
    - `ci`: workflows.
    - `chore`: anything else.
  - **Scope** is optional. Use one of `web`, `server`, `engine`, `protocol`, `e2e` when the change is in
    that place. Leave it out when the change is across the repo or the type already says where
    (`docs`, `ci`, `build`).
  - **Summary:** imperative, lower case, no final period, 72 characters or fewer.
  - **Body** is optional. Leave a blank line, then say why, not what. The attribution line goes last.
  - A breaking change takes `!` after the type or scope.
  - **One logical change per commit.** If the subject needs "and" to describe two things, split it.
    A change and its tests go in the same commit.
  - Do not rewrite pushed history to fix an old message.

## Commands
`npm run dev`, `npm test`, `npm run check`, `npm run lint`, `npm run build`, `npm run e2e`, `npm run specs:index`,
`npm run db:studio` (browse the dev database; run the server once first so the file exists).
On a fresh clone, run `npx playwright install chromium` once.

## Phases
POC -> Primitive -> MVP -> Feature Sets. Current: Primitive reviewed. MVP: guest play built and reviewed;
accounts specified and planned, not built.

## Next steps, in order
1. Build accounts, test first, following `docs/plans/20261214__plan__accounts.md` (Locked).
2. Settle the email service (HANDOFF question 1) before deployment.
