// Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
// SPDX-License-Identifier: AGPL-3.0-or-later

import { addDays } from '../care/dates.ts'
import { speciesKey } from '../care/research.ts'
import { correctedCheck } from '../care/schedule.ts'
import type { Profile } from '../care/types.ts'
import type { Db } from './db.ts'
import { endUndo, listPlants, setPlant } from './plants.ts'

type Row = { name: string; profile: string }

// Matched here rather than in SQL, which cannot ignore repeated spaces.
function findRow(db: Db, species: string): Row | undefined {
  const key = speciesKey(species)
  return (db.prepare('SELECT name, profile FROM species').all() as Row[]).find((row) => speciesKey(row.name) === key)
}

export function getProfile(db: Db, species: string): Profile | null {
  const row = findRow(db, species)
  return row ? (JSON.parse(row.profile) as Profile) : null
}

/** Species that have a plant and no profile yet, spelled as the oldest plant has it. */
export function wantedSpecies(db: Db): string[] {
  const names = db.prepare('SELECT species FROM plants ORDER BY id').pluck().all() as string[]
  const wanted = new Map<string, string>()
  for (const name of names) if (!wanted.has(speciesKey(name))) wanted.set(speciesKey(name), name)
  for (const name of db.prepare('SELECT name FROM species').pluck().all() as string[]) wanted.delete(speciesKey(name))
  return [...wanted.values()]
}

/**
 * Stores a checked profile. Plants that were waiting for it are due `today`, or tomorrow if watered
 * today; a shorter interval brings the check of the others forward.
 */
export function saveProfile(db: Db, p: Profile, today: string): void {
  db.transaction(() => {
    const old = getProfile(db, p.species)
    const name = findRow(db, p.species)?.name ?? p.species
    db.prepare(
      'INSERT INTO species (name, profile) VALUES (?, ?) ON CONFLICT (name) DO UPDATE SET profile = excluded.profile',
    ).run(name, JSON.stringify({ ...p, species: name }))

    for (const plant of listPlants(db)) {
      if (speciesKey(plant.species) !== speciesKey(name)) continue
      const nextCheck =
        plant.nextCheck === null
          ? plant.lastWatered === today
            ? addDays(today, 1)
            : today
          : old
            ? correctedCheck(plant, old, plant, p, today)
            : plant.nextCheck
      setPlant(db, plant.id, { nextCheck })
      endUndo(db, plant.id)
    }
  })()
}
