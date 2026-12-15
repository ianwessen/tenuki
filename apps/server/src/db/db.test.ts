import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { eq } from 'drizzle-orm'
import { afterEach, describe, expect, it } from 'vitest'
import { openDatabase } from './index.ts'
import { attempt } from './schema.ts'

const folders: string[] = []
const tempFolder = () => {
  const folder = mkdtempSync(join(tmpdir(), 'tenuki-db-'))
  folders.push(folder)
  return folder
}

afterEach(() => folders.splice(0).forEach((folder) => rmSync(folder, { recursive: true })))

describe('openDatabase', () => {
  it('opens an empty in-memory database with our tables in place', () => {
    const { db, close } = openDatabase(':memory:')
    db.insert(attempt).values({ key: 'user:1', at: 1000 }).run()
    expect(db.select().from(attempt).where(eq(attempt.key, 'user:1')).all()).toEqual([
      { id: 1, key: 'user:1', at: 1000 },
    ])
    close()
  })

  it('keeps its data in a file, and opening it again changes nothing', () => {
    const path = join(tempFolder(), 'tenuki.db')
    const first = openDatabase(path)
    first.db.insert(attempt).values({ key: 'a', at: 1 }).run()
    first.close()

    const second = openDatabase(path) // applies the migrations again
    expect(second.db.select().from(attempt).all()).toHaveLength(1)
    second.close()
  })

  it('creates the folder for a database file that is not there yet', () => {
    const path = join(tempFolder(), 'data', 'nested', 'tenuki.db')
    const { db, close } = openDatabase(path)
    expect(db.select().from(attempt).all()).toEqual([])
    close()
  })

  it('gives each in-memory database to its caller alone', () => {
    const a = openDatabase(':memory:')
    const b = openDatabase(':memory:')
    a.db.insert(attempt).values({ key: 'a', at: 1 }).run()
    expect(b.db.select().from(attempt).all()).toEqual([])
    a.close()
    b.close()
  })
})
