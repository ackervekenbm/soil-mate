// Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
// SPDX-License-Identifier: AGPL-3.0-or-later

import { fail, redirect } from '@sveltejs/kit'
import { resolve } from '$app/paths'
import { problems } from '#lib/care/research.ts'
import { getDb } from '#lib/server/db.ts'
import { env, localToday } from '#lib/server/env.ts'
import { chosenPhoto, PHOTO_NOT_SAVED, trySavePhoto } from '#lib/server/photos.ts'
import { addPlant, deletePlant, getPlant, parsePlant, readValues, speciesNames, toValues } from '#lib/server/plants.ts'
import type { Actions, PageServerLoad } from './$types'

// The forms that added a plant, with what was in them, and its id: when the answer got lost and the form is
// sent again, that must not add a second one.
// shortcut: a restart in between, or a field corrected before sending again, still adds a second plant; store the
// keys, or have the user look in Plants first, if that ever matters.
const added = new Map<string, number>()

export const load: PageServerLoad = () => ({
  key: crypto.randomUUID(),
  values: toValues(null),
  species: speciesNames(getDb()),
  canIdentify: !!env('PLANTNET_API_KEY', ''),
})

export const actions = {
  default: async ({ request }) => {
    const form = await request.formData()
    const values = readValues(form)
    const key = String(form.get('key') ?? '').slice(0, 36)
    const result = parsePlant(values)
    const { photo, error } = await chosenPhoto(form)
    if (!result.success || error) {
      const errors = [...(result.success ? [] : problems(result.error)), ...(error ? [error] : [])]
      return fail(400, { values, errors, key })
    }
    const db = getDb()
    const sent = `${key} ${JSON.stringify(result.data)}`
    const before = key && added.get(sent)
    const plant = before && getPlant(db, before)
    if (plant) {
      if (photo && !plant.hasPhoto && !(await trySavePhoto(db, plant.id, photo))) {
        return fail(500, { values, errors: [PHOTO_NOT_SAVED], key })
      }
      redirect(303, resolve('/plants/[id]', { id: String(plant.id) }))
    }
    const id = addPlant(db, result.data, localToday())
    if (key) added.set(sent, id)
    if (photo && !(await trySavePhoto(db, id, photo))) {
      deletePlant(db, id)
      return fail(500, { values, errors: [PHOTO_NOT_SAVED], key })
    }
    redirect(303, resolve('/plants/[id]', { id: String(id) }))
  },
} satisfies Actions
