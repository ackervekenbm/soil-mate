// Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
// SPDX-License-Identifier: AGPL-3.0-or-later

// A year of answers from owners who are not perfect, against soil that dries at the profile's own
// pace: the care loop must keep asking, never say "water" unasked and not learn nonsense.
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, expect, it } from 'vitest'
import { addDays, daysBetween } from '#lib/care/dates.ts'
import { fern } from '#lib/care/fern.fixture.ts'
import { intervalDays } from '#lib/care/schedule.ts'
import type { Profile } from '#lib/care/types.ts'
import { answer, careView } from './answer.ts'
import { openDb, type Db } from './db.ts'
import { addPlant, getPlant, parsePlant, toValues } from './plants.ts'
import { saveProfile } from './species.ts'

const START = '2026-01-01'
const DAYS = 365
const WET_BELOW = 0.9 // share of the drying time: the soil check says "no" before this
const BONE_DRY_FROM = 1.4
const LATE_DAYS = 12

const species: Profile[] = [
  fern,
  { ...fern, species: 'Testus succulent', summerDays: 14, winterDays: 30, feedDays: 60, dripOk: false },
  { ...fern, species: 'Testus orchid', summerDays: 7, winterDays: 10 },
]
const owners = ['on time', 'always late', 'forgets Watered', 'just watered it'] as const

let dir: string
let db: Db
beforeAll(() => {
  dir = mkdtempSync(join(tmpdir(), 'soil-mate-'))
  db = openDb(dir)
  db.pragma('synchronous = OFF') // thousands of answers
  for (const profile of species) saveProfile(db, profile, START)
})
afterAll(() => {
  db.close()
  rmSync(dir, { recursive: true, force: true })
})

/** One plant for one year. */
function live(profile: Profile, potCm: number, owner: (typeof owners)[number]) {
  const values = { ...toValues(null), name: 'Sim', species: profile.species, room: 'Hall', potCm: String(potCm) }
  const id = addPlant(db, parsePlant(values).data!, START)
  const plant = () => getPlant(db, id)!
  // 0 just watered, 1 the day the soil check first says "clearly dry". Only one owner's new plant is freshly watered.
  let dried = owner === 'just watered it' ? 0 : 1
  let wetBeforeFirst = 0 // "still wet" while the app knows of no watering
  let asked = START // the last day the owner looked
  let finds = 0
  let longest = 0
  let lowest = 1
  let highest = 1
  let unasked = 0
  let waterings = 0
  let recovered = 0 // forgotten waterings recorded with "Yes, I watered it"

  for (let day = START, n = 0; n < DAYS; day = addDays(day, 1), n++) {
    // The drying time the profile promises for this pot, in this season.
    if (n) dried += 1 / intervalDays({ ...plant(), learned: 1 }, profile, day)
    const { nextCheck } = plant()
    // Before the owner has looked today, no page may say how to water.
    if (careView(db, plant(), profile, day).watering) unasked++
    if (nextCheck! > day) continue
    if (owner === 'always late' && daysBetween(nextCheck!, day) < LATE_DAYS) continue
    longest = Math.max(longest, daysBetween(asked, day))
    asked = day

    const { missed } = careView(db, plant(), profile, day)
    // Forgot to tap, but did water then. Every fourth time the question is answered instead.
    if (missed && ++finds % 4) {
      expect(answer(db, id, nextCheck!, 'wateredThen', day, missed.watering, missed.date)).not.toBeNull()
      recovered++
      continue // the soil was not looked at today; a next check in the past comes up tomorrow
    }
    if (dried < WET_BELOW) {
      if (plant().lastWatered === null) wetBeforeFirst++
      expect(answer(db, id, nextCheck!, 'stillWet', day)).not.toBeNull()
    } else {
      expect(answer(db, id, nextCheck!, dried < BONE_DRY_FROM ? 'dry' : 'boneDry', day)).not.toBeNull()
      const { watering } = careView(db, plant(), profile, day)
      dried = 0
      // The forgetful owner taps "Watered" one time in three.
      if (owner !== 'forgets Watered' || ++waterings % 3 === 0) {
        expect(answer(db, id, nextCheck!, 'watered', day, watering!)).not.toBeNull()
      }
    }
    lowest = Math.min(lowest, plant().learned)
    highest = Math.max(highest, plant().learned)
  }
  return { longest, lowest, highest, unasked, recovered, wetBeforeFirst }
}

const runs = species.flatMap((profile) =>
  [8, 30].flatMap((potCm) => owners.map((owner) => [profile.species, potCm, owner, profile] as const)),
)

it.each(runs)('keeps the %s in a %i cm pot right for a year, owner: %s', (_, potCm, owner, profile) => {
  // One commit per year instead of one per answer.
  const result = db.transaction(() => live(profile, potCm, owner))()
  expect(result.unasked).toBe(0)
  // The profile is right, so there is next to nothing to learn.
  expect(result.lowest).toBeGreaterThanOrEqual(0.85)
  expect(result.highest).toBeLessThanOrEqual(1.15)
  // No longer between two looks than the winter interval of this pot, plus however late the owner is.
  const slowest = Math.ceil(profile.winterDays * Math.sqrt(potCm / 15))
  expect(result.longest).toBeLessThanOrEqual(slowest + (owner === 'always late' ? LATE_DAYS : 0) + 2)
  if (owner === 'forgets Watered') expect(result.recovered).toBeGreaterThan(0)
  if (owner === 'just watered it') expect(result.wetBeforeFirst).toBeGreaterThan(0)
})
