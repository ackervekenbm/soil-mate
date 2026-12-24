// Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
// SPDX-License-Identifier: AGPL-3.0-or-later

import { fail } from '@sveltejs/kit'
import { z } from 'zod'
import { parseAnswer, problems, profileSchema, researchPrompt, speciesKey } from '#lib/care/research.ts'
import { getDb } from '#lib/server/db.ts'
import { localToday } from '#lib/server/env.ts'
import { saveProfile, wantedSpecies } from '#lib/server/species.ts'
import type { Actions, PageServerLoad } from './$types'

export const load: PageServerLoad = () => {
  const wanted = wantedSpecies(getDb())
  return { wanted, prompt: wanted.length ? researchPrompt(wanted) : '' }
}

/** A hidden JSON field, or null when it is not JSON. */
function fromJson(value: FormDataEntryValue | null): unknown {
  try {
    return JSON.parse(String(value))
  } catch {
    return null
  }
}

export const actions: Actions = {
  preview: async ({ request }) => {
    const text = String((await request.formData()).get('text') ?? '')
    const { ok, errors } = parseAnswer(text, wantedSpecies(getDb()))
    // The pasted text goes back into the box only when something in it needs another look.
    return { preview: ok, errors, text: errors.length ? text : '' }
  },

  // Nothing is kept on the server, so each form brings its profile and the others still on screen.
  approve: async ({ request }) => {
    const form = await request.formData()
    const db = getDb()
    const profile = profileSchema.safeParse(fromJson(form.get('profile')))
    const others = z.array(profileSchema).safeParse(fromJson(form.get('others')))
    const wanted = new Set(wantedSpecies(db).map(speciesKey))
    const stillWaiting = (name: string) => wanted.has(speciesKey(name))
    const preview = (others.data ?? []).filter((p) => stillWaiting(p.species))

    if (!profile.success) {
      const message = `This profile could not be read: ${problems(profile.error).join(' ')} Paste the answer again.`
      return fail(400, { preview, errors: [{ species: '', message }], text: '' })
    }
    const { species } = profile.data
    if (!stillWaiting(species)) {
      const message = 'Already saved, or no plant needs it any more. Nothing was changed.'
      return fail(400, { preview, errors: [{ species, message }], text: '' })
    }
    saveProfile(db, profile.data, localToday())
    return { preview: preview.filter((p) => speciesKey(p.species) !== speciesKey(species)), saved: species }
  },
}
