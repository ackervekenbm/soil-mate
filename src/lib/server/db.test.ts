// Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
// SPDX-License-Identifier: AGPL-3.0-or-later

import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import Database from 'better-sqlite3'
import { afterEach, beforeEach, expect, it } from 'vitest'
import { openDb } from '#lib/server/db.ts'

let dir: string
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'soil-mate-'))
})
afterEach(() => rmSync(dir, { recursive: true, force: true }))

it('creates the data folder, and keeps its data when opened again', () => {
  const dataDir = join(dir, 'not', 'there', 'yet')
  const first = openDb(dataDir)
  first.exec("CREATE TABLE t (v TEXT); INSERT INTO t VALUES ('fern')")
  first.close()

  const second = openDb(dataDir)
  expect(second.prepare('SELECT v FROM t').pluck().get()).toBe('fern')
  expect(second.pragma('user_version', { simple: true })).toBe(1)
  second.close()
})

it('refuses a database from a newer version, and leaves it as it is', () => {
  const first = openDb(dir)
  first.pragma('user_version = 7')
  first.close()

  expect(() => openDb(dir)).toThrow(/newer version of Soil Mate.*restore a backup/)
  const raw = new Database(join(dir, 'soil-mate.db'))
  expect(raw.pragma('user_version', { simple: true })).toBe(7)
  raw.close()
})

it('never gives a new plant the id of a deleted one', () => {
  const db = openDb(dir)
  const insert = db.prepare(
    `INSERT INTO plants (name, species, room, potCm, material, drainage, light, method)
     VALUES ('Fred', 'Testus fern', 'Hall', 15, 'plastic', 1, 'medium', 'top')`,
  )
  const id = insert.run().lastInsertRowid
  db.prepare('DELETE FROM plants WHERE id = ?').run(id)
  expect(insert.run().lastInsertRowid).toBeGreaterThan(Number(id))
  db.close()
})
