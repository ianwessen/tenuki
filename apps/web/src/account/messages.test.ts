import { describe, expect, it } from 'vitest'
import { confirmedView, resendMessage, signUpMessage } from './messages.ts'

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
