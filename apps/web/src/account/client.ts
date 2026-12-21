// Every account call to the server is here, through Better Auth's own client, so the endpoint names
// are not repeated by hand. Failures are returned as values.
import { createAuthClient } from 'better-auth/client'
import { usernameClient } from 'better-auth/client/plugins'
import { isEmailAddress } from './messages.ts'

const SERVER_URL: string = import.meta.env.VITE_SERVER_URL ?? 'http://localhost:3000'

const client = createAuthClient({
  baseURL: SERVER_URL,
  plugins: [usernameClient()],
  // The session cookie goes with every call.
  fetchOptions: { credentials: 'include' },
})

/** The signed-in player, as the page shows them. */
export type Account = { username: string }

export type Outcome = { ok: true } | { ok: false; code: string | undefined }

/** Where the link in a confirmation email comes back to. The server only follows its own site's addresses. */
const confirmedAddress = () => `${location.origin}/#/confirmed`

/** Who this browser is signed in as, or null for a guest or when the server cannot be reached. */
export async function currentAccount(): Promise<Account | null> {
  const { data } = await client.getSession()
  const user = data?.user
  return user ? { username: user.displayUsername ?? user.username ?? user.name } : null
}

export async function signUp(details: {
  email: string
  username: string
  password: string
}): Promise<Outcome> {
  const { error } = await client.signUp.email({
    email: details.email,
    password: details.password,
    name: details.username,
    username: details.username,
    displayUsername: details.username,
    callbackURL: confirmedAddress(),
  })
  return error ? { ok: false, code: error.code } : { ok: true }
}

/** Asks for another confirmation email. The answer is the same whether or not the address has an account. */
export async function sendConfirmation(email: string): Promise<Outcome> {
  const { error } = await client.sendVerificationEmail({ email, callbackURL: confirmedAddress() })
  return error ? { ok: false, code: error.code } : { ok: true }
}

/** Signs in with an email address or a username, whichever the person typed. */
export async function signIn(identifier: string, password: string): Promise<Outcome> {
  const { error } = isEmailAddress(identifier)
    ? await client.signIn.email({ email: identifier, password })
    : await client.signIn.username({ username: identifier, password })
  return error ? { ok: false, code: error.code } : { ok: true }
}

/** Where the link in a reset email comes back to. */
const resetAddress = () => `${location.origin}/#/reset-password`

/** Asks for a reset email. The answer is the same whether or not the address has an account. */
export async function requestReset(email: string): Promise<Outcome> {
  const { error } = await client.requestPasswordReset({ email, redirectTo: resetAddress() })
  return error ? { ok: false, code: error.code } : { ok: true }
}

/** Sets a new password with the token from a reset link. */
export async function resetPassword(token: string, newPassword: string): Promise<Outcome> {
  const { error } = await client.resetPassword({ token, newPassword })
  return error ? { ok: false, code: error.code } : { ok: true }
}

export async function signOut(): Promise<void> {
  await client.signOut()
}
