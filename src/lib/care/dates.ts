// Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
// SPDX-License-Identifier: AGPL-3.0-or-later

/** The date in time zone `tz`, as YYYY-MM-DD. */
export function today(tz: string, now = new Date()): string {
  // en-CA writes dates as YYYY-MM-DD.
  return new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).format(now)
}

/** `date` (YYYY-MM-DD) plus `n` days. */
export function addDays(date: string, n: number): string {
  const d = new Date(`${date}T00:00:00Z`) // counted in UTC, which has no summer time
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}

/** Whole days from `from` to `to` (both YYYY-MM-DD). */
export function daysBetween(from: string, to: string): number {
  return (Date.parse(to) - Date.parse(from)) / 86_400_000 // date-only strings parse as UTC
}

/** `date` as people say it, such as "Thursday, 24 December 2026". */
export function niceDate(date: string): string {
  const format = { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' } as const
  return new Intl.DateTimeFormat('en-GB', format).format(new Date(date))
}

/** An earlier day as people say it: the weekday, with the date when it is a week ago or more. */
export function dayName(date: string, today: string): string {
  const more = daysBetween(date, today) < 7 ? {} : ({ day: 'numeric', month: 'long' } as const)
  const format = { weekday: 'long', ...more, timeZone: 'UTC' } as const
  return new Intl.DateTimeFormat('en-GB', format).format(new Date(date)).replace(',', '')
}
