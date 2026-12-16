import { describe, expect, it } from 'vitest'
import { account, guest } from './who.ts'

describe('guest', () => {
  it('proves a guest identity and sits as "Guest"', () => {
    expect(guest('abc')).toEqual({
      identities: ['guest:abc'],
      as: { identity: 'guest:abc', name: 'Guest' },
    })
  })
})

describe('account', () => {
  it('proves the account and sits as the account, under the name as typed', () => {
    expect(account('u1', 'Ana_Go')).toEqual({
      identities: ['user:u1'],
      as: { identity: 'user:u1', name: 'Ana_Go' },
    })
  })

  it('also proves the guest identity of the browser, but still sits as the account', () => {
    expect(account('u1', 'Ana_Go', 'abc')).toEqual({
      identities: ['user:u1', 'guest:abc'],
      as: { identity: 'user:u1', name: 'Ana_Go' },
    })
  })
})
