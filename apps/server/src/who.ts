/** What a seat records about its holder. The identity never leaves the server. */
export type Holder = { identity: string; name: string }

/**
 * Who a request is from. `identities` is everything the requester can prove, and `as` is who they
 * would sit as if they took a new seat.
 */
export type Who = { identities: string[]; as: Holder }

/** A browser holding a guest cookie. */
export const guest = (token: string): Who => ({
  identities: [`guest:${token}`],
  as: { identity: `guest:${token}`, name: 'Guest' },
})

/**
 * A signed-in account, under the username as typed. The browser's guest cookie, when there is one,
 * still proves the guest identity, so a seat taken earlier as a guest is kept. New seats are the account's.
 */
export const account = (id: string, username: string, guestToken?: string | null): Who => ({
  identities: [`user:${id}`, ...(guestToken ? [`guest:${guestToken}`] : [])],
  as: { identity: `user:${id}`, name: username },
})
