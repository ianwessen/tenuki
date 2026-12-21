export type Route =
  | { screen: 'local' }
  | { screen: 'game'; gameId: string }
  | { screen: 'create-account' }
  | { screen: 'sign-in' }
  | { screen: 'forgot-password' }
  /** Where the link in a reset email comes back to: with a `token` to use, or an `error`. */
  | { screen: 'reset-password'; token: string | null; error: string | null }
  /** Where the link in a confirmation email comes back to. `error` is what the link reported. */
  | { screen: 'confirmed'; error: string | null }

const GAME = /^#\/game\/([A-Za-z0-9_-]+)$/

/**
 * The screen for a page address, given its `#` part and its query (`?...`, before the `#`).
 * Anything that is not recognized shows the local game. Links that come back from the server carry
 * their result in the query, so that is read for the screens that are the end of a link.
 */
export function parseRoute(hash: string, search = ''): Route {
  const gameId = GAME.exec(hash)?.[1]
  if (gameId) return { screen: 'game', gameId }
  if (hash === '#/create-account') return { screen: 'create-account' }
  if (hash === '#/sign-in') return { screen: 'sign-in' }
  if (hash === '#/forgot-password') return { screen: 'forgot-password' }
  if (hash === '#/reset-password') {
    const query = new URLSearchParams(search)
    return { screen: 'reset-password', token: query.get('token'), error: query.get('error') }
  }
  if (hash === '#/confirmed')
    return { screen: 'confirmed', error: new URLSearchParams(search).get('error') }
  return { screen: 'local' }
}

/** The invite link for a game, on the site at `origin`. */
export const gameLink = (origin: string, gameId: string): string => `${origin}/#/game/${gameId}`
