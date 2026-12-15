import { describe, expect, it } from 'vitest'
import { startFailureText } from './start.ts'

describe('startFailureText', () => {
  it('says when the server is full', () => {
    expect(startFailureText('busy')).toBe('Too many games right now, try again later')
  })

  it('says it could not start a game for anything else', () => {
    ;(['gone', 'full', 'forbidden', 'unreachable'] as const).forEach((reason) =>
      expect(startFailureText(reason)).toBe('Could not start a game'),
    )
  })
})
