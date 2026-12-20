import { betterAuth } from 'better-auth'
import { APIError, createAuthMiddleware, isAPIError } from 'better-auth/api'
import { drizzleAdapter } from 'better-auth/adapters/drizzle'
import { username } from 'better-auth/plugins'
import * as schema from '../db/schema.ts'
import type { Db } from '../db/index.ts'
import type { Mailer, Message } from '../mail.ts'
import { alreadyRegisteredEmail, confirmationEmail, resetEmail } from './emails.ts'
import { createLimiter, TOO_MANY } from './limits.ts'
import { isValidUsername, MAX_USERNAME, MIN_USERNAME } from './username.ts'

const HOUR_S = 60 * 60
const DAY_S = 24 * HOUR_S

// Endpoints after which some session no longer exists.
const ENDS_SESSIONS = [
  '/sign-out',
  '/revoke-session',
  '/revoke-sessions',
  '/revoke-other-sessions',
  '/reset-password',
  '/change-password',
]

export type AuthConfig = {
  db: Db
  mailer: Mailer
  /** The public address of this server, used in the links in emails. Required in production. */
  baseURL?: string
  secret: string
  /** The web origins that may call the account endpoints, and may be returned to after a link. */
  origins: string[]
  secureCookies: boolean
  rateLimit: boolean
  now: () => number
  /** Called after a sign-out, a revoked session or a password reset, so open sockets can be checked. */
  onSessionsEnded: () => Promise<void>
}

/**
 * The only file that imports Better Auth. Accounts are email and password with a unique username,
 * and an email address must be confirmed before a first sign-in. Spec: docs/specs/accounts.spec.md.
 */
export function createAuth(config: AuthConfig) {
  // Not awaited by Better Auth: a wait that depends on whether an account exists would give it away.
  const send = (message: Message) =>
    void config.mailer.send(message).catch((error: unknown) => console.error('email failed', error))

  const limiter = createLimiter(config.db, config.now)

  return betterAuth({
    baseURL: config.baseURL,
    secret: config.secret,
    database: drizzleAdapter(config.db, { provider: 'sqlite', schema }),
    trustedOrigins: config.origins,
    emailAndPassword: {
      enabled: true,
      requireEmailVerification: true,
      minPasswordLength: 8,
      maxPasswordLength: 128,
      resetPasswordTokenExpiresIn: HOUR_S,
      revokeSessionsOnPasswordReset: true,
      sendResetPassword: async ({ user, url }) => send(resetEmail(user.email, url)),
      onExistingUserSignUp: async ({ user }) => send(alreadyRegisteredEmail(user.email)),
    },
    emailVerification: {
      expiresIn: DAY_S,
      autoSignInAfterVerification: true,
      sendVerificationEmail: async ({ user, url }) => send(confirmationEmail(user.email, url)),
    },
    session: {
      // Signed in until 30 days unused: each day of use renews the 30 days.
      expiresIn: 30 * DAY_S,
      updateAge: DAY_S,
      // Off, so that revoking a session takes effect at once.
      cookieCache: { enabled: false },
    },
    hooks: {
      // Spec criterion 9: 5 failed sign-ins lock an account for 15 minutes, 3 reset emails an hour.
      before: createAuthMiddleware(async (ctx) => {
        if (limiter.refuses(ctx.path, ctx.body)) throw APIError.from('TOO_MANY_REQUESTS', TOO_MANY)
      }),
      after: createAuthMiddleware(async (ctx) => {
        const returned = ctx.context.returned
        // Only wrong details count: a right password to an unconfirmed account is refused with 403.
        if (isAPIError(returned) && returned.statusCode === 401)
          limiter.noteFailure(ctx.path, ctx.body)
        // Waited for, so that by the time the answer reaches the browser its sockets are closed.
        if (!isAPIError(returned) && ENDS_SESSIONS.includes(ctx.path))
          await config.onSessionsEnded()
      }),
    },
    plugins: [
      username({
        minUsernameLength: MIN_USERNAME,
        maxUsernameLength: MAX_USERNAME,
        usernameValidator: isValidUsername,
      }),
    ],
    advanced: {
      useSecureCookies: config.secureCookies,
      // Better Auth skips its origin checks when NODE_ENV is "test" unless this is set. Said outright,
      // so that links cannot be made to redirect to another site in any environment, tests included.
      disableOriginCheck: false,
    },
    rateLimit: { enabled: config.rateLimit },
  })
}

export type Auth = ReturnType<typeof createAuth>
