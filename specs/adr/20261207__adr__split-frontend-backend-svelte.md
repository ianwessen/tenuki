---
type: adr
title: Split frontend and backend, with Svelte as the primary frontend
status: accepted
date: 2026-12-07
accepted: 2026-12-09
deciders: Ian
amends: architecture.spec.md v0.3 (frontend framework, repository layout, auth)
---

# ADR: Split frontend and backend, with Svelte as the primary frontend

> Note (2026-12-09): corrected while still Proposed. v0.3 already specified TypeScript in its toolchain,
> and later decisions on Effect, multiple apps and deferrals are included.

## Context
v0.3 specified: TypeScript, ESM throughout, React frontend, Express backend, Socket.io (chat deferred),
REST (tRPC deferred), Drizzle with SQLite locally and PostgreSQL assumed for production, Auth.js, SVG board.

Since then:
- The project is for learning. There is a wish to try Svelte, and later possibly Elm and others.
- Expected usage is under 100 users, so simplicity and low cost matter more than scale.
- Real-time play needs a long-running Node process with persistent connections.

Question: build the whole app on SvelteKit, or keep frontend and backend independent?

## Decision
1. TypeScript throughout, ESM as already decided.
2. Frontend and backend are independent deployables. Neither imports the other's application code.
3. Primary frontend: Svelte 5, static assets, no server-side rendering.
4. Backend: Express with Socket.io, REST, Drizzle. It is unopinionated and can serve several frontend apps.
5. Contract: REST (JSON) and Socket.io events, described by schemas in a shared protocol package.
6. Workspaces monorepo: packages/engine (pure Go rules), packages/protocol, apps/web, apps/server.
7. Apps split by function: lobby, games and chat together in apps/web; a later admin panel
   (apps/admin) may use a different framework.
8. Effect is used as needed in the server's session layer, without heavy reliance. The rules engine
   stays plain TypeScript. Revisit at the Primitive phase.
9. Other framework experiments use a Web Components boundary, starting with the board. Deferred.
10. Deferred: Alchemy (infrastructure as code) and module federation.

## Alternatives considered
- SvelteKit full-stack, one app: rejected. Its remote functions would couple the API to Svelte.
- SvelteKit's own WebSocket support: rejected in favor of Socket.io, which is more proven and not tied
  to a frontend framework. Checked 2026-12-09: no official release of native support was confirmed
  (https://github.com/sveltejs/kit/pull/12973 was still open).
- Keep React: viable. Svelte is a preference-driven choice, not a technical necessity.
- Svelte-specific WebSocket adapter: packages were 0.x with a single maintainer when checked.
- Fastify or Hono: Express retained; the plain HTTP and Socket.io contract keeps replacement cheap.

## Consequences
Positive: any frontend can use the backend; static frontend hosting; ordinary WebSocket setup;
shared types and schemas.

Negative: two deployables; CORS and cross-origin auth to configure; a contract to maintain.

Risks: Svelte's smaller ecosystem; Auth.js may not fit a separate backend without rework; wrapping
socket.io-client may be needed for an Effect-style frontend.

## Not decided here
Auth, SvelteKit static versus plain Vite, schema library, import specifiers, hosting.
