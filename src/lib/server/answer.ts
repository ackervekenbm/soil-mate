// Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
// SPDX-License-Identifier: AGPL-3.0-or-later

import { z } from 'zod'
import { addDays, dayName, daysBetween } from '../care/dates.ts'
import { intervalDays, nextCheckAfter, warning, waterMl, watering, type Watering } from '../care/schedule.ts'
import type { Plant, Profile } from '../care/types.ts'
import type { Db } from './db.ts'
import { endUndo, getPlant, POT_MAX_CM, setPlant, type Event } from './plants.ts'
import { getProfile } from './species.ts'

const ANSWERS = ['dry', 'boneDry', 'stillWet', 'later', 'watered', 'wateredThen'] as const
export type Answer = (typeof ANSWERS)[number]

const LEARNED_MIN = 0.5
const LEARNED_MAX = 2
const BONE_DRY_FACTOR = 0.85
const STILL_WET_FACTOR = 1.15
const RECHECK_SHARE = 0.25
const RECHECK_MIN_DAYS = 2
// A soil check is late when it is more than this past the day it was asked for, and early when it is this
// much before one interval has passed.
const LATE_SHARE = 0.25
const LATE_MIN_DAYS = 2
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

/** What a page shows about a plant on `today`: how to water it, or the day it was found dry and maybe watered. */
export function careView(db: Db, p: Plant, s: Profile, today: string) {
  const last = lastAnswer(db, p.id)
  return {
    watering: p.dryOn === today ? watering(p, s, today) : null,
    missed:
      p.dryOn !== null && p.dryOn < today
        ? {
            date: p.dryOn,
            day: dayName(p.dryOn, today),
            watering: watering(p, s, p.dryOn),
            undo: last?.given === p.dryOn ? last.id : null, // for a "dry" tapped by mistake
          }
        : null,
  }
}

/** Whether the soil is looked at so long after the asked day that how dry it is says nothing. */
function late(p: Plant, s: Profile, today: string): boolean {
  if (p.lastWatered === null) return false
  const planned = daysBetween(p.lastWatered, nextCheckAfter(p, s, p.lastWatered))
  const over = daysBetween(p.lastWatered, today) - planned
  return over >= LATE_MIN_DAYS && over > planned * LATE_SHARE
}

/** Whether the soil is looked at so soon after the last watering that finding it wet says nothing. */
function early(p: Plant, s: Profile, today: string): boolean {
  if (p.lastWatered === null) return false
  const days = intervalDays(p, s, today)
  // A check planned with the faster season's interval comes early by itself.
  if (intervalDays(p, s, p.lastWatered) < days) return true
  // So does one planned before the plant or its profile was corrected.
  const under = days - daysBetween(p.lastWatered, today)
  return under >= LATE_MIN_DAYS && under > days * LATE_SHARE
}

type Given =
  | { a: Exclude<Answer, 'watered' | 'wateredThen'> }
  | { a: 'watered' | 'wateredThen'; shown: Shown }

/** Applies one answer and returns what to tell the user. After "dry" the page itself shows the steps. */
function apply(db: Db, p: Plant, s: Profile, given: Given, today: string): string {
  const update = (fields: Partial<Plant>) => setPlant(db, p.id, fields)
  switch (given.a) {
    case 'dry':
    case 'boneDry': {
      const bone = given.a === 'boneDry'
      // Found dry before and not watered since: that find has taught its lesson already.
      const first = p.dryOn === null
      const tooLate = bone && first && late(p, s, today)
      const teaches = bone && first && !tooLate && p.lastWatered !== null
      update({
        dryOn: today,
        boneDry: bone,
        ...(first && !bone && { wetStreak: 0, dryStreak: 0 }),
        ...(first && bone && p.lastWatered !== null && { wetStreak: 0 }),
        ...(teaches && { dryStreak: p.dryStreak + 1, learned: learn(p, BONE_DRY_FACTOR) }),
      })
      log(db, p.id, today, given.a)
      return tooLate
        ? "It's been a while since the last watering I know of, so I won't change the schedule. That's fine."
        : teaches
          ? "Bone dry. I'll check a bit sooner next time."
          : bone
            ? 'Bone dry.'
            : 'Dry, so it gets water.'
    }
    case 'stillWet': {
      // Wet soil that was found dry days ago has been watered since, without "Watered" being tapped.
      const forgotten = p.dryOn !== null && p.dryOn < today ? p.dryOn : null
      const teaches = p.lastWatered !== null && !forgotten && !early(p, s, today)
      const learned = teaches ? learn(p, STILL_WET_FACTOR) : p.learned
      const days = intervalDays({ ...p, learned }, s, today)
      const recheck = addDays(today, Math.max(RECHECK_MIN_DAYS, Math.round(days * RECHECK_SHARE)))
      const latest = nextCheckAfter({ ...p, learned }, s, today)
      let nextCheck = recheck < latest ? recheck : latest
      // Asking sooner than one interval after that watering would only find it wet again.
      const due = forgotten && nextCheckAfter(p, s, forgotten)
      if (due && due > nextCheck) nextCheck = due
      update({ dryOn: null, nextCheck, ...(teaches && { learned, wetStreak: p.wetStreak + 1, dryStreak: 0 }) })
      log(db, p.id, today, given.a)
      return `Don't water it. I'll ask again on ${dayName(nextCheck, today)}.`
    }
    case 'later':
      update({ nextCheck: addDays(today, 1) })
      return "Okay, I'll ask again tomorrow."
    case 'watered':
    case 'wateredThen': {
      const { feed, top, ml } = given.shown
      const day = given.a === 'watered' ? today : p.dryOn!
      const nextCheck = nextCheckAfter(p, s, day)
      update({
        nextCheck,
        dryOn: null,
        lastWatered: day,
        ...(top && { lastTopWatered: day }),
        ...(feed && { lastFed: day }),
      })
      log(db, p.id, day, 'watered', ml)
      if (feed) log(db, p.id, day, 'fed')
      const done = day === today ? 'Watered.' : `Watered on ${dayName(day, today)}.`
      const next =
        nextCheck > today ? `I'll ask about the soil again on ${dayName(nextCheck, today)}.` : 'It is due for a check now.'
      return `${done} ${next}`
    }
  }
}

/** The plant's columns that an answer changes, and so what "Undo" puts back. */
const careOf = (p: Plant) => ({
  learned: p.learned,
  nextCheck: p.nextCheck,
  dryOn: p.dryOn,
  boneDry: p.boneDry,
  lastWatered: p.lastWatered,
  lastTopWatered: p.lastTopWatered,
  lastFed: p.lastFed,
  wetStreak: p.wetStreak,
  dryStreak: p.dryStreak,
})
type Before = ReturnType<typeof careOf> & { given: string }

/** The latest answer, by its event, and the day it was given. Null when it can't be undone. */
function lastAnswer(db: Db, plantId: number): { id: number; given: string } | null {
  const row = db
    .prepare('SELECT id, before FROM events WHERE plant_id = ? AND before IS NOT NULL ORDER BY id DESC LIMIT 1')
    .get(plantId) as { id: number; before: string } | undefined
  // The day it was given, not the event's date: "I watered it on Tuesday" can be said on Thursday.
  return row ? { id: row.id, given: (JSON.parse(row.before) as Before).given } : null
}

/** The event that names the answer "Undo" would take back: the latest one, if it was given today. */
export function undoable(db: Db, plantId: number, today: string): number | null {
  const last = lastAnswer(db, plantId)
  return last?.given === today ? last.id : null
}

/**
 * Puts the plant back as it was before that answer and deletes its events. Null when that can't be done:
 * only today's latest answer can be undone, or a "dry" for as long as the page asks about it.
 */
export function undo(db: Db, plantId: number, eventId: number, today: string): Plant | null {
  return db.transaction(() => {
    const last = lastAnswer(db, plantId)
    if (last?.id !== eventId) return null
    if (last.given !== today && last.given !== getPlant(db, plantId)?.dryOn) return null
    const json = db.prepare('SELECT before FROM events WHERE id = ?').pluck().get(eventId) as string
    const care = JSON.parse(json) as Partial<Before>
    delete care.given // not a column
    setPlant(db, plantId, care)
    db.prepare('DELETE FROM events WHERE plant_id = ? AND id >= ?').run(plantId, eventId)
    return getPlant(db, plantId)
  })()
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
  shown?: Shown, // needed for "watered" and "wateredThen"
  dryOn?: string, // the earlier day the page named, for "wateredThen"
): { plant: Plant; text: string; undo: number | null } | null {
  return db.transaction(() => {
    const plant = getPlant(db, plantId)
    const profile = plant && getProfile(db, plant.species)
    if (!plant || !profile || plant.nextCheck !== checkDate) return null
    let given: Given
    if (a === 'watered' || a === 'wateredThen') {
      if (!shown) return null
      // The next check can stay the same, so the date of the watering has to stop a second tap.
      if (a === 'watered' && plant.lastWatered === today) return null
      if (a === 'wateredThen' && (!dryOn || dryOn !== plant.dryOn || dryOn >= today)) return null
      given = { a, shown }
    } else {
      if (checkDate > today) return null // an early "still wet" would teach the wrong thing
      if (plant.dryOn === today && (a === 'dry' || a === 'boneDry')) return null
      given = { a }
    }

    endUndo(db, plantId)
    const last = db.prepare('SELECT coalesce(max(id), 0) FROM events').pluck().get() as number
    const said = apply(db, plant, profile, given, today)
    // "Later" logs nothing, and so can't be undone.
    const before: Before = { ...careOf(plant), given: today }
    db.prepare('UPDATE events SET before = ? WHERE id = (SELECT min(id) FROM events WHERE id > ?)').run(
      JSON.stringify(before),
      last,
    )
    const after = getPlant(db, plantId)!
    const text = [said, warning(after, profile)].filter(Boolean).join('\n')
    return { plant: after, text, undo: undoable(db, plantId, today) }
  })()
}

/** The `answer` form action of Today and the plant page, Undo included. */
export function answerForm(
  db: Db,
  form: FormData,
  today: string,
): { message: string; plantId: number; undo: number | null } {
  const plantId = Number(form.get('plantId'))
  // Not `fail`: an enhanced form only reloads the page's data after a success.
  const handled = { message: 'Already handled. Nothing was changed.', plantId, undo: null }
  if (form.get('answer') === 'undo') {
    const plant = undo(db, plantId, Number(form.get('eventId')), today)
    return plant ? { message: `${plant.name}: Undone.`, plantId, undo: null } : handled
  }
  const a = ANSWERS.find((known) => known === form.get('answer'))
  const shown = shownSchema.safeParse(Object.fromEntries(form)).data
  const result =
    a && answer(db, plantId, String(form.get('checkDate')), a, today, shown, String(form.get('dryOn') ?? ''))
  if (!result) return handled
  return { message: `${result.plant.name}: ${result.text}`, plantId, undo: result.undo }
}
