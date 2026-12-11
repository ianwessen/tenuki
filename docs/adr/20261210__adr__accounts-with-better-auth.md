---
type: adr
title: Accounts with Better Auth
status: accepted
date: 2026-12-10
accepted: 2026-12-10
deciders: Ian
amends: architecture.spec.md v0.9 (auth)
---

# ADR: Accounts with Better Auth

## Context
Players who want their games saved need accounts. Auth.js was chosen in March 2026 and reopened in
December. Auth.js is now maintained by the Better Auth team, which recommends Better Auth for new
projects, and its Express package is still experimental.

## Decision
1. Accounts use Better Auth, in our own server and database, through Drizzle.
2. Sign-in is by email and password. An address must be verified before first sign-in, and a forgotten
   password is reset by email. Repeated sign-in and reset attempts are limited. There is no OAuth for now.
   Each account also has a unique username, from Better Auth's username plugin. Players sign in with
   it, and it is their persona on the site. No real name is asked for. The email address stays private.
   A username cannot be changed, apart from a one-time change of capitalization.
3. Sessions are stored in the database, with the cookie cache off, so that revoking one takes effect at once.
4. The cookie and origin rules in the guest play ADR apply. Cookies are not shared across subdomains.
5. If OAuth is added later, accounts are not linked automatically by matching email.
6. Only one server module imports Better Auth. The rest of the server asks it who the viewer is: a user,
   a guest or nobody. Each frontend keeps its sign-in, sign-out and "who am I" calls in one module.
7. Games and profile data refer to a user id and live in our own tables.
8. Plugins are added only when a spec needs one. Better Auth is kept up to date.
9. Signing out, or revoking a session, disconnects its sockets.
10. A game between an account holder and a guest is saved to the account holder's history, with the
    opponent shown as anonymous.

## Alternatives considered
- Our own sessions: the most control and the most to learn, but every security mistake would be ours.
- OAuth only (Google or GitHub): no passwords to protect and no email to send, but it requires an
  account elsewhere. Passwords are preferred.
- Passport with express-session: proven, but we would build the account handling, and the core library
  is little maintained.
- A hosted service such as Clerk: the least work, but users would live with a vendor.
- Auth.js: in maintenance, and no reason to start on it now.

## Consequences
Positive: sign-in, sessions and revocation without writing them; user data stays in our database; no
account is needed with another company.

Negative: a dependency to keep patched; Better Auth defines some of the database tables; we need an
email service and a sending domain; we hold email addresses and password hashes; replacing Better Auth
means carrying the hashes (`scrypt` by default) over to whatever follows.

Risks: Better Auth has had many security advisories in 2026, including critical ones, many in optional
plugins. It was acquired by Vercel in July 2026.

## Revisit if
We want session behavior the library resists, or its security record or licence changes for the worse.
Switching gets harder still if passkeys or two-factor sign-in are added.

## Not decided here
The email service, whether to add OAuth later, and admin access. A later admin app would share the
session cookie, so script injected into the game app could act as an admin there.
