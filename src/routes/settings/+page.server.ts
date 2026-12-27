// Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
// SPDX-License-Identifier: AGPL-3.0-or-later

import { buildInfo } from '#lib/server/build.ts'
import { env } from '#lib/server/env.ts'
import { styleOf } from '#lib/styles.ts'
import type { Actions, PageServerLoad } from './$types'

// Only whether a key is there, never the key: anyone who can open the app sees this page.
export const load: PageServerLoad = ({ cookies }) => ({
  style: styleOf(cookies.get('style')).id,
  build: buildInfo(__BUILD_SHA__, __BUILD_TIME__, __REPO__),
  plantnet: !!env('PLANTNET_API_KEY', ''),
  telegramMissing: ['TELEGRAM_BOT_TOKEN', 'TELEGRAM_CHAT_ID'].filter((name) => !env(name, '')),
  reminderHour: Number(env('REMINDER_HOUR', '9')),
})

export const actions = {
  style: async ({ request, cookies, url }) => {
    const { id } = styleOf((await request.formData()).get('style'))
    // Over plain http (a home network) a secure cookie would be dropped.
    cookies.set('style', id, { path: '/', maxAge: 400 * 86_400, secure: url.protocol === 'https:' })
  },
} satisfies Actions
