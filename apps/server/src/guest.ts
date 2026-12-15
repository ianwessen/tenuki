import { randomBytes } from 'node:crypto'

/** A guest is a browser holding this cookie. It is set for the API host only. */
export const COOKIE_NAME = 'tenuki_guest'

const MAX_AGE_SECONDS = 7 * 24 * 60 * 60
const TOKEN_SHAPE = /^[A-Za-z0-9_-]{43}$/ // 32 random bytes, base64url

export const newToken = (): string => randomBytes(32).toString('base64url')

/** The guest token in a `Cookie` header, or null if there is none or it is the wrong shape. */
export function readToken(cookieHeader: string | undefined): string | null {
  const value = (cookieHeader ?? '')
    .split(';')
    .map((part) => part.trim().split('='))
    .find(([name]) => name === COOKIE_NAME)?.[1]
  return value !== undefined && TOKEN_SHAPE.test(value) ? value : null
}

export const setCookieHeader = (token: string, secure: boolean): string =>
  `${COOKIE_NAME}=${token}; Max-Age=${MAX_AGE_SECONDS}; Path=/; HttpOnly; SameSite=Lax${secure ? '; Secure' : ''}`
