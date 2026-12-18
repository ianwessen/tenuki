/** Spec: 3 to 20 characters, letters, digits and underscores. A few names are reserved. */
const RESERVED = ['admin', 'guest', 'anonymous', 'tenuki']

export const MIN_USERNAME = 3
export const MAX_USERNAME = 20

export const isValidUsername = (name: string): boolean =>
  /^[A-Za-z0-9_]+$/.test(name) &&
  name.length >= MIN_USERNAME &&
  name.length <= MAX_USERNAME &&
  !RESERVED.includes(name.toLowerCase())
