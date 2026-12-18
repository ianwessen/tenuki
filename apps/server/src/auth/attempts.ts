/** At most `max` events within `windowMs`. */
export type Rule = { max: number; windowMs: number }

const MINUTE = 60_000

/** Spec: 5 failed sign-ins for one account within 15 minutes lock it for 15 minutes. */
export const SIGN_IN_FAILURES: Rule = { max: 5, windowMs: 15 * MINUTE }

/** Spec: 3 requests for a reset email per hour for one address. */
export const RESET_REQUESTS: Rule = { max: 3, windowMs: 60 * MINUTE }

type Walk = { recent: number[]; until: number | null }

/**
 * When an account is locked until, or null if it is open. `failures` are the times of failed sign-ins.
 *
 * The `max`-th failure within the window starts a lock that lasts `windowMs` from that failure. Attempts
 * made while locked are ignored, so they do not extend it, and a lock that has ended starts the count
 * again from nothing. Pure: it takes the time as an argument and does not change `failures`.
 */
export function lockedUntil(failures: number[], now: number, rule: Rule): number | null {
  const { until } = failures
    .filter((at) => at <= now)
    .toSorted((a, b) => a - b)
    .reduce<Walk>(
      (walk, at) => {
        if (walk.until !== null && at < walk.until) return walk
        const recent = [...walk.recent.filter((earlier) => at - earlier < rule.windowMs), at]
        return recent.length >= rule.max
          ? { recent: [], until: at + rule.windowMs }
          : { recent, until: walk.until }
      },
      { recent: [], until: null },
    )
  return until !== null && now < until ? until : null
}

/** True when `max` requests have already been made within the window ending now. */
export const isLimited = (times: number[], now: number, rule: Rule): boolean =>
  times.filter((at) => at <= now && now - at < rule.windowMs).length >= rule.max
