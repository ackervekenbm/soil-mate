// Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
// SPDX-License-Identifier: AGPL-3.0-or-later

import { z } from 'zod'
import { addDays } from '../care/dates.ts'
import { speciesKey } from '../care/research.ts'
import { correctedCheck, feedDue } from '../care/schedule.ts'
import type { Plant } from '../care/types.ts'
import type { Db } from './db.ts'
import { removePhoto } from './photos.ts'
import { getProfile } from './species.ts'

const HISTORY_SIZE = 50
const POT_MIN_CM = 4
export const POT_MAX_CM = 80

const text = (error: string, max: number) => z.string().trim().min(1, { error }).max(max, { error })
/** A number as typed, with a decimal point or comma. */
const typed = (number: z.ZodNumber) =>
  z
    .string()
    .transform((value) => Number(value.trim().replace(',', '.')))
    .pipe(number)
const between = (min: number, max: number, error: string) =>
  typed(z.number({ error }).min(min, { error }).max(max, { error }))

const SPECIES = 'Fill in the species, in words, with at most 200 characters.'
const DRIP = 'Fill in how many ml the slow drip holds: a whole number from 10 to 2000.'

const plantSchema = z
  .object({
    name: text('Give your plant a name of at most 60 characters.', 60),
    species: text(SPECIES, 200).regex(/\p{L}/u, { error: SPECIES }),
    room: text('Fill in the room, with at most 60 characters.', 60),
    potCm: between(
      POT_MIN_CM,
      POT_MAX_CM,
      `Measure across the top of the pot: a number from ${POT_MIN_CM} to ${POT_MAX_CM} cm.`,
    ),
    material: z.enum(['plastic', 'glazed', 'terracotta'], { error: 'Choose what the pot is made of.' }),
    drainage: z.boolean(),
    light: z.enum(['low', 'medium', 'bright'], { error: 'Choose how much light the plant gets.' }),
    heightCm: between(1, 500, 'Give the height as a number from 1 to 500 cm, or leave it empty.').nullable(),
    method: z.enum(['top', 'saucer'], { error: 'Choose how you water it.' }),
    dripMl: typed(
      z.number({ error: DRIP }).int({ error: DRIP }).min(10, { error: DRIP }).max(2000, { error: DRIP }),
    ).nullable(),
  })
  .refine((plant) => plant.method !== 'saucer' || plant.drainage, {
    error:
      'Water can only soak up from the saucer through a hole in the bottom of the pot. This pot has none, so choose "from the top".',
    when: () => true, // or it would only show up after everything else is right
  })

export type PlantInput = z.infer<typeof plantSchema>

/** What the plant form shows: everything as typed. */
export function toValues(p: Plant | null) {
  return {
    name: p?.name ?? '',
    species: p?.species ?? '',
    room: p?.room ?? '',
    potCm: String(p?.potCm ?? ''),
    material: p?.material ?? 'plastic',
    drainage: p?.drainage ?? true,
    light: p?.light ?? 'medium',
    heightCm: String(p?.heightCm ?? ''),
    method: p?.method ?? 'top',
    drip: p ? p.dripMl !== null : false,
    dripMl: String(p?.dripMl ?? ''),
  }
}
export type PlantValues = Record<Exclude<keyof ReturnType<typeof toValues>, 'drainage' | 'drip'>, string> & {
  drainage: boolean
  drip: boolean
}

export function readValues(form: FormData): PlantValues {
  const field = (name: string) => String(form.get(name) ?? '')
  const amount = field('dripMl').trim()
  return {
    name: field('name'),
    species: field('species'),
    room: field('room'),
    potCm: field('potCm'),
    material: field('material'),
    drainage: form.has('drainage'),
    light: field('light'),
    heightCm: field('heightCm'),
    method: field('method'),
    // A typed amount counts as ticked. The saved one does not, so that unticking can remove a drip.
    drip: form.has('drip') || (amount !== '' && amount !== field('savedDripMl')),
    dripMl: field('dripMl'),
  }
}

/** The one check for adding and editing a plant. */
export function parsePlant({ drip, ...values }: PlantValues) {
  return plantSchema.safeParse({
    ...values,
    heightCm: values.heightCm.trim() ? values.heightCm : null,
    dripMl: drip ? values.dripMl : null,
  })
}

function toPlant(row: Record<string, unknown>): Plant {
  delete row.created_at
  return { ...row, drainage: !!row.drainage, boneDry: !!row.boneDry, hasPhoto: !!row.hasPhoto } as Plant
}

const select = (db: Db, rest: string, ...args: unknown[]) =>
  (db.prepare(`SELECT * FROM plants ${rest}`).all(...args) as Record<string, unknown>[]).map(toPlant)

export const listPlants = (db: Db) => select(db, 'ORDER BY room, name, id')
export const getPlant = (db: Db, id: number): Plant | null => select(db, 'WHERE id = ?', id)[0] ?? null
export const duePlants = (db: Db, today: string) => select(db, 'WHERE nextCheck <= ? ORDER BY room, name, id', today)

/** Writes the named fields of one plant. The names come from the code, never from a request. */
export function setPlant(db: Db, id: number, fields: Partial<Plant>): void {
  const names = Object.keys(fields)
  const values = Object.values(fields).map((value) => (typeof value === 'boolean' ? Number(value) : value))
  db.prepare(`UPDATE plants SET ${names.map((name) => `${name} = ?`).join(', ')} WHERE id = ?`).run(...values, id)
}

/** After this, no earlier answer about the plant can be undone. */
export function endUndo(db: Db, id: number): void {
  db.prepare('UPDATE events SET before = NULL WHERE plant_id = ?').run(id)
}

/** Adds a plant and returns its id. */
export function addPlant(db: Db, input: PlantInput, today: string): number {
  const { lastInsertRowid } = db
    .prepare(
      `INSERT INTO plants
         (name, species, room, potCm, material, drainage, light, heightCm, method, dripMl, lastTopWatered, nextCheck)
       VALUES
         (@name, @species, @room, @potCm, @material, @drainage, @light, @heightCm, @method, @dripMl, @today, @nextCheck)`,
    )
    .run({
      ...input,
      drainage: Number(input.drainage),
      today,
      nextCheck: getProfile(db, input.species) ? today : null,
    })
  return Number(lastInsertRowid)
}

export function updatePlant(db: Db, id: number, input: PlantInput, today: string): void {
  db.transaction(() => {
    const before = getPlant(db, id)
    if (!before) return
    // What was learned belongs to the species and the pot it was learned from.
    const repotted =
      before.potCm !== input.potCm || before.material !== input.material || before.drainage !== input.drainage
    const newSpecies = speciesKey(before.species) !== speciesKey(input.species)
    const relearn = repotted || newSpecies ? { learned: 1, wetStreak: 0, dryStreak: 0 } : {}
    const after = { ...before, ...input, ...relearn }
    const profile = getProfile(db, input.species)
    const oldProfile = getProfile(db, before.species)
    const restart = newSpecies
      ? {
          dryOn: null,
          boneDry: false,
          // Not again today for a plant that was just watered.
          nextCheck: !profile ? null : before.lastWatered === today ? addDays(today, 1) : today,
        }
      : { nextCheck: profile && oldProfile ? correctedCheck(before, oldProfile, after, profile, today) : before.nextCheck }
    setPlant(db, id, { ...input, ...relearn, ...restart })
    endUndo(db, id)
  })()
}

/** Its history and photo go with it. */
export function deletePlant(db: Db, id: number): void {
  // Only for a row that was there, so that no other id ever reaches the file system.
  if (db.prepare('DELETE FROM plants WHERE id = ?').run(id).changes) removePhoto(db, id)
}

export interface Event {
  date: string
  kind: 'dry' | 'boneDry' | 'stillWet' | 'watered' | 'fed'
  ml: number | null
}

export const history = (db: Db, id: number) =>
  db
    .prepare(`SELECT date, kind, ml FROM events WHERE plant_id = ? ORDER BY date DESC, id DESC LIMIT ${HISTORY_SIZE}`)
    .all(id) as Event[]

/** How far this month's feeding round is: a plant is in it if it was fed, or its next check this month brings food. */
export function feedingRound(db: Db, today: string): { done: number; total: number } {
  const [year, month] = today.split('-').map(Number)
  const lastDay = new Date(Date.UTC(year, month, 0)).toISOString().slice(0, 10)
  let done = 0
  let left = 0
  for (const plant of listPlants(db)) {
    const profile = getProfile(db, plant.species)
    if (!profile) continue
    if (plant.lastFed?.slice(0, 7) === today.slice(0, 7)) done++
    else if (plant.nextCheck! <= lastDay && feedDue(plant, profile, lastDay)) left++
  }
  return { done, total: done + left }
}

/** Species already in use, each once, to suggest on the plant form. */
export function speciesNames(db: Db): string[] {
  const names = db
    .prepare('SELECT name FROM species UNION ALL SELECT species FROM plants')
    .pluck()
    .all() as string[]
  const unique = new Map<string, string>()
  for (const name of names) if (!unique.has(speciesKey(name))) unique.set(speciesKey(name), name)
  return [...unique.values()].sort((a, b) => a.localeCompare(b))
}
