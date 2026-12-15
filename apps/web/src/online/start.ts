import { createGame, type Failure } from './client.ts'

export const startFailureText = (reason: Failure): string =>
  reason === 'busy' ? 'Too many games right now, try again later' : 'Could not start a game'

/** Starts a game and goes to it. Answers with a message if it could not, or '' if it did. */
export async function startOnlineGame(): Promise<string> {
  const created = await createGame()
  if (!created.ok) return startFailureText(created.reason)
  location.hash = `#/game/${created.gameId}`
  return ''
}
