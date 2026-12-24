// Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
// SPDX-License-Identifier: AGPL-3.0-or-later

import { json } from '@sveltejs/kit'
import { env } from '#lib/server/env.ts'
import { photoProblem } from '#lib/server/photos.ts'
import { identify, IdentifyError } from '#lib/server/plantnet.ts'
import type { RequestHandler } from './$types'

const refuse = (status: number, message: string) => json({ message }, { status })

export const POST: RequestHandler = async ({ request }) => {
  const key = env('PLANTNET_API_KEY', '')
  if (!key) return refuse(503, 'Identification needs a free Pl@ntNet key.')
  let images: FormDataEntryValue[]
  try {
    images = (await request.formData()).getAll('images')
  } catch {
    return refuse(400, 'Send 1 to 3 photos.')
  }
  if (images.length < 1 || images.length > 3 || !images.every((image) => image instanceof File)) {
    return refuse(400, 'Send 1 to 3 photos.')
  }
  for (const image of images) {
    const problem = await photoProblem(image)
    if (problem) return refuse(problem.status, problem.message)
  }
  try {
    return json({ suggestions: await identify(images, key) })
  } catch (error) {
    if (error instanceof IdentifyError) return refuse(error.status, error.message)
    throw error
  }
}
