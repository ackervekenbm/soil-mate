// Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
// SPDX-License-Identifier: AGPL-3.0-or-later

import { warning, watering } from '#lib/care/schedule.ts'
import { answerForm } from '#lib/server/answer.ts'
import { getDb } from '#lib/server/db.ts'
import { localToday } from '#lib/server/env.ts'
import { photoVersion } from '#lib/server/photos.ts'
import { duePlants, feedingRound, listPlants } from '#lib/server/plants.ts'
import { getProfile } from '#lib/server/species.ts'
import type { Actions, PageServerLoad } from './$types'

export const load: PageServerLoad = () => {
  const db = getDb()
  const today = localToday()
  const due = duePlants(db, today).map((plant) => {
    const profile = getProfile(db, plant.species)! // a plant with a check date has a profile
    return {
      plant,
      photo: photoVersion(db, plant),
      question: profile.check,
      wateredToday: plant.lastWatered === today,
      watering: plant.awaitingWater ? watering(plant, profile, today) : null,
      warning: warning(plant, profile),
    }
  })
  const plants = listPlants(db)
  const next = due.length
    ? undefined
    : plants.filter((p) => p.nextCheck !== null).sort((a, b) => a.nextCheck!.localeCompare(b.nextCheck!))[0]
  return {
    due,
    waiting: plants.filter((p) => p.nextCheck === null).length,
    plants: plants.length,
    next: next ? { name: next.name, date: next.nextCheck! } : null,
    round: feedingRound(db, today),
  }
}

export const actions = {
  answer: async ({ request }) => answerForm(getDb(), await request.formData(), localToday()),
} satisfies Actions
