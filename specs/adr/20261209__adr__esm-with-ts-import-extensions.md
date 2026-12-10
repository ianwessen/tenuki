---
type: adr
title: ESM throughout, with .ts import extensions
status: accepted
date: 2026-12-09
accepted: 2026-12-09
deciders: Ian
amends: architecture.spec.md v0.5 (module specifier convention)
---

# ADR: ESM throughout, with .ts import extensions

## Context
All packages are TypeScript and use ES modules. ES modules in Node require a file extension on
relative imports. The architecture spec says ".js extensions" and also lists the convention as open.

Since Node 24.12, Node runs TypeScript files directly by removing the types ("type stripping"), as a
stable feature. It does not rewrite import paths, so an import must name the file that exists.

## Decision
1. Every package is an ES module.
2. Relative imports name the real source file, with its `.ts` extension.
3. Node runs the server and shared packages from TypeScript source, with no build step. The web app is
   still built, because browsers need it.
4. Workspace packages expose their TypeScript source and are imported by package name.
5. Only erasable TypeScript is used: no enums, runtime namespaces, parameter properties, import
   aliases or decorators. Type-only imports are marked with `type`.
6. Type checking is a separate step from running, and CI enforces it.
7. Node 24.12 is the minimum version.

## Alternatives considered
- `.js` extensions pointing at `.ts` files: the long-standing TypeScript convention, but Node cannot
  run the source this way, so it needs a compiler or loader.
- No extensions, resolved by a bundler: tidy to read, but the server would then need bundling.
- `.ts` extensions with a compile step that rewrites them to `.js`: works on older Node, but adds a
  build to maintain for no current benefit.
- A loader such as `tsx`: allows extensions to be left off with no build step, but adds a dependency
  that production would need.

## Rationale
The project favors simplicity. This removes the server's build tool and keeps one rule for imports:
write the name of the file you mean.

## Consequences
Positive: no server compile or watch tooling; stack traces and debugger lines match the source.

Negative: some TypeScript features are unavailable; Node does not check types, so errors surface only
if the check is run; `tsconfig` path aliases do not work.

Risks: Node refuses to strip types inside `node_modules`. Linked workspace packages work (tested on
Node 24.21.0), but these packages could not be published or installed as copies without adding a build.

## Not decided here
Svelte with Vite or SvelteKit static; BDD tooling; hosting.
