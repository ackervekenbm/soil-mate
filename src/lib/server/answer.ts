// Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
// SPDX-License-Identifier: AGPL-3.0-or-later

import { z } from 'zod'
import { addDays, niceDate } from '../care/dates.ts'
import { instructions, intervalDays, nextCheckAfter, warning, waterMl, type Watering } from '../care/schedule.ts'
import type { Plant, Profile } from '../care/types.ts'
import type { Db } from './db.ts'
import { getPlant, POT_MAX_CM, setPlant, type Event } from './plants.ts'
import { getProfile } from './species.ts'

const ANSWERS = ['dry', 'boneDry', 'stillWet', 'later', 'watered'] as const
export type Answer = (typeof ANSWERS)[number]

const LEARNED_MIN = 0.5
const LEARNED_MAX = 2
const BONE_DRY_FACTOR = 0.85
const STILL_WET_FACTOR = 1.15
const RECHECK_SHARE = 0.25
const RECHECK_MIN_DAYS = 2
const ML_MIN = 10
// Rounding can put the slow drip and the rest a little over the whole amount.
const ML_MAX = waterMl({ potCm: POT_MAX_CM, drainage: true }) + 10

/** What the page showed, as its "Watered" button posts it. */
export type Shown = Pick<Watering, 'feed' | 'top' | 'ml'>

const flag = z.enum(['true', 'false']).transform((value) => value === 'true')
const shownSchema = z.object({
  feed: flag,
  top: flag,
  ml: z.string().regex(/^\d+$/).transform(Number).pipe(z.number().min(ML_MIN).max(ML_MAX)),
})

const learn = (p: Plant, factor: number) => Math.min(LEARNED_MAX, Math.max(LEARNED_MIN, p.learned * factor))

function log(db: Db, id: number, date: string, kind: Event['kind'], ml: number | null = null): void {
  db.prepare('INSERT INTO events (plant_id, date, kind, ml) VALUES (?, ?, ?, ?)').run(id, date, kind, ml)
}

type Given = { a: Exclude<Answer, 'watered'> } | { a: 'watered'; shown: Shown }

/** Applies one answer and returns what to tell the user. */
function apply(db: Db, p: Plant, s: Profile, given: Given, today: string): string {
  const update = (fields: Partial<Plant>) => setPlant(db, p.id, fields)
  switch (given.a) {
    case 'dry':
      update({ awaitingWater: true, wetStreak: 0, dryStreak: 0 })
      log(db, p.id, today, given.a)
      return instructions(p, s, today)
    case 'boneDry':
      update({ awaitingWater: true, wetStreak: 0, dryStreak: p.dryStreak + 1, learned: learn(p, BONE_DRY_FACTOR) })
      log(db, p.id, today, given.a)
      return instructions(p, s, today)
    case 'stillWet': {
      const learned = learn(p, STILL_WET_FACTOR)
      const days = intervalDays({ ...p, learned }, s, today)
      const recheck = addDays(today, Math.max(RECHECK_MIN_DAYS, Math.round(days * RECHECK_SHARE)))
      const latest = nextCheckAfter({ ...p, learned }, s, today)
      const nextCheck = recheck < latest ? recheck : latest
      update({ learned, wetStreak: p.wetStreak + 1, dryStreak: 0, awaitingWater: false, nextCheck })
      log(db, p.id, today, given.a)
      return `Don't water it. I'll ask again on ${niceDate(nextCheck)}.`
    }
    case 'later':
      update({ nextCheck: addDays(today, 1) })
      return "Okay, I'll ask again tomorrow."
    case 'watered': {
      const { feed, top, ml } = given.shown
      const nextCheck = nextCheckAfter(p, s, today)
      update({
        nextCheck,
        awaitingWater: false,
        lastWatered: today,
        ...(top && { lastTopWatered: today }),
        ...(feed && { lastFed: today }),
      })
      log(db, p.id, today, given.a, ml)
      if (feed) log(db, p.id, today, 'fed')
      return `Watered. I'll ask about the soil again on ${niceDate(nextCheck)}.`
    }
  }
}

/**
 * One answer about one plant, given on a page that showed `checkDate`. Null when it is out of date
 * (answered twice, or an old page) or the plant is unknown, and then nothing changes.
 */
export function answer(
  db: Db,
  plantId: number,
  checkDate: string,
  a: Answer,
  today: string,
  shown?: Shown, // needed for "watered"
): { plant: Plant; text: string } | null {
  return db.transaction(() => {
    const plant = getPlant(db, plantId)
    const profile = plant && getProfile(db, plant.species)
    if (!plant || !profile || plant.nextCheck !== checkDate) return null
    if (a === 'watered') {
      if (!shown) return null
      // The next check can stay the same, so the date of the watering has to stop a second tap.
      if (plant.lastWatered === today) return null
    } else if (checkDate > today) return null // an early "still wet" would teach the wrong thing
    if (plant.awaitingWater && (a === 'dry' || a === 'boneDry')) return null

    const text = apply(db, plant, profile, a === 'watered' ? { a, shown: shown! } : { a }, today)
    const after = getPlant(db, plantId)!
    return { plant: after, text: [text, warning(after, profile)].filter(Boolean).join('\n') }
  })()
}

/** The `answer` form action of Today and the plant page. */
export function answerForm(db: Db, form: FormData, today: string): { message: string | null } {
  const a = ANSWERS.find((known) => known === form.get('answer'))
  const shown = shownSchema.safeParse(Object.fromEntries(form)).data
  const result = a && answer(db, Number(form.get('plantId')), String(form.get('checkDate')), a, today, shown)
  // Not `fail`: an enhanced form only reloads the page's data after a success.
  if (!result) return { message: 'Already handled. Nothing was changed.' }
  // After "dry" the page itself shows how to water.
  return { message: a === 'dry' || a === 'boneDry' ? null : `${result.plant.name}: ${result.text}` }
}
