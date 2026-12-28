// Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
// SPDX-License-Identifier: AGPL-3.0-or-later

import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, expect, it } from 'vitest'
import { fern } from '#lib/care/fern.fixture.ts'
import { watering } from '#lib/care/schedule.ts'
import type { Plant } from '#lib/care/types.ts'
import { answer, careView, undo, undoable, type Answer } from './answer.ts'
import { openDb, type Db } from './db.ts'
import { addPlant, duePlants, getPlant, history, parsePlant, toValues, updatePlant } from './plants.ts'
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

it('waits for water after dry', () => {
  set('wetStreak = 2, dryStreak = 1')
  const result = give('dry')
  expect(result?.text).toBe('Dry, so it gets water.')
  expect(result?.plant).toEqual(plant())
  expect(plant()).toMatchObject({ dryOn: TODAY, boneDry: false, wetStreak: 0, dryStreak: 0, learned: 1, nextCheck: TODAY })
  expect(kinds()).toEqual([['dry', null]])
})

it('checks sooner after bone dry', () => {
  set("wetStreak = 2, dryStreak = 1, lastWatered = '2026-12-15'")
  expect(give('boneDry')?.text).toMatch(/check a bit sooner.*\n.*keeps drying out/)
  expect(plant()).toMatchObject({ dryOn: TODAY, boneDry: true, wetStreak: 0, dryStreak: 2, learned: 0.85 })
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
  set(`dryStreak = 1, dryOn = '${TODAY}', lastWatered = '2026-12-15'`)
  expect(give('stillWet')?.text).toMatch(/don't water/i)
  // round(9 days x 1.15) = 10, a quarter of that rounds to 3
  expect(plant()).toMatchObject({
    learned: 1.15,
    wetStreak: 1,
    dryStreak: 0,
    dryOn: null,
    nextCheck: '2026-12-27',
  })
  expect(kinds()).toEqual([['stillWet', null]])
})

it('learns nothing from soil still wet at a check planned before the species was corrected', () => {
  saveProfile(db, { ...fern, species: 'Testus palm', winterDays: 30 }, TODAY)
  set("lastWatered = '2026-12-22', nextCheck = '2026-12-31', dryStreak = 2")
  const values = { ...toValues(plant()), species: 'Testus palm' }
  updatePlant(db, id, parsePlant(values).data!, TODAY)
  expect(plant().nextCheck).toBe(TODAY)
  expect(give('stillWet')?.text).not.toMatch(/drying out/)
  expect(plant()).toMatchObject({ learned: 1, wetStreak: 0, dryStreak: 0, nextCheck: '2027-01-01' })
  give('stillWet', '2027-01-01')
  expect(plant()).toMatchObject({ learned: 1, wetStreak: 0, nextCheck: '2027-01-09' })
  give('stillWet', '2027-01-20') // day 29
  expect(plant()).toMatchObject({ learned: 1, wetStreak: 0 })
  // A real lesson again once the 30 days have passed.
  give('stillWet', '2027-01-28')
  expect(plant()).toMatchObject({ learned: 1.15, wetStreak: 1 })
})

it('keeps the bone dry count when still wet only shows a watering that was not tapped', () => {
  set("lastWatered = '2026-12-14', dryOn = '2026-12-23', dryStreak = 1")
  give('stillWet')
  expect(plant()).toMatchObject({ dryStreak: 1, wetStreak: 0, learned: 1 })
})

it('waits at least two days after still wet', () => {
  set('potCm = 4')
  give('stillWet')
  expect(plant().nextCheck).toBe('2026-12-26')
})

it.each([
  ['stillWet', 1.9, 2, '2026-12-07'],
  ['boneDry', 0.55, 0.5, '2026-12-19'],
] as const)('keeps what %s teaches within 0.5 and 2', (a, from, to, lastWatered) => {
  set(`learned = ${from}, lastWatered = '${lastWatered}'`)
  give(a)
  expect(plant().learned).toBe(to)
})

it('asks again tomorrow after later, and learns nothing', () => {
  set(`dryOn = '${TODAY}', wetStreak = 1`)
  const before = plant()
  expect(give('later')?.text).toMatch(/tomorrow/)
  expect(plant()).toEqual({ ...before, nextCheck: '2026-12-25' })
  expect(kinds()).toEqual([])
})

it('starts the next round after watered', () => {
  set(`dryOn = '${TODAY}', lastTopWatered = '2026-12-01'`)
  give('watered')
  expect(plant()).toMatchObject({
    dryOn: null,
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

it('asks the soil question again after later, without the steps', () => {
  give('dry')
  give('later')
  expect(duePlants(db, TODAY)).toEqual([])
  expect(careView(db, plant(), fern, '2026-12-25')).toMatchObject({ watering: null, missed: { date: TODAY } })
  expect(give('dry', '2026-12-25')).not.toBeNull()
  expect(give('watered', '2026-12-25')).not.toBeNull()
  expect(duePlants(db, '2027-01-02')).toEqual([])
  expect(duePlants(db, '2027-01-03')).toMatchObject([{ id, dryOn: null }])
})

it('shows the steps only on the day the soil was found dry', () => {
  give('dry')
  expect(careView(db, plant(), fern, TODAY)).toMatchObject({ watering: { ml: 420 }, missed: null })
  expect(careView(db, plant(), fern, '2026-12-27')).toMatchObject({
    watering: null,
    missed: { date: TODAY, day: 'Thursday' },
  })
  expect(careView(db, plant(), fern, '2027-01-02').missed?.day).toBe('Thursday 24 December')
})

it.each(['dry', 'boneDry'] as const)('learns nothing from a second find before any watering (%s)', (second) => {
  set("lastWatered = '2026-12-15'")
  give('boneDry')
  const { learned, dryStreak } = plant()
  expect(give(second, '2026-12-27')).not.toBeNull()
  expect(plant()).toMatchObject({ learned, dryStreak, dryOn: '2026-12-27', boneDry: second === 'boneDry' })
})

/** The "Yes, I watered it on …" button of a page opened on `date`. */
function watered(date: string) {
  const { missed } = careView(db, plant(), fern, date)
  return answer(db, id, plant().nextCheck!, 'wateredThen', date, missed!.watering, missed!.date)
}

it('records a watering on the day the soil was found dry', () => {
  set("lastTopWatered = '2026-12-01', nextCheck = '2026-05-10'")
  give('dry', MAY)
  expect(watered('2026-05-12')?.text).toMatch(/^Watered on Sunday.*again on Friday\.$/)
  expect(plant()).toMatchObject({
    dryOn: null,
    lastWatered: MAY,
    lastFed: MAY,
    lastTopWatered: MAY,
    nextCheck: '2026-05-15',
  })
  expect(history(db, id).map((e) => [e.date, e.kind])).toEqual([
    [MAY, 'fed'],
    [MAY, 'watered'],
    [MAY, 'dry'],
  ])
})

it('leaves the plant due when the next check after that day is past', () => {
  give('dry')
  expect(watered('2027-01-05')?.text).toMatch(/due for a check now/)
  expect(plant().nextCheck).toBe('2027-01-02')
  expect(duePlants(db, '2027-01-05')).toHaveLength(1)
})

it('refuses the earlier day on the day itself, from an old page, twice and without the steps', () => {
  expect(answer(db, id, TODAY, 'wateredThen', TODAY, page(TODAY), TODAY)).toBeNull()
  give('dry')
  const shown = page(TODAY)
  expect(answer(db, id, TODAY, 'wateredThen', TODAY, shown, TODAY)).toBeNull()
  expect(answer(db, id, TODAY, 'wateredThen', '2026-12-26', undefined, TODAY)).toBeNull()
  expect(answer(db, id, TODAY, 'wateredThen', '2026-12-27', shown, '2026-12-23')).toBeNull()
  expect(answer(db, id, TODAY, 'wateredThen', '2026-12-26', shown, TODAY)).not.toBeNull()
  expect(answer(db, id, plant().nextCheck!, 'wateredThen', '2026-12-26', shown, TODAY)).toBeNull()
  expect(kinds()).toHaveLength(2)
})

// The test fern is checked every 9 days in winter, so from 12 days on the check is late.
it.each([
  ['2026-12-13', 0.85, 1],
  ['2026-12-12', 1, 0],
] as const)('learns from bone dry only when it was not found late (watered %s)', (lastWatered, learned, dryStreak) => {
  set(`lastWatered = '${lastWatered}', wetStreak = 1`)
  const result = give('boneDry')!
  expect(plant()).toMatchObject({ learned, dryStreak, wetStreak: 0, dryOn: TODAY })
  if (dryStreak) expect(result.text).not.toMatch(/a while/)
  else expect(result.text).toMatch(/a while since the last watering I know of.*That's fine/)
})

it('does not call a day or two late on a short interval', () => {
  set("potCm = 4, lastWatered = '2026-12-18'") // every 5 days, found on day 6
  give('boneDry')
  expect(plant().dryStreak).toBe(1)
})

it.each(['stillWet', 'boneDry'] as const)('learns nothing from %s before the first known watering', (a) => {
  set('learned = 1.2, wetStreak = 1, dryStreak = 1')
  expect(give(a)).not.toBeNull()
  expect(plant()).toMatchObject({ learned: 1.2, wetStreak: 1, dryStreak: 1 })
})

it('learns nothing from still wet after it was found dry days ago, since it was watered then', () => {
  set("lastWatered = '2026-12-15'")
  give('dry')
  expect(give('stillWet', '2026-12-25')).not.toBeNull()
  expect(plant()).toMatchObject({ learned: 1, wetStreak: 0, dryOn: null })
})

it('waters bone dry soil by hand first, and leaves the slow drip what is over', () => {
  set("dripMl = 400, lastWatered = '2026-12-15'")
  give('boneDry')
  expect(page(TODAY)).toMatchObject({ ml: 420 })
  expect(page(TODAY).steps).toBe(
    'About 420 ml, in two slow rounds.\n' +
      'Round 1: pour half on the soil, then wait a few minutes.\n' +
      'Round 2: pour the rest.\n' +
      'After 15 minutes, pour what is in the saucer into the slow drip.',
  )
  set("method = 'saucer', lastTopWatered = '2026-12-01'")
  expect(page(TODAY).steps).toBe(
    "About 420 ml into the saucer.\nWait 30 minutes, then pour what's left into the slow drip.",
  )
  set("drainage = 0, method = 'top'")
  expect(page(TODAY).steps).toContain('stop early and put the rest in the slow drip')
  expect(page(TODAY).ml).toBe(210)
  expect(page('2026-12-25').steps).toBe('Put about 210 ml in the slow drip.')
})

it('adds a reached warning to the text', () => {
  set("wetStreak = 2, lastWatered = '2026-12-15'")
  expect(give('stillWet')?.text).toMatch(/keeps staying wet/)
})

it('does not carry the winter interval far into April', () => {
  saveProfile(db, { ...fern, summerDays: 5, winterDays: 40 }, TODAY)
  set("nextCheck = '2026-03-30'")
  give('watered', '2026-03-30')
  expect(plant().nextCheck).toBe('2026-04-06')
})

const TOMORROW = '2026-12-25'

it.each(['dry', 'boneDry', 'stillWet', 'watered'] as const)('takes back %s', (a) => {
  set("wetStreak = 1, dryStreak = 1, lastWatered = '2026-12-19', lastTopWatered = '2026-12-19'")
  const before = plant()
  const { undo: eventId } = give(a)!
  expect(plant()).not.toEqual(before)
  expect(undoable(db, id, TODAY)).toBe(eventId)
  expect(undo(db, id, eventId!, TODAY)).toEqual(before)
  expect(plant()).toEqual(before)
  expect(kinds()).toEqual([])
  expect(undo(db, id, eventId!, TODAY)).toBeNull()
  expect(undoable(db, id, TODAY)).toBeNull()
})

it('takes back only the latest answer, and only its events', () => {
  set(`nextCheck = '${MAY}'`)
  const first = give('dry', MAY)!.undo!
  const found = plant()
  const second = give('watered', MAY)!.undo!
  expect(undo(db, id, first, MAY)).toBeNull()
  expect(undo(db, id, second, MAY)).toEqual(found)
  expect(kinds()).toEqual([['dry', null]])
  // The one before it is not offered again.
  expect(undoable(db, id, MAY)).toBeNull()
})

it('takes back an answer given today about an earlier day, not one given yesterday', () => {
  give('dry')
  const found = plant()
  const { undo: eventId } = watered(TOMORROW)!
  expect(undoable(db, id, TOMORROW)).toBe(eventId)
  expect(undo(db, id, eventId!, TOMORROW)).toEqual(found)

  const late = watered(TOMORROW)!.undo!
  expect(undo(db, id, late, '2026-12-26')).toBeNull()
  expect(undoable(db, id, '2026-12-26')).toBeNull()
})

it('takes back a dry tapped by mistake on an earlier day, while the page still asks about it', () => {
  set("lastWatered = '2026-12-10'")
  const before = plant()
  give('boneDry')
  const eventId = careView(db, plant(), fern, TOMORROW).missed!.undo!
  expect(undoable(db, id, TOMORROW)).toBeNull()
  expect(undo(db, id, eventId, TOMORROW)).toEqual(before)
  give('stillWet', TOMORROW)
  expect(plant().nextCheck).toBe('2026-12-28') // a recheck soon, not an interval after a watering that never was
  expect(undo(db, id, eventId, TOMORROW)).toBeNull()

  give('dry', '2026-12-28')
  give('later', '2026-12-28')
  expect(careView(db, plant(), fern, '2026-12-29').missed!.undo).toBeNull()
})

it('keeps a double tap on an old Undo from taking back the answer given after it', () => {
  const first = give('dry')!.undo!
  undo(db, id, first, TODAY)
  give('dry')
  expect(undo(db, id, first, TODAY)).toBeNull()
  expect(kinds()).toHaveLength(1)
})

it('cannot take back another plant', () => {
  const other = add()
  const eventId = give('dry')!.undo!
  expect(undo(db, other, eventId, TODAY)).toBeNull()
  expect(kinds()).toHaveLength(1)
})

it('has no undo for later, and later ends the chance to undo', () => {
  give('dry')
  expect(give('later')!.undo).toBeNull()
  expect(undoable(db, id, TODAY)).toBeNull()
})

it.each([
  ['the plant', () => updatePlant(db, id, parsePlant(toValues(plant())).data!, TODAY)],
  ['the profile', () => saveProfile(db, fern, TODAY)],
])('ends the chance to undo when %s is edited', (_, edit) => {
  const eventId = give('dry')!.undo!
  edit()
  expect(undoable(db, id, TODAY)).toBeNull()
  expect(undo(db, id, eventId, TODAY)).toBeNull()
})

it('waits out the interval of a watering that was never tapped, when the soil is still wet', () => {
  set("potCm = 30, lastWatered = '2026-12-01'")
  give('dry')
  give('stillWet', TOMORROW)
  expect(plant().nextCheck).toBe('2027-01-06') // 13 days after the day it was found dry
})

it('learns nothing from still wet on a check planned with the faster season', () => {
  saveProfile(db, { ...fern, summerDays: 5, winterDays: 20 }, TODAY)
  set("nextCheck = '2026-10-04', lastWatered = '2026-09-29'")
  expect(give('stillWet', '2026-10-04')).not.toBeNull()
  expect(plant()).toMatchObject({ learned: 1, wetStreak: 0 })
})
