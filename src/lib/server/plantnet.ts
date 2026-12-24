// Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
// SPDX-License-Identifier: AGPL-3.0-or-later

import { z } from 'zod'

// https://my.plantnet.org/doc/api/identify
const URL_ALL = 'https://my-api.plantnet.org/v2/identify/all'
const TIMEOUT_MS = 15_000
const COUNT = 3

export interface Suggestion {
  species: string
  commonName: string | null
  score: number // 0 to 1
}

/** Carries the status for our own reply. Never the request: its address holds the key. */
export class IdentifyError extends Error {
  status: number
  constructor(message: string, status: number) {
    super(message)
    this.status = status
  }
}

const answerSchema = z.object({
  results: z.array(
    z.object({
      score: z.number(),
      species: z.object({
        scientificNameWithoutAuthor: z.string(),
        commonNames: z.array(z.string()).nullish(),
      }),
    }),
  ),
})

/** Up to three species for photos of one plant, the likeliest first. */
export async function identify(images: Blob[], key: string, fetchFn: typeof fetch = fetch): Promise<Suggestion[]> {
  const unavailable = () => new IdentifyError('Identification is unavailable, type the name instead', 502)
  const body = new FormData()
  for (const [i, image] of images.entries()) {
    body.append('images', new Blob([image], { type: 'image/jpeg' }), `photo${i + 1}.jpg`)
  }
  const query = new URLSearchParams({ 'api-key': key, 'nb-results': String(COUNT), lang: 'en' })
  try {
    const response = await fetchFn(`${URL_ALL}?${query}`, {
      method: 'POST',
      body,
      signal: AbortSignal.timeout(TIMEOUT_MS),
    })
    if (response.status === 404) return [] // "Species not found", also for a photo with no plant in it
    // Only ever the status: the request's address holds the key.
    if (!response.ok) console.error('Pl@ntNet answered', response.status)
    if (response.status === 429) throw new IdentifyError('Daily identification limit reached', 429)
    if (!response.ok) throw unavailable()
    const { results } = answerSchema.parse(await response.json())
    return results.slice(0, COUNT).map(({ score, species }) => ({
      species: species.scientificNameWithoutAuthor,
      commonName: species.commonNames?.[0] ?? null,
      score,
    }))
  } catch (error) {
    if (error instanceof IdentifyError) throw error
    console.error('No usable answer from Pl@ntNet')
    throw unavailable()
  }
}
