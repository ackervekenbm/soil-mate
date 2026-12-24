// Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
// SPDX-License-Identifier: AGPL-3.0-or-later

import { today } from '../care/dates.ts'

// An empty setting counts as unset.
export function env(name: string, fallback: string): string {
  return process.env[name] || fallback
}

/** Where the plants are. */
export const timeZone = () => env('TZ', 'Europe/Brussels')

/** Today's date where the plants are. */
export function localToday(): string {
  return today(timeZone())
}
