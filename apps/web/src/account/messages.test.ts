import { describe, expect, it } from 'vitest'
import {
  confirmedView,
  forgotMessage,
  isEmailAddress,
  resendMessage,
  resetPasswordMessage,
  resetView,
  signInMessage,
  signUpMessage,
} from './messages.ts'

const RULES = 'Usernames are 3 to 20 letters, digits or underscores'
const UNAVAILABLE = 'That username is not available'

describe('signUpMessage', () => {
  it('says the username rules for a name that is too short, too long or has other characters', () => {
    expect(signUpMessage('USERNAME_TOO_SHORT', 'ab')).toBe(RULES)
    expect(signUpMessage('USERNAME_TOO_LONG', 'a'.repeat(21))).toBe(RULES)
    expect(signUpMessage('INVALID_USERNAME', 'ana go')).toBe(RULES)
    expect(signUpMessage('INVALID_USERNAME', 'añá')).toBe(RULES)
  })

  it('says a name is not available when it is reserved or taken', () => {
    // A reserved name arrives as "invalid", but it is made of allowed characters.
    expect(signUpMessage('INVALID_USERNAME', 'admin')).toBe(UNAVAILABLE)
    expect(signUpMessage('USERNAME_IS_ALREADY_TAKEN', 'ana_9')).toBe(UNAVAILABLE)
  })

  it('says the password rules', () => {
    expect(signUpMessage('PASSWORD_TOO_SHORT', 'x')).toBe('Passwords are at least 8 characters')
    expect(signUpMessage('PASSWORD_TOO_LONG', 'x')).toBe('Passwords are at most 128 characters')
  })

  it('says too many attempts for a refused request', () => {
    expect(signUpMessage('TOO_MANY_ATTEMPTS', 'ana')).toBe('Too many attempts, try again later')
  })

  it('does not guess about anything else', () => {
    expect(signUpMessage('SOMETHING_NEW', 'ana')).toBe('Could not create the account')
    expect(signUpMessage(undefined, 'ana')).toBe('Could not create the account')
  })
})

describe('confirmedView', () => {
  const ana = { username: 'Ana_9' }

  it('says the link expired, whoever is looking', () => {
    expect(confirmedView('TOKEN_EXPIRED', null)).toBe('expired')
    expect(confirmedView('TOKEN_EXPIRED', ana)).toBe('expired')
  })

  it('says any other problem with the link was not valid', () => {
    expect(confirmedView('INVALID_TOKEN', null)).toBe('invalid')
  })

  it('says the address is confirmed to the person it just signed in', () => {
    expect(confirmedView(null, ana)).toBe('confirmed')
  })

  it('says the address is already confirmed when the link worked but nobody was signed in by it', () => {
    expect(confirmedView(null, null)).toBe('already-confirmed')
  })

  it('waits while it is not known who is signed in', () => {
    expect(confirmedView(null, undefined)).toBe('waiting')
    expect(confirmedView('TOKEN_EXPIRED', undefined)).toBe('expired')
  })
})

describe('resendMessage', () => {
  it('says too many attempts for a refused request, and otherwise that it could not send', () => {
    expect(resendMessage('TOO_MANY_ATTEMPTS')).toBe('Too many attempts, try again later')
    expect(resendMessage(undefined)).toBe('Could not send the email')
  })
})

describe('signInMessage', () => {
  it('gives one message for every kind of wrong details', () => {
    const wrong = 'Wrong username, email address or password'
    expect(signInMessage('INVALID_EMAIL_OR_PASSWORD')).toBe(wrong)
    expect(signInMessage('INVALID_USERNAME_OR_PASSWORD')).toBe(wrong)
  })

  it('says to confirm the address first', () => {
    expect(signInMessage('EMAIL_NOT_VERIFIED')).toBe('Confirm your email address first')
  })

  it('says too many attempts for a refused request', () => {
    expect(signInMessage('TOO_MANY_ATTEMPTS')).toBe('Too many attempts, try again later')
  })

  it('does not guess about anything else', () => {
    expect(signInMessage(undefined)).toBe('Could not sign in')
    expect(signInMessage('SOMETHING_NEW')).toBe('Could not sign in')
  })
})

describe('isEmailAddress', () => {
  it('tells an email address from a username by the @', () => {
    expect(isEmailAddress('ana@example.com')).toBe(true)
    expect(isEmailAddress('Ana_9')).toBe(false)
    expect(isEmailAddress('')).toBe(false)
  })
})

describe('forgotMessage', () => {
  const SENT = 'If that address has an account, we have sent an email'

  it('says the same thing whatever the server answered, except when it refused', () => {
    expect(forgotMessage(undefined)).toBe(SENT)
    expect(forgotMessage('SOMETHING_NEW')).toBe(SENT)
  })

  it('says too many attempts for a refused request', () => {
    expect(forgotMessage('TOO_MANY_ATTEMPTS')).toBe('Too many attempts, try again later')
  })
})

describe('resetPasswordMessage', () => {
  it('says a link that is used or expired is so, in one message', () => {
    expect(resetPasswordMessage('INVALID_TOKEN')).toBe(
      'This link has expired or has already been used',
    )
  })

  it('says the password rules', () => {
    expect(resetPasswordMessage('PASSWORD_TOO_SHORT')).toBe('Passwords are at least 8 characters')
    expect(resetPasswordMessage('PASSWORD_TOO_LONG')).toBe('Passwords are at most 128 characters')
  })

  it('says too many attempts, and otherwise that it could not change the password', () => {
    expect(resetPasswordMessage('TOO_MANY_ATTEMPTS')).toBe('Too many attempts, try again later')
    expect(resetPasswordMessage(undefined)).toBe('Could not change the password')
  })
})

describe('resetView', () => {
  it('shows the form for a link that came with a token and no error', () => {
    expect(resetView('abc', null)).toBe('form')
  })

  it('says the link is no good when it came with an error, or with nothing', () => {
    expect(resetView(null, 'INVALID_TOKEN')).toBe('unusable')
    expect(resetView('abc', 'INVALID_TOKEN')).toBe('unusable')
    expect(resetView(null, null)).toBe('unusable')
  })
})
