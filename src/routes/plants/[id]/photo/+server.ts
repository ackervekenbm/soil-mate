// Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
// SPDX-License-Identifier: AGPL-3.0-or-later

import { error } from '@sveltejs/kit'
import { getDb } from '#lib/server/db.ts'
import { photoVersion, readPhoto } from '#lib/server/photos.ts'
import { getPlant } from '#lib/server/plants.ts'
import type { RequestHandler } from './$types'

export const GET: RequestHandler = ({ params }) => {
  const db = getDb()
  const plant = getPlant(db, Number(params.id))
  const photo = plant?.hasPhoto ? readPhoto(db, plant.id) : null
  if (!plant || !photo) error(404, 'There is no photo.')
  return new Response(photo, {
    headers: {
      'content-type': 'image/jpeg',
      'x-content-type-options': 'nosniff',
      // Kept by the browser, but checked every time; SvelteKit answers 304 while the tag matches.
      'cache-control': 'private, no-cache',
      etag: `"${photoVersion(db, plant)}"`,
    },
  })
}
