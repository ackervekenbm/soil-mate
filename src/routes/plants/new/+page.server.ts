// Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
// SPDX-License-Identifier: AGPL-3.0-or-later

import { fail, redirect } from '@sveltejs/kit'
import { resolve } from '$app/paths'
import { problems } from '#lib/care/research.ts'
import { getDb } from '#lib/server/db.ts'
import { env, localToday } from '#lib/server/env.ts'
import { chosenPhoto, PHOTO_NOT_SAVED, trySavePhoto } from '#lib/server/photos.ts'
import { addPlant, deletePlant, parsePlant, readValues, speciesNames, toValues } from '#lib/server/plants.ts'
import type { Actions, PageServerLoad } from './$types'

export const load: PageServerLoad = () => ({
  values: toValues(null),
  species: speciesNames(getDb()),
  canIdentify: !!env('PLANTNET_API_KEY', ''),
})

export const actions = {
  default: async ({ request }) => {
    const form = await request.formData()
    const values = readValues(form)
    const result = parsePlant(values)
    const { photo, error } = await chosenPhoto(form)
    if (!result.success || error) {
      const errors = [...(result.success ? [] : problems(result.error)), ...(error ? [error] : [])]
      return fail(400, { values, errors })
    }
    const db = getDb()
    const id = addPlant(db, result.data, localToday())
    if (photo && !(await trySavePhoto(db, id, photo))) {
      deletePlant(db, id)
      return fail(500, { values, errors: [PHOTO_NOT_SAVED] })
    }
    redirect(303, resolve('/plants/[id]', { id: String(id) }))
  },
} satisfies Actions
