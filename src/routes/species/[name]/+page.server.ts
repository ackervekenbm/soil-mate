// Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
// SPDX-License-Identifier: AGPL-3.0-or-later

import { error, fail } from '@sveltejs/kit'
import { problems, profileSchema, speciesKey } from '#lib/care/research.ts'
import type { Profile } from '#lib/care/types.ts'
import { getDb } from '#lib/server/db.ts'
import { localToday } from '#lib/server/env.ts'
import { getProfile, saveProfile, wantedSpecies } from '#lib/server/species.ts'
import type { Actions, PageServerLoad } from './$types'

/** The stored profile, or else the name a plant waits for. */
function find(name: string): { species: string; profile: Profile | null } {
  const profile = getProfile(getDb(), name)
  if (profile) return { species: profile.species, profile }
  const species = wantedSpecies(getDb()).find((wanted) => speciesKey(wanted) === speciesKey(name))
  if (species === undefined) error(404, `There is no plant or profile called ${name}.`)
  return { species, profile: null }
}

/** What the form shows: everything as typed. */
function toValues(p: Profile | null) {
  return {
    commonName: p?.commonName ?? '',
    check: p?.check ?? '',
    summerDays: String(p?.summerDays ?? ''),
    winterDays: String(p?.winterDays ?? ''),
    light: p?.light ?? '',
    feedDays: String(p?.feedDays ?? ''),
    feedFrom: String(p?.feedFrom ?? ''),
    feedTo: String(p?.feedTo ?? ''),
    dripOk: p?.dripOk ?? false,
    tips: p?.tips ?? '',
    overwatered: p?.overwatered.join('\n') ?? '',
    underwatered: p?.underwatered.join('\n') ?? '',
    sources: p?.sources ?? [],
  }
}

function readValues(form: FormData): ReturnType<typeof toValues> {
  const field = (name: string) => String(form.get(name) ?? '')
  const urls = form.getAll('sourceUrl').map(String)
  return {
    commonName: field('commonName'),
    check: field('check'),
    summerDays: field('summerDays'),
    winterDays: field('winterDays'),
    light: field('light'),
    feedDays: field('feedDays'),
    feedFrom: field('feedFrom'),
    feedTo: field('feedTo'),
    dripOk: form.has('dripOk'),
    tips: field('tips'),
    overwatered: field('overwatered'),
    underwatered: field('underwatered'),
    sources: form
      .getAll('sourceTitle')
      .map((title, i) => ({ title: String(title), url: (urls[i] ?? '').trim() }))
      .filter((source) => source.title.trim() || source.url),
  }
}

const lines = (value: string) =>
  value
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)

export const load: PageServerLoad = ({ params }) => {
  const { species, profile } = find(params.name)
  return { species, values: toValues(profile) }
}

export const actions: Actions = {
  default: async ({ params, request }) => {
    const { species } = find(params.name)
    const values = readValues(await request.formData())
    const result = profileSchema.safeParse({
      ...values,
      species,
      summerDays: Number(values.summerDays),
      winterDays: Number(values.winterDays),
      feedDays: Number(values.feedDays),
      feedFrom: Number(values.feedFrom),
      feedTo: Number(values.feedTo),
      overwatered: lines(values.overwatered),
      underwatered: lines(values.underwatered),
    })
    if (!result.success) return fail(400, { values, errors: problems(result.error) })
    saveProfile(getDb(), result.data, localToday())
    return { saved: true }
  },
}
