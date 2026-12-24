// Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
// SPDX-License-Identifier: AGPL-3.0-or-later

import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, expect, it } from 'vitest'
import { fern } from '#lib/care/fern.fixture.ts'
import { openDb, type Db } from './db.ts'
import { getProfile, saveProfile, wantedSpecies } from './species.ts'

let dir: string
let db: Db
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'soil-mate-'))
  db = openDb(dir)
})
afterEach(() => {
  db.close()
  rmSync(dir, { recursive: true, force: true })
})

function addPlant(species: string, nextCheck: string | null = null): void {
  db.prepare(
    `INSERT INTO plants (name, species, room, potCm, material, drainage, light, method, nextCheck)
     VALUES ('Fred', ?, 'Hall', 15, 'plastic', 1, 'medium', 'top', ?)`,
  ).run(species, nextCheck)
}
const nextChecks = () => db.prepare('SELECT nextCheck FROM plants ORDER BY id').pluck().all()

it('wants each species that has plants and no profile once, as the first plant spells it', () => {
  addPlant(' Testus  Fern ')
  addPlant('testus fern')
  addPlant('Testus palm')
  expect(wantedSpecies(db)).toEqual([' Testus  Fern ', 'Testus palm'])
  saveProfile(db, fern, '2026-12-24')
  expect(wantedSpecies(db)).toEqual(['Testus palm'])
})

it('finds a profile whatever the case and spaces of the name', () => {
  expect(getProfile(db, 'Testus fern')).toBeNull()
  saveProfile(db, fern, '2026-12-24')
  expect(getProfile(db, '  testus   FERN ')).toEqual(fern)
})

it('makes waiting plants of that species due today, and no others', () => {
  addPlant('testus  fern')
  addPlant('Testus palm')
  addPlant('Testus fern', '2027-01-01')
  saveProfile(db, fern, '2026-12-24')
  expect(nextChecks()).toEqual(['2026-12-24', null, '2027-01-01'])
})

it('does not ask again today about a waiting plant that was watered today', () => {
  addPlant('Testus fern')
  addPlant('Testus fern')
  db.prepare("UPDATE plants SET lastWatered = '2026-12-31' WHERE id = 1").run()
  db.prepare("UPDATE plants SET lastWatered = '2026-12-30' WHERE id = 2").run()
  saveProfile(db, fern, '2026-12-31')
  expect(nextChecks()).toEqual(['2027-01-01', '2026-12-31'])
})

it('leaves check dates alone when a profile is edited, and keeps one row per species', () => {
  addPlant('Testus fern')
  saveProfile(db, fern, '2026-12-24')
  saveProfile(db, { ...fern, species: 'testus fern', summerDays: 8 }, '2026-12-30')
  expect(nextChecks()).toEqual(['2026-12-24'])
  expect(getProfile(db, 'Testus fern')?.summerDays).toBe(8)
  expect(db.prepare('SELECT count(*) FROM species').pluck().get()).toBe(1)
})
