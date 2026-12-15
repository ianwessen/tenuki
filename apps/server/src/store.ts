import { isGone, type Limits } from './expiry.ts'
import type { Room } from './room.ts'

/** The one mutable thing on the server: the rooms, in memory. A restart empties it. */
export type Store = {
  /** The room, unless it is gone. A room that is gone is dropped. */
  get: (id: string, now: number, limits: Limits) => Room | undefined
  set: (room: Room) => void
  count: () => number
  /** Drops every room that is gone. */
  sweep: (now: number, limits: Limits) => void
}

export function createStore(): Store {
  const rooms = new Map<string, Room>()
  return {
    get: (id, now, limits) => {
      const room = rooms.get(id)
      if (room && isGone(room, now, limits)) {
        rooms.delete(id)
        return undefined
      }
      return room
    },
    set: (room) => void rooms.set(room.id, room),
    count: () => rooms.size,
    sweep: (now, limits) =>
      rooms.forEach((room, id) => {
        if (isGone(room, now, limits)) rooms.delete(id)
      }),
  }
}
