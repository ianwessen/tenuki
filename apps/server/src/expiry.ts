import type { Room } from './room.ts'

export type Limits = {
  maxGames: number
  endedKeepMs: number // how long an ended game stays
  idleKeepMs: number // how long a game with no activity stays
}

/** An ended game goes after `endedKeepMs`; any other goes after `idleKeepMs` without activity. */
export const isGone = (room: Room, now: number, limits: Limits): boolean =>
  room.endedAt !== null
    ? now - room.endedAt >= limits.endedKeepMs
    : now - room.lastActivityAt >= limits.idleKeepMs

export const hasRoomFor = (gameCount: number, limits: Limits): boolean =>
  gameCount < limits.maxGames
