import { describe, expect, it } from 'vitest'
import { COOKIE_NAME, newToken, readToken, setCookieHeader } from './guest.ts'

describe('newToken', () => {
  it('is long, random and URL safe', () => {
    const tokens = [newToken(), newToken()]
    tokens.forEach((token) => expect(token).toMatch(/^[A-Za-z0-9_-]{43}$/))
    expect(tokens[0]).not.toBe(tokens[1])
  })
})

describe('readToken', () => {
  const token = newToken()

  it('finds the guest cookie among others', () => {
    expect(readToken(`a=1; ${COOKIE_NAME}=${token}; b=2`)).toBe(token)
    expect(readToken(`${COOKIE_NAME}=${token}`)).toBe(token)
  })

  it('finds nothing without a header or without the cookie', () => {
    expect(readToken(undefined)).toBeNull()
    expect(readToken('a=1; b=2')).toBeNull()
  })

  it('ignores a token of the wrong shape', () => {
    expect(readToken(`${COOKIE_NAME}=short`)).toBeNull()
    expect(readToken(`${COOKIE_NAME}=${'x'.repeat(200)}`)).toBeNull()
    expect(readToken(`${COOKIE_NAME}=${'!'.repeat(43)}`)).toBeNull()
  })
})

describe('setCookieHeader', () => {
  const token = newToken()

  it('is HttpOnly, SameSite=Lax, for a week, with no Domain', () => {
    const header = setCookieHeader(token, false)
    expect(header).toBe(`${COOKIE_NAME}=${token}; Max-Age=604800; Path=/; HttpOnly; SameSite=Lax`)
    expect(header).not.toMatch(/Domain/i)
  })

  it('is Secure when asked', () => {
    expect(setCookieHeader(token, true)).toMatch(/; Secure$/)
  })
})
