// Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
// SPDX-License-Identifier: AGPL-3.0-or-later

import { error, fail, redirect } from '@sveltejs/kit'
import { resolve } from '$app/paths'
import { problems } from '#lib/care/research.ts'
import { getDb } from '#lib/server/db.ts'
import { localToday } from '#lib/server/env.ts'
import { chosenPhoto, PHOTO_NOT_SAVED, trySavePhoto } from '#lib/server/photos.ts'
import { getPlant, parsePlant, readValues, speciesNames, toValues, updatePlant } from '#lib/server/plants.ts'
import type { Actions, PageServerLoad } from './$types'

function find(id: string) {
  const plant = getPlant(getDb(), Number(id))
  if (!plant) error(404, 'There is no such plant. It may have been deleted.')
  return plant
}

export const load: PageServerLoad = ({ params }) => {
  const plant = find(params.id)
  return { id: plant.id, name: plant.name, values: toValues(plant), species: speciesNames(getDb()) }
}

export const actions = {
  default: async ({ params, request }) => {
    const { id } = find(params.id)
    const form = await request.formData()
    const values = readValues(form)
    const result = parsePlant(values)
    const { photo, error: problem } = await chosenPhoto(form)
    if (!result.success || problem) {
      const errors = [...(result.success ? [] : problems(result.error)), ...(problem ? [problem] : [])]
      return fail(400, { values, errors })
    }
    if (photo && !(await trySavePhoto(getDb(), id, photo))) return fail(500, { values, errors: [PHOTO_NOT_SAVED] })
    updatePlant(getDb(), id, result.data, localToday())
    redirect(303, resolve('/plants/[id]', { id: String(id) }))
  },
} satisfies Actions
