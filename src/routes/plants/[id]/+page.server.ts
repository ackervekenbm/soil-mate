// Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
// SPDX-License-Identifier: AGPL-3.0-or-later

import { error, fail, redirect } from '@sveltejs/kit'
import { resolve } from '$app/paths'
import { warning, waterMl, watering } from '#lib/care/schedule.ts'
import { diagnose, SYMPTOMS, type Soil, type Symptom } from '#lib/care/symptoms.ts'
import { answerForm, careView, undoable } from '#lib/server/answer.ts'
import { getDb } from '#lib/server/db.ts'
import { localToday } from '#lib/server/env.ts'
import { chosenPhoto, PHOTO_NOT_SAVED, photoVersion, trySavePhoto } from '#lib/server/photos.ts'
import { deletePlant, getPlant, history } from '#lib/server/plants.ts'
import { getProfile } from '#lib/server/species.ts'
import type { Actions, PageServerLoad } from './$types'

/** The symptom check's answer, from the address. */
function check(query: URLSearchParams) {
  const symptom = query.get('symptom') ?? ''
  const soil = query.get('soil') ?? ''
  if (!Object.hasOwn(SYMPTOMS, symptom) || (soil !== 'wet' && soil !== 'dry')) return null
  return { symptom, soil, ...diagnose(symptom as Symptom, soil as Soil) }
}

export const load: PageServerLoad = ({ params, url }) => {
  const db = getDb()
  const today = localToday()
  const plant = getPlant(db, Number(params.id))
  if (!plant) error(404, 'There is no such plant. It may have been deleted.')
  const profile = getProfile(db, plant.species)
  return {
    plant,
    photo: photoVersion(db, plant),
    profile,
    due: plant.nextCheck !== null && plant.nextCheck <= today,
    wateredToday: plant.lastWatered === today,
    dryToday: plant.dryOn === today,
    undo: undoable(db, plant.id, today),
    missed: profile && careView(db, plant, profile, today).missed,
    amount: waterMl(plant),
    watering: profile && watering(plant, profile, today),
    warning: profile && warning(plant, profile),
    history: history(db, plant.id),
    diagnosis: check(url.searchParams),
  }
}

export const actions = {
  answer: async ({ request }) => answerForm(getDb(), await request.formData(), localToday()),
  photo: async ({ params, request }) => {
    const db = getDb()
    const plant = getPlant(db, Number(params.id))
    if (!plant) error(404, 'There is no such plant. It may have been deleted.')
    const { photo, error: problem } = await chosenPhoto(await request.formData())
    if (!photo || problem) return fail(400, { photoError: problem ?? 'Choose a photo first.' })
    if (!(await trySavePhoto(db, plant.id, photo))) return fail(500, { photoError: PHOTO_NOT_SAVED })
  },
  delete: ({ params }) => {
    deletePlant(getDb(), Number(params.id))
    redirect(303, resolve('/plants'))
  },
} satisfies Actions
