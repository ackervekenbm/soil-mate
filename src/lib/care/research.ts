// Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
// SPDX-License-Identifier: AGPL-3.0-or-later

import { z } from 'zod'
import type { Profile } from './types.ts'

const MAX_ANSWER_BYTES = 200_000
const MAX_ENTRIES = 100
const MAX_ARRAY_STARTS = 20 // bounds the search through a hostile paste
const NOT_FOUND = "Couldn't find the answer in this text, copy the whole reply"

const text = (label: string, max: number) => {
  const error = `${label} must be filled in, with at most ${max} characters.`
  return z.string({ error }).trim().min(1, { error }).max(max, { error })
}
const whole = (label: string, min: number, max: number) => {
  const error = `${label} must be a whole number from ${min} to ${max}.`
  return z.int({ error }).min(min, { error }).max(max, { error })
}
const signs = (label: string) => {
  const error = `${label} needs 1 to 10 signs, each at most 300 characters.`
  return z.array(text(label, 300), { error }).min(1, { error }).max(10, { error })
}

const SOURCES = 'Sources: give 2 to 8 different pages, each with a title and an address that starts with https://'
const source = z.object(
  {
    title: z.string({ error: SOURCES }).trim().min(1, { error: SOURCES }).max(200, { error: SOURCES }),
    url: z
      .string({ error: SOURCES })
      .max(500, { error: SOURCES })
      .refine((url) => url.startsWith('https://') && URL.canParse(url), { error: SOURCES }),
  },
  { error: SOURCES },
)

/** The one check for a profile, whether pasted, approved or typed in. */
export const profileSchema = z.object({
  // Not trimmed: the name stays as the plant has it.
  species: z.string().max(200).regex(/\S/),
  commonName: text('Common name', 100),
  check: text('Soil check question', 300),
  summerDays: whole('Days between checks in summer', 2, 90),
  winterDays: whole('Days between checks in winter', 2, 90),
  light: text('Light', 300),
  feedDays: whole('Days between feeds', 7, 365),
  feedFrom: whole('First feeding month', 1, 12),
  feedTo: whole('Last feeding month', 1, 12),
  dripOk: z.boolean({ error: 'Slow drip must be true or false.' }),
  tips: text('Tips', 1000),
  overwatered: signs('Signs of too much water'),
  underwatered: signs('Signs of too little water'),
  sources: z
    .array(source, { error: SOURCES })
    .min(2, { error: SOURCES })
    .max(8, { error: SOURCES })
    .refine((all) => new Set(all.map((s) => s.url)).size === all.length, { error: SOURCES }),
}) satisfies z.ZodType<Profile>

/** What is wrong, in words for the page. */
export const problems = (error: z.ZodError) => [...new Set(error.issues.map((issue) => issue.message))]

/** Species names match whatever their case and spacing. */
export const speciesKey = (name: string) => name.trim().replace(/\s+/g, ' ').toLowerCase()

/** The text of the array that opens at `start`, up to its closing bracket. */
function arrayAt(all: string, start: number): string | null {
  let depth = 0
  let inString = false
  for (let i = start; i < all.length; i++) {
    const c = all[i]
    if (inString) {
      if (c === '\\') i++
      else if (c === '"') inString = false
    } else if (c === '"') inString = true
    else if (c === '[') depth++
    else if (c === ']' && --depth === 0) return all.slice(start, i + 1)
  }
  return null
}

type Entry = { species?: unknown } | null

/** The first JSON array of species in a chat reply, whatever is around it. */
function findEntries(answer: string): Entry[] | null {
  const starts = [...answer.matchAll(/\[\s*\{/g)].slice(0, MAX_ARRAY_STARTS)
  for (const { index } of starts) {
    try {
      const found = JSON.parse(arrayAt(answer, index) ?? '') as Entry[]
      if (found.some((entry) => typeof entry?.species === 'string')) return found
    } catch {
      // Not JSON; try the next bracket.
    }
  }
  return null
}

export interface ResearchError {
  species: string // '' when the problem is with the whole text
  message: string
}

/** Checks a pasted reply against the species that were asked for, each on its own. */
export function parseAnswer(answer: string, wanted: string[]): { ok: Profile[]; errors: ResearchError[] } {
  const failed = (message: string) => ({ ok: [], errors: [{ species: '', message }] })
  if (new TextEncoder().encode(answer).length > MAX_ANSWER_BYTES) {
    return failed("This text is too long. Copy only the AI's reply to the request and paste that.")
  }
  const entries = findEntries(answer)
  if (!entries) return failed(NOT_FOUND)

  const asked = new Map(wanted.map((name) => [speciesKey(name), name]))
  const seen = new Set<string>()
  const ok: Profile[] = []
  const errors: ResearchError[] = []
  for (const entry of entries.slice(0, MAX_ENTRIES)) {
    const given = typeof entry?.species === 'string' ? entry.species.slice(0, 200) : ''
    const name = asked.get(speciesKey(given))
    if (name === undefined) {
      errors.push({
        species: given || 'An entry without a name',
        message:
          'Left out: this is not one you asked for. If it is one of yours, ask the AI to write the name exactly as in the request.',
      })
      continue
    }
    if (seen.has(name)) continue
    seen.add(name)
    const result = profileSchema.safeParse({ ...entry, species: name })
    if (result.success) ok.push(result.data)
    else {
      errors.push({
        species: name,
        message: `${problems(result.error).join(' ')} Ask the AI to fix this and paste its new reply.`,
      })
    }
  }
  for (const name of asked.values()) {
    if (!seen.has(name)) {
      errors.push({ species: name, message: 'This one is not in the answer. Ask the AI for it and paste its new reply.' })
    }
  }
  return { ok, errors }
}

const EXAMPLE: Profile = {
  species: 'Exampleplant fictus',
  commonName: 'Example plant',
  check: 'Is the top 3 cm of soil dry?',
  summerDays: 7,
  winterDays: 14,
  light: 'Bright, out of the midday sun.',
  feedDays: 30,
  feedFrom: 4,
  feedTo: 9,
  dripOk: true,
  tips: 'One or two short sentences that matter most for this plant.',
  overwatered: ['Yellow leaves', 'Soft brown stems'],
  underwatered: ['Drooping leaves', 'Crispy edges'],
  sources: [
    { title: 'Title of the first page', url: 'https://example.edu/first-page' },
    { title: 'Title of the second page', url: 'https://example.org/second-page' },
  ],
}

/** The request the user copies into an AI chat. */
export function researchPrompt(species: string[]): string {
  return `I look after houseplants at home and I am a beginner. I need a care profile for each of these species:

${species.map((name) => `- ${name}`).join('\n')}

How to research:
- Search the web. Do not answer from memory.
- Prefer pages from university extension services and botanical gardens. Use other sites only for what those do not cover.
- Open every page before you cite it. Cite only pages you have read, with their exact address. Give at least two different https:// pages per species, preferably from different organisations.
- Say how dry the soil should get before watering, not only how often to water.
- If the pages about a species do not describe the signs of too much or too little water, take them from a general watering page of the same kind and list that page too.
- Give values for a plant kept indoors in a temperate climate, with darker, cooler winters.
- Pages often give no exact number of days. Then estimate it from what they say about drying out and the seasons.

How to reply:
Reply with only a JSON array, one object per species, with no other text and no citation marks inside the values. Use plain words a beginner understands.
- species: the name exactly as written in my list
- commonName: the everyday name
- check: a short question I can answer with a finger or a look, where "yes" means the plant needs water now
- summerDays, winterDays: days between soil checks from April to September and from October to March, for a 15 cm pot in medium light (my app adjusts for other pots). Whole numbers from 2 to 90.
- light: where to put it, in one sentence
- feedDays: days between feeds while it is being fed, a whole number from 7 to 365
- feedFrom, feedTo: first and last month to feed, 1 to 12
- dripOk: true or false. A slow-drip bulb keeps the pot a little moist all the time. false if the whole pot should get dry or nearly dry between waterings, or the plant grows in bark instead of soil; true otherwise, also when only the top should dry.
- tips: at most three short sentences
- overwatered, underwatered: 1 to 10 short signs of too much and too little water
- sources: 2 to 8 objects with title and url

Example of the shape (the plant and pages are made up):

${JSON.stringify([EXAMPLE], null, 2)}
`
}
