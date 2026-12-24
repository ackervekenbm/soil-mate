// Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
// SPDX-License-Identifier: AGPL-3.0-or-later

import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, expect, it } from 'vitest'
import { fern } from '#lib/care/fern.fixture.ts'
import { instructions, watering } from '#lib/care/schedule.ts'
import type { Plant } from '#lib/care/types.ts'
import { answer, type Answer } from './answer.ts'
import { openDb, type Db } from './db.ts'
import { addPlant, duePlants, getPlant, history, parsePlant, toValues } from './plants.ts'
import { getProfile, saveProfile } from './species.ts'

const TODAY = '2026-12-24' // winter: the test fern is checked every 9 days and not fed
const MAY = '2026-05-10'

let dir: string
let db: Db
let id: number
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'soil-mate-'))
  db = openDb(dir)
  saveProfile(db, fern, TODAY)
  id = add()
})
afterEach(() => {
  db.close()
  rmSync(dir, { recursive: true, force: true })
})

function add(species = 'Testus fern') {
  const values = { ...toValues(null), name: 'Fred', species, room: 'Hall', potCm: '15' }
  return addPlant(db, parsePlant(values).data!, TODAY)
}
const set = (sql: string) => db.prepare(`UPDATE plants SET ${sql} WHERE id = ?`).run(id)
const plant = () => getPlant(db, id) as Plant
/** What a page opened on `date` shows, and posts with "Watered". */
const page = (date: string) => watering(plant(), getProfile(db, plant().species)!, date)
const give = (a: Answer, today = TODAY, shown = page(today)) => answer(db, id, plant().nextCheck!, a, today, shown)
const kinds = () => history(db, id).map((e) => [e.kind, e.ml])

it.each(['dry', 'boneDry', 'stillWet', 'later', 'watered'] as const)('refuses %s from an old page', (a) => {
  const before = plant()
  expect(answer(db, id, '2026-12-23', a, TODAY)).toBeNull()
  expect(plant()).toEqual(before)
  expect(kinds()).toEqual([])
})

it('refuses an unknown plant and one without a profile', () => {
  expect(answer(db, 999, TODAY, 'dry', TODAY)).toBeNull()
  const palm = add('Testus palm')
  db.prepare('UPDATE plants SET nextCheck = ? WHERE id = ?').run(TODAY, palm)
  expect(answer(db, palm, TODAY, 'watered', TODAY)).toBeNull()
  expect(getPlant(db, palm)?.lastWatered).toBeNull()
})

it.each(['dry', 'boneDry', 'stillWet', 'later'] as const)('refuses %s before the plant is due', (a) => {
  set("nextCheck = '2026-12-30'")
  const before = plant()
  expect(give(a)).toBeNull()
  expect(plant()).toEqual(before)
})

it('waits for water after dry, and says how to water', () => {
  set('wetStreak = 2, dryStreak = 1')
  const result = give('dry')
  expect(result?.text).toBe(instructions(plant(), fern, TODAY))
  expect(result?.plant).toEqual(plant())
  expect(plant()).toMatchObject({ awaitingWater: true, wetStreak: 0, dryStreak: 0, learned: 1, nextCheck: TODAY })
  expect(kinds()).toEqual([['dry', null]])
})

it('checks sooner after bone dry', () => {
  set('wetStreak = 2, dryStreak = 1')
  expect(give('boneDry')?.text).toContain('ml')
  expect(plant()).toMatchObject({ awaitingWater: true, wetStreak: 0, dryStreak: 2, learned: 0.85 })
  expect(kinds()).toEqual([['boneDry', null]])
})

it.each(['dry', 'boneDry'] as const)('counts only the first of two taps, then refuses %s', (second) => {
  give('boneDry')
  const before = plant()
  expect(give(second)).toBeNull()
  expect(plant()).toEqual(before)
  expect(kinds()).toHaveLength(1)
})

it('checks later after still wet', () => {
  set('dryStreak = 1, awaitingWater = 1')
  expect(give('stillWet')?.text).toMatch(/don't water/i)
  // round(9 days x 1.15) = 10, a quarter of that rounds to 3
  expect(plant()).toMatchObject({
    learned: 1.15,
    wetStreak: 1,
    dryStreak: 0,
    awaitingWater: false,
    nextCheck: '2026-12-27',
  })
  expect(kinds()).toEqual([['stillWet', null]])
})

it('waits at least two days after still wet', () => {
  set('potCm = 4')
  give('stillWet')
  expect(plant().nextCheck).toBe('2026-12-26')
})

it.each([
  ['stillWet', 1.9, 2],
  ['boneDry', 0.55, 0.5],
] as const)('keeps what %s teaches within 0.5 and 2', (a, from, to) => {
  set(`learned = ${from}`)
  give(a)
  expect(plant().learned).toBe(to)
})

it('asks again tomorrow after later, and learns nothing', () => {
  set('awaitingWater = 1, wetStreak = 1')
  const before = plant()
  expect(give('later')?.text).toMatch(/tomorrow/)
  expect(plant()).toEqual({ ...before, nextCheck: '2026-12-25' })
  expect(kinds()).toEqual([])
})

it('starts the next round after watered', () => {
  set("awaitingWater = 1, lastTopWatered = '2026-12-01'")
  give('watered')
  expect(plant()).toMatchObject({
    awaitingWater: false,
    lastWatered: TODAY,
    lastTopWatered: TODAY,
    lastFed: null,
    nextCheck: '2027-01-02',
  })
  expect(kinds()).toEqual([['watered', 420]])
})

it('keeps the date of the last top watering after a saucer watering', () => {
  set("method = 'saucer', lastTopWatered = '2026-12-01'")
  give('watered')
  expect(plant()).toMatchObject({ lastWatered: TODAY, lastTopWatered: '2026-12-01' })
})

it('takes watered before the check date, once a day', () => {
  set("nextCheck = '2027-01-02'")
  expect(give('watered')).not.toBeNull()
  // nextCheck is the same again, so only the date of the watering stops a second tap.
  expect(give('watered')).toBeNull()
  expect(kinds()).toHaveLength(1)
})

it('logs the feed when one was due', () => {
  set(`nextCheck = '${MAY}'`)
  give('watered', MAY)
  expect(plant().lastFed).toBe(MAY)
  expect(kinds()).toEqual([
    ['fed', null],
    ['watered', 420],
  ])
})

it('records what the page said, not what is due by the time of the tap', () => {
  saveProfile(db, { ...fern, feedFrom: 5 }, TODAY)
  set("nextCheck = '2026-04-30'")
  give('dry', '2026-04-30')
  const shown = page('2026-04-30') // still out of the feeding season
  give('watered', '2026-05-01', shown)
  expect(plant()).toMatchObject({ lastWatered: '2026-05-01', lastFed: null })
  expect(kinds().map(([kind]) => kind)).toEqual(['watered', 'dry'])
})

it('records no rinse that fell due after the page was opened', () => {
  set("method = 'saucer', lastTopWatered = '2026-08-27'")
  const shown = page('2026-12-24') // day 119
  expect(shown.steps).toMatch(/into the saucer/)
  set("nextCheck = '2026-12-24'")
  give('watered', '2026-12-25', shown)
  expect(plant().lastTopWatered).toBe('2026-08-27')
})

it('records what the page said when the profile was edited since', () => {
  set(`nextCheck = '${MAY}'`)
  const shown = page(MAY)
  saveProfile(db, { ...fern, feedFrom: 6 }, MAY)
  set("potCm = 30, method = 'saucer'")
  give('watered', MAY, shown)
  expect(plant()).toMatchObject({ lastFed: MAY, lastTopWatered: MAY })
  expect(history(db, id).map((e) => e.ml)).toEqual([null, 420])
})

it('refuses watered without what the page showed', () => {
  expect(answer(db, id, TODAY, 'watered', TODAY)).toBeNull()
  expect(plant().lastWatered).toBeNull()
})

it('logs what the steps ask for when only the slow drip is filled', () => {
  set('dripMl = 400')
  expect(page(TODAY).steps).toBe('Put about 400 ml in the slow drip.')
  give('watered')
  expect(kinds()).toEqual([['watered', 400]])
})

it('follows a plant over several days', () => {
  give('dry', TODAY)
  give('later', TODAY)
  expect(duePlants(db, TODAY)).toEqual([])
  expect(duePlants(db, '2026-12-25')).toMatchObject([{ id, awaitingWater: true }])
  expect(page('2026-12-25').steps).toContain('420 ml')
  expect(give('watered', '2026-12-25')).not.toBeNull()
  expect(duePlants(db, '2027-01-02')).toEqual([])
  expect(duePlants(db, '2027-01-03')).toMatchObject([{ id, awaitingWater: false }])
})

it('adds a reached warning to the text', () => {
  set('wetStreak = 2')
  expect(give('stillWet')?.text).toMatch(/keeps staying wet/)
})

it('does not carry the winter interval far into April', () => {
  saveProfile(db, { ...fern, summerDays: 5, winterDays: 40 }, TODAY)
  set("nextCheck = '2026-03-30'")
  give('watered', '2026-03-30')
  expect(plant().nextCheck).toBe('2026-04-06')
})
