import type { RestError } from '@tenuki/protocol'
import type { RequestHandler } from 'express'

export const isAllowedOrigin = (origin: string | undefined, allowed: readonly string[]): boolean =>
  origin !== undefined && allowed.includes(origin)

const READ_ONLY = ['GET', 'HEAD', 'OPTIONS']

/** Every request that can change state must come from one of the listed origins. */
export const requireOrigin =
  (allowed: readonly string[]): RequestHandler =>
  (req, res, next) => {
    if (READ_ONLY.includes(req.method) || isAllowedOrigin(req.headers.origin, allowed)) next()
    else res.status(403).json({ reason: 'forbidden' } satisfies RestError)
  }
