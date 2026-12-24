// Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
// SPDX-License-Identifier: AGPL-3.0-or-later

import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, expect, it } from 'vitest'
import { fern } from '#lib/care/fern.fixture.ts'
import { openDb, type Db } from './db.ts'
import {
  addPlant,
  deletePlant,
  duePlants,
  feedingRound,
  getPlant,
  history,
  parsePlant,
  readValues,
  speciesNames,
  toValues,
  updatePlant,
} from './plants.ts'
import { saveProfile } from './species.ts'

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

const TODAY = '2026-12-24'
const values = {
  ...toValues(null),
  name: 'Fred',
  species: 'Testus fern',
  room: 'Hall',
  potCm: '15',
}

function input(changes: Partial<typeof values> = {}) {
  const result = parsePlant({ ...values, ...changes })
  if (!result.success) throw result.error
  return result.data
}
const add = (changes: Partial<typeof values> = {}) => addPlant(db, input(changes), TODAY)
const set = (id: number, sql: string) => db.prepare(`UPDATE plants SET ${sql} WHERE id = ?`).run(id)
const errors = (changes: Partial<typeof values>) =>
  parsePlant({ ...values, ...changes }).error?.issues.map((issue) => issue.message) ?? []

it.each(['4', '80', '12.5', '12,5', ' 15 '])('accepts a pot of %s cm', (potCm) => {
  expect(errors({ potCm })).toEqual([])
})

it.each(['', '3.9', '81', 'big'])('refuses the pot size "%s"', (potCm) => {
  expect(errors({ potCm })).toEqual([expect.stringContaining('4 to 80')])
})

it('refuses a saucer without a drainage hole, together with the other problems', () => {
  expect(errors({ method: 'saucer', drainage: false, name: '' })).toEqual([
    expect.stringContaining('name'),
    expect.stringContaining('hole'),
  ])
  expect(errors({ method: 'saucer', drainage: true })).toEqual([])
  expect(errors({ method: 'top', drainage: false })).toEqual([])
})

it('takes a slow drip only when ticked, of 10 to 2000 ml', () => {
  expect(input({ drip: false, dripMl: '100' }).dripMl).toBeNull()
  expect(input({ drip: true, dripMl: '100' }).dripMl).toBe(100)
  for (const dripMl of ['', '9', '2001', '50.5']) expect(errors({ drip: true, dripMl })).toHaveLength(1)
})

it.each([
  ['', '', false],
  ['100', '', true], // typed, box forgotten
  ['150', '100', true], // changed, box not ticked
  ['100', '100', false], // the saved amount is still there after unticking
])('reads an unticked slow drip with "%s" ml, saved "%s", as ticked: %s', (dripMl, savedDripMl, drip) => {
  const form = new FormData()
  form.set('dripMl', dripMl)
  form.set('savedDripMl', savedDripMl)
  expect(readValues(form).drip).toBe(drip)
  form.set('drip', 'on')
  expect(readValues(form).drip).toBe(true)
})

it('limits names, rooms, species and height', () => {
  expect(errors({ name: 'a'.repeat(61) })).toHaveLength(1)
  expect(errors({ room: 'a'.repeat(61) })).toHaveLength(1)
  expect(errors({ species: 'a'.repeat(201) })).toHaveLength(1)
  expect(errors({ species: '123 ?' })).toHaveLength(1)
  expect(errors({ heightCm: '0' })).toHaveLength(1)
  expect(errors({ heightCm: '501' })).toHaveLength(1)
  expect(input({ heightCm: '' }).heightCm).toBeNull()
  expect(input({ heightCm: '30,5' }).heightCm).toBe(30.5)
})

it('keeps a plant of an unknown species waiting, with its slow drip', () => {
  const id = add({ drip: true, dripMl: '100', drainage: false })
  expect(getPlant(db, id)).toEqual({
    id,
    name: 'Fred',
    species: 'Testus fern',
    room: 'Hall',
    potCm: 15,
    material: 'plastic',
    drainage: false,
    light: 'medium',
    heightCm: null,
    method: 'top',
    dripMl: 100,
    lastTopWatered: TODAY,
    learned: 1,
    nextCheck: null,
    dryOn: null,
    boneDry: false,
    lastWatered: null,
    lastFed: null,
    wetStreak: 0,
    dryStreak: 0,
    hasPhoto: false,
  })
  expect(duePlants(db, TODAY)).toEqual([])
})

it('makes a plant of a known species due today', () => {
  saveProfile(db, fern, TODAY)
  const id = add({ species: ' testus  FERN ' })
  expect(duePlants(db, TODAY).map((p) => p.id)).toEqual([id])
})

it('lists plants due today or earlier only', () => {
  saveProfile(db, fern, TODAY)
  const [late, now, later] = [add(), add(), add()]
  set(late, "nextCheck = '2026-12-01'")
  set(later, "nextCheck = '2026-12-25'")
  expect(duePlants(db, TODAY).map((p) => p.id).sort()).toEqual([late, now])
})

const learnedState = 'learned = 1.5, wetStreak = 2, dryStreak = 1, dryOn = \'2026-12-24\', boneDry = 1'

it('starts over when the species changes', () => {
  saveProfile(db, fern, TODAY)
  const id = add()
  set(id, `${learnedState}, nextCheck = '2027-01-05'`)
  const fresh = { learned: 1, wetStreak: 0, dryStreak: 0, dryOn: null, boneDry: false }

  updatePlant(db, id, input({ species: 'Testus palm' }), TODAY)
  expect(getPlant(db, id)).toMatchObject({ species: 'Testus palm', nextCheck: null, ...fresh })

  updatePlant(db, id, input(), TODAY)
  expect(getPlant(db, id)).toMatchObject({ nextCheck: TODAY, ...fresh })
})

it('waits until tomorrow when the species of a plant watered today changes', () => {
  saveProfile(db, fern, TODAY)
  saveProfile(db, { ...fern, species: 'Testus palm' }, TODAY)
  const id = add()
  set(id, `lastWatered = '${TODAY}', nextCheck = '2027-01-05'`)
  updatePlant(db, id, input({ species: 'Testus palm' }), TODAY)
  expect(getPlant(db, id)?.nextCheck).toBe('2026-12-25')
})

it.each([
  [{ potCm: '8' }, '2026-12-27'], // 7 days after lastWatered
  [{ material: 'terracotta' }, '2026-12-27'],
  [{ drainage: false }, '2026-12-29'], // shorter only because learning starts over
] as const)('starts learning over after repotting (%o)', (change, nextCheck) => {
  saveProfile(db, fern, TODAY)
  const id = add()
  set(id, "learned = 1.5, wetStreak = 2, dryStreak = 1, lastWatered = '2026-12-20', nextCheck = '2027-01-03'")
  updatePlant(db, id, input(change as Partial<typeof values>), TODAY)
  expect(getPlant(db, id)).toMatchObject({ learned: 1, wetStreak: 0, dryStreak: 0, nextCheck })
})

it('never moves the next check later after an edit', () => {
  saveProfile(db, fern, TODAY)
  const id = add()
  set(id, "lastWatered = '2026-12-20', nextCheck = '2026-12-29'")
  updatePlant(db, id, input({ potCm: '40' }), TODAY)
  expect(getPlant(db, id)?.nextCheck).toBe('2026-12-29')
})

it('keeps what was learned on other edits', () => {
  saveProfile(db, fern, TODAY)
  const id = add()
  set(id, `${learnedState}, nextCheck = '2027-01-05', lastTopWatered = '2026-11-01'`)
  updatePlant(db, id, input({ name: 'Ferny', species: 'testus  fern' }), TODAY)
  expect(getPlant(db, id)).toMatchObject({
    name: 'Ferny',
    learned: 1.5,
    wetStreak: 2,
    dryStreak: 1,
    dryOn: TODAY,
    nextCheck: '2027-01-05',
    lastTopWatered: '2026-11-01',
  })
})

it('deletes a plant together with its history', () => {
  const id = add()
  db.prepare("INSERT INTO events (plant_id, date, kind) VALUES (?, '2026-12-24', 'dry')").run(id)
  deletePlant(db, id)
  expect(getPlant(db, id)).toBeNull()
  expect(db.prepare('SELECT count(*) FROM events').pluck().get()).toBe(0)
})

it('gives the last 50 events, newest first', () => {
  const id = add()
  const event = db.prepare("INSERT INTO events (plant_id, date, kind, ml) VALUES (?, '2026-12-24', 'watered', ?)")
  for (let ml = 1; ml <= 60; ml++) event.run(id, ml)
  const events = history(db, id)
  expect(events).toHaveLength(50)
  expect(events[0]).toEqual({ date: '2026-12-24', kind: 'watered', ml: 60 })
})

it('counts the feeding round of this month', () => {
  saveProfile(db, fern, TODAY) // fed from April to September, every month
  const [fed, , soon] = [add(), add(), add(), add({ species: 'Testus palm' })]
  set(fed, "lastFed = '2026-05-02'")
  set(soon, "lastFed = '2026-04-28'") // two weeks have passed before the month is over
  db.exec("UPDATE plants SET nextCheck = '2026-05-31' WHERE nextCheck IS NOT NULL")
  expect(feedingRound(db, '2026-05-03')).toEqual({ done: 1, total: 3 })
  set(soon, "nextCheck = '2026-06-01'")
  expect(feedingRound(db, '2026-05-03')).toEqual({ done: 1, total: 2 })
  expect(feedingRound(db, TODAY)).toEqual({ done: 0, total: 0 })
})

it('leaves a plant that skips this round out of the count', () => {
  saveProfile(db, { ...fern, feedDays: 60 }, TODAY)
  set(add(), "lastFed = '2026-04-10', nextCheck = '2026-05-04'")
  expect(feedingRound(db, '2026-05-03')).toEqual({ done: 0, total: 0 })
})

it('suggests each species name once', () => {
  saveProfile(db, fern, TODAY)
  add({ species: 'testus  fern' })
  add({ species: 'Testus palm' })
  expect(speciesNames(db)).toEqual(['Testus fern', 'Testus palm'])
})
