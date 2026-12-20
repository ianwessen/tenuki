import type { IncomingHttpHeaders } from 'node:http'
import { fromNodeHeaders } from 'better-auth/node'
import type { Auth } from './auth/index.ts'
import { readToken } from './guest.ts'
import { account, guest, type Who } from './who.ts'

/**
 * Who a request or a connection is from. `who` is null for a browser with neither a session nor a
 * guest cookie. `userId` is set when a session is signed in.
 */
export type Viewer = { who: Who | null; userId: string | null }

export type ViewerOf = (headers: IncomingHttpHeaders) => Promise<Viewer>

/**
 * A signed-in browser proves its account, and its guest cookie too if it has one, so a seat taken
 * earlier as a guest is kept. Looks the session up each time it is asked, so a session that has been
 * signed out, revoked or has expired stops counting at once.
 */
export const createViewerOf =
  (auth: Auth): ViewerOf =>
  async (headers) => {
    const guestToken = readToken(headers.cookie)
    const current = await auth.api.getSession({ headers: fromNodeHeaders(headers) })
    if (current) {
      const { id, displayUsername, username, name } = current.user
      return { who: account(id, displayUsername ?? username ?? name, guestToken), userId: id }
    }
    return { who: guestToken === null ? null : guest(guestToken), userId: null }
  }
