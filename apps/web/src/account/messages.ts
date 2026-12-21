// The words the person sees. The server's codes are mapped here, so the spec's wording is in one place.
// Spec: docs/specs/accounts.spec.md.

const USERNAME_RULES = 'Usernames are 3 to 20 letters, digits or underscores'

export const TOO_MANY = 'Too many attempts, try again later'

/**
 * What to tell a person whose account could not be created. `code` is the server's reason.
 * A reserved name comes back as an invalid one, so a name made only of allowed characters
 * that is "invalid" can only be reserved.
 */
export function signUpMessage(code: string | undefined, username: string): string {
  switch (code) {
    case 'USERNAME_TOO_SHORT':
    case 'USERNAME_TOO_LONG':
      return USERNAME_RULES
    case 'INVALID_USERNAME':
      return /^[A-Za-z0-9_]+$/.test(username) ? 'That username is not available' : USERNAME_RULES
    case 'USERNAME_IS_ALREADY_TAKEN':
      return 'That username is not available'
    case 'PASSWORD_TOO_SHORT':
      return 'Passwords are at least 8 characters'
    case 'PASSWORD_TOO_LONG':
      return 'Passwords are at most 128 characters'
    case 'TOO_MANY_ATTEMPTS':
      return TOO_MANY
    default:
      return 'Could not create the account'
  }
}

export const CHECK_YOUR_EMAIL = 'Check your email to confirm your account'

/** What a confirmation link's landing page shows. */
export type ConfirmedView = 'waiting' | 'expired' | 'invalid' | 'confirmed' | 'already-confirmed'

/**
 * `error` is what the link came back with. `account` is who is signed in now: undefined until known.
 * A link that worked signs the person in. If nobody is signed in, the address was confirmed before.
 */
export function confirmedView(
  error: string | null,
  account: { username: string } | null | undefined,
): ConfirmedView {
  if (error === 'TOKEN_EXPIRED') return 'expired'
  if (error) return 'invalid'
  if (account === undefined) return 'waiting'
  return account ? 'confirmed' : 'already-confirmed'
}

/** What to tell a person whose request for another confirmation email did not go. */
export const resendMessage = (code: string | undefined): string =>
  code === 'TOO_MANY_ATTEMPTS' ? TOO_MANY : 'Could not send the email'

/** Signing in takes an email address or a username. An email address has an @, and a username cannot. */
export const isEmailAddress = (identifier: string): boolean => identifier.includes('@')

/** What to tell a person who could not sign in. Wrong details never say which detail was wrong. */
export function signInMessage(code: string | undefined): string {
  switch (code) {
    case 'INVALID_EMAIL_OR_PASSWORD':
    case 'INVALID_USERNAME_OR_PASSWORD':
      return 'Wrong username, email address or password'
    case 'EMAIL_NOT_VERIFIED':
      return 'Confirm your email address first'
    case 'TOO_MANY_ATTEMPTS':
      return TOO_MANY
    default:
      return 'Could not sign in'
  }
}

export const RESET_SENT = 'If that address has an account, we have sent an email'
export const LINK_USED = 'This link has expired or has already been used'

/** What a request for a reset email says. The same whether or not the address has an account. */
export const forgotMessage = (code: string | undefined): string =>
  code === 'TOO_MANY_ATTEMPTS' ? TOO_MANY : RESET_SENT

/** What to tell a person whose new password could not be set. */
export function resetPasswordMessage(code: string | undefined): string {
  switch (code) {
    case 'INVALID_TOKEN':
      return LINK_USED
    case 'PASSWORD_TOO_SHORT':
      return 'Passwords are at least 8 characters'
    case 'PASSWORD_TOO_LONG':
      return 'Passwords are at most 128 characters'
    case 'TOO_MANY_ATTEMPTS':
      return TOO_MANY
    default:
      return 'Could not change the password'
  }
}

/** A reset link is used with its token. One that came back with an error, or with none, is no use. */
export const resetView = (token: string | null, error: string | null): 'form' | 'unusable' =>
  token && !error ? 'form' : 'unusable'
