// Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
// SPDX-License-Identifier: AGPL-3.0-or-later

import { timeZone } from './env.ts'

/** Which build is running, for the Settings page. */
export function buildInfo(sha: string, time: string, repo: string) {
  const built = new Date(time)
  const format = { dateStyle: 'long', timeStyle: 'short', timeZone: timeZone() } as const
  return {
    sha, // 'dev' for a local build
    time: isNaN(+built) ? '' : new Intl.DateTimeFormat('en-GB', format).format(built),
    repo, // GitHub owner/name
  }
}
