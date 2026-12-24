// Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
// SPDX-License-Identifier: AGPL-3.0-or-later

import { fail, redirect } from '@sveltejs/kit'
import { resolve } from '$app/paths'
import { problems } from '#lib/care/research.ts'
import { getDb } from '#lib/server/db.ts'
import { localToday } from '#lib/server/env.ts'
import { addPlant, parsePlant, readValues, speciesNames, toValues } from '#lib/server/plants.ts'
import type { Actions, PageServerLoad } from './$types'

export const load: PageServerLoad = () => ({ values: toValues(null), species: speciesNames(getDb()) })

export const actions = {
  default: async ({ request }) => {
    const values = readValues(await request.formData())
    const result = parsePlant(values)
    if (!result.success) return fail(400, { values, errors: problems(result.error) })
    const id = addPlant(getDb(), result.data, localToday())
    redirect(303, resolve('/plants/[id]', { id: String(id) }))
  },
} satisfies Actions
