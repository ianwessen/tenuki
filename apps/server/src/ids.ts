import { randomBytes } from 'node:crypto'

/** Letters and digits only, so that a double-click selects a whole id, hyphens would stop it. */
export const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789'

/** 62 ^ 10 is about 8 x 10^17, or 59 bits. See docs/adr/20261220__adr__short-game-ids.md. */
export const ID_LENGTH = 10

// Bytes from 248 (4 x 62) up would make the first characters likelier than the rest, so they are skipped.
const UNBIASED_BELOW = 248

type RandomSource = (size: number) => Uint8Array

const characters = (random: RandomSource, got: string[] = []): string[] =>
  got.length >= ID_LENGTH
    ? got.slice(0, ID_LENGTH)
    : characters(random, [
        ...got,
        ...Array.from(random(24))
          .filter((byte) => byte < UNBIASED_BELOW)
          .map((byte) => ALPHABET[byte % ALPHABET.length]!),
      ])

/** A new game id that `isTaken` does not know. The random source can be replaced in tests. */
export const newGameId = (
  isTaken: (id: string) => boolean = () => false,
  random: RandomSource = randomBytes,
): string => {
  const id = characters(random).join('')
  return isTaken(id) ? newGameId(isTaken, random) : id
}
