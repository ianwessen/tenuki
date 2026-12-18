import { describe, expect, it } from 'vitest'
import { isValidUsername } from './username.ts'

describe('isValidUsername', () => {
  it('accepts 3 to 20 letters, digits and underscores, in any capitalization', () => {
    ;['abc', 'Ana_9', '___', '123', 'A'.repeat(20)].forEach((name) =>
      expect(isValidUsername(name)).toBe(true),
    )
  })

  it('refuses a length outside 3 to 20', () => {
    expect(isValidUsername('ab')).toBe(false)
    expect(isValidUsername('')).toBe(false)
    expect(isValidUsername('a'.repeat(21))).toBe(false)
  })

  it('refuses spaces, dots, dashes, at signs and letters beyond A to Z', () => {
    ;['ana go', 'ana.go', 'ana-go', 'ana@go', 'añá', 'ana\n'].forEach((name) =>
      expect(isValidUsername(name)).toBe(false),
    )
  })

  it('refuses the reserved names in any capitalization', () => {
    ;['admin', 'Admin', 'GUEST', 'anonymous', 'Tenuki'].forEach((name) =>
      expect(isValidUsername(name)).toBe(false),
    )
  })

  it('does not refuse a name that only contains a reserved word', () => {
    expect(isValidUsername('admin2')).toBe(true)
    expect(isValidUsername('the_tenuki')).toBe(true)
  })
})
