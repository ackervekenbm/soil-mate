// Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
// SPDX-License-Identifier: AGPL-3.0-or-later

import type { Handle, ServerInit } from '@sveltejs/kit/hooks'
import { getDb } from '#lib/server/db.ts'
import { startDigest } from '#lib/server/digest.ts'
import { env } from '#lib/server/env.ts'
import { isAllowedHost } from '#lib/server/guard.ts'
import { styleOf } from '#lib/styles.ts'

export const init: ServerInit = () => {
  const db = getDb()
  const stopDigest = startDigest(db)
  // adapter-node emits this on SIGTERM and SIGINT; closing folds the WAL back into the database file.
  process.on('sveltekit:shutdown', () => void stopDigest().then(() => db.close()))
}

export const handle: Handle = async ({ event, resolve }) => {
  const response = isAllowedHost(event.request.headers.get('host') ?? '', env('ORIGIN', ''))
    ? await resolve(event, {
        // In the page itself, so the chosen style is there from the first paint.
        transformPageChunk: ({ html }) => {
          const { id, ground } = styleOf(event.cookies.get('style'))
          return html.replace('%style%', id).replace('%ground-light%', ground[0]).replace('%ground-dark%', ground[1])
        },
      })
    : new Response('Unknown host name. Set ORIGIN to the address you open Soil Mate with.', { status: 403 })
  // No other site may show these pages in a frame and have its visitor tap buttons in them.
  response.headers.set('x-frame-options', 'DENY')
  return response
}
