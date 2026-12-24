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

/** A day as people say it: the weekday, with the date from a week away and the year when far away. */
export function dayName(date: string, today: string): string {
  const away = Math.abs(daysBetween(date, today))
  const more = away < 7 ? {} : ({ day: 'numeric', month: 'long', ...(away > 300 && { year: 'numeric' }) } as const)
  const format = { weekday: 'long', ...more, timeZone: 'UTC' } as const
  return new Intl.DateTimeFormat('en-GB', format).format(new Date(date)).replace(',', '')
}

/** The same, with a word for the days next to today. Not for after "on". */
export function whenDay(date: string, today: string): string {
  const near: Record<number, string> = { [-1]: 'yesterday', 0: 'today', 1: 'tomorrow' }
  const days = daysBetween(today, date)
  return near[days] ?? (days < 0 && days > -7 ? 'last ' : '') + dayName(date, today)
}

export const MONTHS = 'January February March April May June July August September October November December'.split(' ')
