// Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
// SPDX-License-Identifier: AGPL-3.0-or-later

import type { Handle, ServerInit } from '@sveltejs/kit/hooks'
import { getDb } from '#lib/server/db.ts'
import { env } from '#lib/server/env.ts'
import { isAllowedHost } from '#lib/server/guard.ts'

export const init: ServerInit = () => {
  const db = getDb()
  // adapter-node emits this on SIGTERM and SIGINT; closing folds the WAL back into the database file.
  process.on('sveltekit:shutdown', () => db.close())
}

export const handle: Handle = ({ event, resolve }) => {
  const host = event.request.headers.get('host') ?? ''
  const origin = env('ORIGIN', '')
  if (!isAllowedHost(host, origin)) {
    return new Response('Unknown host name. Set ORIGIN to the address you open Soil Mate with.', { status: 403 })
  }
  // SvelteKit refuses form posts from any address but ORIGIN, so send pages there.
  if (origin && event.request.method === 'GET' && event.url.pathname !== '/healthz') {
    const target = new URL(origin)
    // `event.url` is already built on ORIGIN; only the Host header says which address was opened.
    if (URL.parse(`${target.protocol}//${host}`)?.host !== target.host) {
      return new Response(null, {
        status: 302,
        headers: { location: target.origin + event.url.pathname + event.url.search },
      })
    }
  }
  return resolve(event)
}
