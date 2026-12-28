// Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
// SPDX-License-Identifier: AGPL-3.0-or-later

import { fail } from '@sveltejs/kit'
import { z } from 'zod'
import { parseAnswer, problems, profileSchema, researchPrompt, speciesKey } from '#lib/care/research.ts'
import { getDb } from '#lib/server/db.ts'
import { localToday } from '#lib/server/env.ts'
import { listPlants } from '#lib/server/plants.ts'
import { saveProfile, wantedSpecies } from '#lib/server/species.ts'
import type { Actions, PageServerLoad } from './$types'

export const load: PageServerLoad = () => {
  const db = getDb()
  const wanted = wantedSpecies(db)
  return { plants: listPlants(db).length, wanted, prompt: wanted.length ? researchPrompt(wanted) : '' }
}

/** A hidden JSON field, or null when it is not JSON. */
function fromJson(value: FormDataEntryValue | null): unknown {
  try {
    return JSON.parse(String(value))
  } catch {
    return null
  }
}

const shownErrors = z.array(z.object({ species: z.string(), message: z.string() }))

export const actions = {
  preview: async ({ request }) => {
    const text = String((await request.formData()).get('text') ?? '')
    const { ok, errors } = parseAnswer(text, wantedSpecies(getDb()))
    // The pasted text goes back into the box only when something in it needs another look.
    return { preview: ok, errors, text: errors.length ? text : '' }
  },

  // Nothing is kept on the server, so each form brings its profile and the rest of what is on screen.
  approve: async ({ request }) => {
    const form = await request.formData()
    const db = getDb()
    const profile = profileSchema.safeParse(fromJson(form.get('profile')))
    const others = z.array(profileSchema).safeParse(fromJson(form.get('others')))
    const wanted = new Set(wantedSpecies(db).map(speciesKey))
    const stillWaiting = (name: string) => wanted.has(speciesKey(name))
    const preview = (others.data ?? []).filter((p) => stillWaiting(p.species))
    const errors = shownErrors.safeParse(fromJson(form.get('errors'))).data ?? []
    const text = String(form.get('text') ?? '')

    if (!profile.success) {
      const message = `This profile could not be read: ${problems(profile.error).join(' ')} Paste the answer again.`
      return fail(400, { preview, errors: [...errors, { species: '', message }], text })
    }
    const { species } = profile.data
    if (!stillWaiting(species)) {
      // Not `fail`: the page's list of species is old too, and only a success reloads it.
      const message = 'Already saved, or no plant needs it any more. Nothing was changed.'
      return { preview, errors: [...errors, { species, message }], text }
    }
    saveProfile(db, profile.data, localToday())
    const rest = preview.filter((p) => speciesKey(p.species) !== speciesKey(species))
    return { preview: rest, errors, text, saved: species }
  },
} satisfies Actions
