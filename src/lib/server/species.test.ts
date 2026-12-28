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

it('leaves a check that is due already alone when a profile is edited, and keeps one row per species', () => {
  addPlant('Testus fern')
  saveProfile(db, fern, '2026-12-24')
  saveProfile(db, { ...fern, species: 'testus fern', summerDays: 8 }, '2026-12-30')
  expect(nextChecks()).toEqual(['2026-12-24'])
  expect(getProfile(db, 'Testus fern')?.summerDays).toBe(8)
  expect(db.prepare('SELECT count(*) FROM species').pluck().get()).toBe(1)
})

/** A fern plant in a 15 cm pot: checked every 9 days in winter. */
function watched(lastWatered: string, nextCheck: string): void {
  addPlant('Testus fern', nextCheck)
  db.prepare('UPDATE plants SET lastWatered = ? WHERE id = (SELECT max(id) FROM plants)').run(lastWatered)
}

it('brings the next check forward when a corrected profile asks for it, never back', () => {
  saveProfile(db, { ...fern, winterDays: 30 }, '2026-12-01')
  watched('2026-12-20', '2027-01-19') // to lastWatered + 9
  watched('2026-12-01', '2026-12-31') // long past that: today
  watched('2026-12-24', '2027-01-23') // watered today
  watched('2026-12-01', '2026-12-10') // overdue already
  saveProfile(db, fern, '2026-12-24')
  const soon = ['2026-12-29', '2026-12-24', '2027-01-02', '2026-12-10']
  expect(nextChecks()).toEqual(soon)
  saveProfile(db, { ...fern, winterDays: 30 }, '2026-12-24')
  expect(nextChecks()).toEqual(soon)
})

it('counts from today for a plant never watered here', () => {
  saveProfile(db, { ...fern, winterDays: 90 }, '2026-12-01')
  addPlant('Testus fern', '2026-12-24') // "still wet" on 1 December
  saveProfile(db, { ...fern, winterDays: 90, tips: 'New tip.' }, '2026-12-01')
  expect(nextChecks()).toEqual(['2026-12-24'])
  saveProfile(db, fern, '2026-12-01')
  expect(nextChecks()).toEqual(['2026-12-10'])
})

it('leaves a postponed check alone when the edit does not shorten the interval', () => {
  saveProfile(db, fern, '2026-12-01')
  watched('2026-12-01', '2026-12-27')
  saveProfile(db, { ...fern, tips: 'New tip.' }, '2026-12-24')
  expect(nextChecks()).toEqual(['2026-12-27'])
})
