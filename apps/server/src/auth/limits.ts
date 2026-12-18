import { and, eq, gt, lt } from 'drizzle-orm'
import type { Db } from '../db/index.ts'
import { attempt, user } from '../db/schema.ts'
import { isLimited, lockedUntil, RESET_REQUESTS, SIGN_IN_FAILURES } from './attempts.ts'

const HOUR = 60 * 60 * 1000
// Rows older than this can no longer matter to either rule: a lock needs failures within 15 minutes
// of it and lasts 15 minutes, and reset requests count for an hour.
const KEEP_MS = 2 * HOUR

export const TOO_MANY = { code: 'TOO_MANY_ATTEMPTS', message: 'Too many attempts, try again later' }

export type Limiter = {
  /** True when the request must be refused. A reset request that is allowed is counted. */
  refuses: (path: string, body: unknown) => boolean
  /** Counts a sign-in that was made and failed. Other paths are ignored. */
  noteFailure: (path: string, body: unknown) => void
}

const text = (body: unknown, field: string): string | null => {
  const value = (body as Record<string, unknown> | null | undefined)?.[field]
  return typeof value === 'string' && value !== '' ? value.toLowerCase() : null
}

/**
 * Stores attempts in the database, so a lock survives a restart. Spec: docs/specs/accounts.spec.md,
 * criterion 9. Failed sign-ins are counted against the account when there is one, so the email and the
 * username share a count, and against the text typed when there is none, so an account that does not
 * exist locks in the same way and the lock gives nothing away.
 */
export function createLimiter(db: Db, now: () => number): Limiter {
  const accountKey = (field: 'email' | 'username', value: string): string => {
    const found = db.select({ id: user.id }).from(user).where(eq(user[field], value)).get()
    return found ? `signin:account:${found.id}` : `signin:unknown:${value}`
  }

  const times = (key: string, windowMs: number): number[] =>
    db
      .select({ at: attempt.at })
      .from(attempt)
      .where(and(eq(attempt.key, key), gt(attempt.at, now() - 2 * windowMs)))
      .all()
      .map((row) => row.at)

  const record = (key: string): void => {
    db.delete(attempt)
      .where(lt(attempt.at, now() - KEEP_MS))
      .run()
    db.insert(attempt).values({ key, at: now() }).run()
  }

  const signInKey = (path: string, body: unknown): string | null => {
    const email = path === '/sign-in/email' ? text(body, 'email') : null
    const username = path === '/sign-in/username' ? text(body, 'username') : null
    return email ? accountKey('email', email) : username ? accountKey('username', username) : null
  }

  return {
    refuses: (path, body) => {
      const signIn = signInKey(path, body)
      if (signIn)
        return (
          lockedUntil(times(signIn, SIGN_IN_FAILURES.windowMs), now(), SIGN_IN_FAILURES) !== null
        )

      const email = path === '/request-password-reset' ? text(body, 'email') : null
      if (!email) return false
      const key = `reset:${email}`
      if (isLimited(times(key, RESET_REQUESTS.windowMs), now(), RESET_REQUESTS)) return true
      record(key) // only a request that goes ahead counts, so refused ones do not extend the wait
      return false
    },
    noteFailure: (path, body) => {
      const key = signInKey(path, body)
      if (key) record(key)
    },
  }
}
