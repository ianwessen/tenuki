import type { Color, Result } from '@tenuki/engine'

export const names: Record<Color, string> = { black: 'Black', white: 'White' }

export const opponent = (color: Color): Color => (color === 'black' ? 'white' : 'black')

export const resultText = (result: Result): string =>
  result.by === 'passes'
    ? 'Game over: both players passed'
    : `Game over: ${names[result.winner]} wins by resignation`
