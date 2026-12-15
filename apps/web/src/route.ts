export type Route = { screen: 'local' } | { screen: 'game'; gameId: string }

const GAME = /^#\/game\/([A-Za-z0-9_-]+)$/

/** The screen for a URL fragment. Anything that is not an invite link shows the local game. */
export function parseRoute(hash: string): Route {
  const gameId = GAME.exec(hash)?.[1]
  return gameId ? { screen: 'game', gameId } : { screen: 'local' }
}

/** The invite link for a game, on the site at `origin`. */
export const gameLink = (origin: string, gameId: string): string => `${origin}/#/game/${gameId}`
