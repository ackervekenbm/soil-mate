// Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
// SPDX-License-Identifier: AGPL-3.0-or-later

import { describe, expect, it } from 'vitest'
import { addDays, dayName, daysBetween, today, whenDay } from '#lib/care/dates.ts'

describe('today', () => {
  it('is the date in the given time zone, not in UTC', () => {
    expect(today('Europe/Brussels', new Date('2026-06-30T22:30:00Z'))).toBe('2026-07-01')
    expect(today('UTC', new Date('2026-06-30T22:30:00Z'))).toBe('2026-06-30')
    expect(today('Europe/Brussels', new Date('2026-01-01T22:30:00Z'))).toBe('2026-01-01')
  })
})

describe('addDays', () => {
  it.each([
    ['2026-01-31', 1, '2026-02-01'],
    ['2026-12-31', 1, '2027-01-01'],
    ['2028-02-28', 1, '2028-02-29'],
    ['2026-03-28', 2, '2026-03-30'], // across the switch to summer time
    ['2026-03-01', -1, '2026-02-28'],
  ])('%s + %i is %s', (date, n, result) => {
    expect(addDays(date, n)).toBe(result)
  })
})

describe('daysBetween', () => {
  it.each([
    ['2026-07-01', '2026-07-01', 0],
    ['2026-12-31', '2027-01-01', 1],
    ['2026-03-28', '2026-03-30', 2], // across the switch to summer time
  ])('from %s to %s is %i', (from, to, days) => {
    expect(daysBetween(from, to)).toBe(days)
  })
})

describe('days in words', () => {
  it.each([
    ['2026-12-24', 'Thursday', 'today'],
    ['2026-12-25', 'Friday', 'tomorrow'],
    ['2026-12-23', 'Wednesday', 'yesterday'],
    ['2026-12-30', 'Wednesday', 'Wednesday'],
    ['2026-12-18', 'Friday', 'last Friday'],
    ['2026-12-31', 'Thursday 31 December', 'Thursday 31 December'],
    ['2026-12-17', 'Thursday 17 December', 'Thursday 17 December'],
    ['2025-12-24', 'Wednesday 24 December 2025', 'Wednesday 24 December 2025'],
  ])('%s is %s, or %s', (date, name, when) => {
    expect(dayName(date, '2026-12-24')).toBe(name)
    expect(whenDay(date, '2026-12-24')).toBe(when)
  })
})
