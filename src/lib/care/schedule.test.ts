// Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
// SPDX-License-Identifier: AGPL-3.0-or-later

import { describe, expect, it } from 'vitest'
import { amount, feedDue, intervalDays, nextCheckAfter, useTop, warning, waterMl, watering } from '#lib/care/schedule.ts'
import type { Plant, Profile } from '#lib/care/types.ts'

const plant = (over: Partial<Plant> = {}): Plant => ({
  id: 1, name: 'Fernando', species: 'Testus plantus', room: 'Office', potCm: 15, material: 'plastic', drainage: true,
  light: 'medium', heightCm: null, method: 'top', dripMl: null, lastTopWatered: null, learned: 1, nextCheck: null,
  dryOn: null, boneDry: false, lastWatered: null, lastFed: null, wetStreak: 0, dryStreak: 0, hasPhoto: false, ...over,
})

const profile = (over: Partial<Profile> = {}): Profile => ({
  species: 'Testus plantus', commonName: 'Test plant', check: 'Top 2 cm dry', summerDays: 7, winterDays: 12,
  light: 'Bright, indirect', feedDays: 30, feedFrom: 4, feedTo: 9, dripOk: true, tips: '', overwatered: [],
  underwatered: [], sources: [], ...over,
})

const JULY = '2026-07-15' // inside the feeding months
const fed = { lastFed: '2026-07-01' } // so no food is due on JULY
const due = { lastFed: null }

describe('intervalDays', () => {
  it.each([
    ['2026-03-31', 12],
    ['2026-04-01', 7],
    ['2026-09-30', 7],
    ['2026-10-01', 12],
    ['2026-01-15', 12],
  ])('on %s is %i', (date, days) => {
    expect(intervalDays(plant(), profile(), date)).toBe(days)
  })

  it('is shorter in terracotta', () => {
    expect(intervalDays(plant({ material: 'terracotta' }), profile(), JULY)).toBe(6)
    expect(intervalDays(plant({ material: 'glazed' }), profile(), JULY)).toBe(7)
  })

  it('follows the light and what was learned', () => {
    const s = profile({ summerDays: 20 })
    expect(intervalDays(plant({ light: 'low' }), s, JULY)).toBe(26)
    expect(intervalDays(plant({ light: 'bright' }), s, JULY)).toBe(17)
    expect(intervalDays(plant({ learned: 1.5 }), s, JULY)).toBe(30)
  })

  it('limits the effect of the pot size to 0.6 - 1.6', () => {
    const s = profile({ summerDays: 20 })
    expect(intervalDays(plant({ potCm: 1 }), s, JULY)).toBe(12)
    expect(intervalDays(plant({ potCm: 100 }), s, JULY)).toBe(32)
    expect(intervalDays(plant({ potCm: 30 }), s, JULY)).toBe(28)
  })

  it('stays between 2 and 90 days', () => {
    expect(intervalDays(plant(), profile({ summerDays: 1 }), JULY)).toBe(2)
    expect(intervalDays(plant(), profile({ summerDays: 200 }), JULY)).toBe(90)
  })
})

describe('amount', () => {
  it.each([
    [990, '990 ml'],
    [1000, '1.0 litres'],
    [3390, '3.4 litres'],
  ])('writes %i ml as %s', (ml, words) => expect(amount(ml)).toBe(words))
})

describe('nextCheckAfter', () => {
  const s = profile({ summerDays: 10, winterDays: 40 })
  it.each([
    ['2026-07-01', '2026-07-11'],
    ['2026-03-30', '2026-04-11'], // not 9 May: April plus 10 days
    ['2026-03-01', '2026-04-10'], // 40 days ends before 11 April
    ['2026-12-20', '2027-01-29'],
  ])('after %s is %s', (from, next) => expect(nextCheckAfter(plant(), s, from)).toBe(next))

  it('is capped going into winter too', () => {
    const thirsty = profile({ summerDays: 30, winterDays: 3 })
    expect(nextCheckAfter(plant(), thirsty, '2026-09-20')).toBe('2026-10-04')
  })
})

describe('waterMl', () => {
  it('is less without a drainage hole', () => {
    expect(waterMl({ potCm: 15, drainage: true })).toBe(420)
    expect(waterMl({ potCm: 15, drainage: false })).toBe(210)
  })

  it.each([4, 4.3])('is never nothing, even for a %f cm pot', (potCm) => {
    expect(waterMl({ potCm, drainage: false })).toBe(10)
  })
})

describe('feedDue', () => {
  it.each([
    [null, 30, '2026-04-01', true],
    [null, 30, '2026-09-30', true],
    [null, 30, '2026-03-31', false],
    [null, 30, '2026-10-01', false],
    ['2026-04-03', 30, '2026-04-28', false],
    ['2026-04-03', 30, '2026-05-01', true],
    ['2026-04-30', 30, '2026-05-05', false],
    ['2026-04-30', 30, '2026-05-13', false],
    ['2026-04-30', 30, '2026-05-14', true],
    ['2026-04-03', 60, '2026-05-31', false],
    ['2026-04-03', 60, '2026-06-01', true],
    ['2026-04-03', 7, '2026-04-30', false], // never twice in one calendar month
    ['2025-09-03', 30, '2026-04-01', true],
  ])('last fed %s, every %i days, on %s: %s', (lastFed, feedDays, date, result) => {
    expect(feedDue(plant({ lastFed }), profile({ feedDays }), date)).toBe(result)
  })

  it.each([
    ['2026-10-31', false],
    ['2026-11-01', true],
    ['2026-12-31', true],
    ['2027-01-01', true],
    ['2027-02-28', true],
    ['2027-03-01', false],
  ])('with feeding months November to February, on %s: %s', (date, result) => {
    expect(feedDue(plant(), profile({ feedFrom: 11, feedTo: 2 }), date)).toBe(result)
  })

  it('counts months across the new year', () => {
    const s = profile({ feedFrom: 11, feedTo: 2 })
    expect(feedDue(plant({ lastFed: '2026-12-10' }), s, '2027-01-02')).toBe(true)
  })
})

describe('useTop', () => {
  it('is always true for a top-watered plant', () => {
    expect(useTop(plant({ lastTopWatered: JULY }), JULY)).toBe(true)
  })

  it('is true for a saucer plant every 120 days, or when never watered from the top', () => {
    const p = plant({ method: 'saucer', lastTopWatered: '2026-01-01' })
    expect(useTop(p, '2026-04-30')).toBe(false) // 119 days
    expect(useTop(p, '2026-05-01')).toBe(true) // 120 days
    expect(useTop(plant({ method: 'saucer' }), JULY)).toBe(true)
  })
})

describe('the steps of a watering', () => {
  const saucer = { method: 'saucer' as const, lastTopWatered: '2026-07-01' }
  const text = (over: Partial<Plant>) => watering(plant(over), profile(), JULY).steps

  it('from the top', () => {
    expect(text(fed)).toBe(
      'About 420 ml of water, poured on the soil in two slow rounds.\n' +
        'Round 1: pour half, then wait a few minutes.\n' +
        'Round 2: pour the rest.\n' +
        'After 15 minutes, empty the saucer.',
    )
  })

  it('from the top, without a drainage hole', () => {
    const t = text({ ...fed, drainage: false })
    expect(t).toContain('About 210 ml')
    expect(t).toContain("stop early, this pot can't drain")
    expect(t).not.toContain('saucer')
  })

  it('from the top, with food in the second round', () => {
    expect(text(due)).toContain("Round 2: add plant food at half the label's dose to the rest, then pour it.")
  })

  it('into the saucer', () => {
    expect(text({ ...saucer, ...fed })).toBe(
      "About 420 ml into the saucer.\nWait 30 minutes, then tip out what's left.",
    )
  })

  it('into the saucer, with the food onto soil that is wet already', () => {
    expect(text({ ...saucer, ...due })).toBe(
      'About 420 ml of water in all, into the saucer in two halves.\n' +
        'Pour half of it, plain, into the saucer and wait until it is soaked up.\n' +
        "Mix plant food at half the label's dose into the other half and pour that in too.\n" +
        "Wait 30 minutes, then tip out what's left.",
    )
  })

  it.each([{ ...fed }, { ...due }])('says to refill a saucer that a large amount does not fit in (%o)', (food) => {
    expect(text({ ...saucer, ...food, potCm: 30 })).toContain('refill the saucer as the pot drinks')
    expect(text({ ...saucer, ...food })).not.toContain('refill')
  })

  it('gives large amounts in litres', () => {
    expect(text({ ...fed, potCm: 30 })).toContain('About 3.4 litres of water')
    expect(text({ ...saucer, ...fed, potCm: 30 })).toContain('About 3.4 litres into the saucer')
    expect(text({ ...fed, potCm: 40, dripMl: 2000 })).toContain('fill the slow drip (2.0 litres)')
    expect(text({ ...fed, potCm: 22, dripMl: 2000 })).toBe('Put about 1.3 litres in the slow drip.')
  })

  it('from the top now and then for a saucer plant', () => {
    const t = text({ ...saucer, ...fed, lastTopWatered: null })
    expect(t).toContain('two slow rounds')
    expect(t).toContain('rinses out built-up salts')
  })

  it.each([{}, saucer])('splits the water with a slow drip', (method) => {
    const over = { ...method, ...fed, dripMl: 120 }
    const own = text({ ...over, dripMl: null }).replace('420', '300')
    expect(text(over)).toBe(`${own}\nThen fill the slow drip (120 ml).`)
  })

  it.each([420, 500])('puts everything in a slow drip of %i ml', (dripMl) => {
    expect(text({ ...fed, dripMl })).toBe('Put about 420 ml in the slow drip.')
    expect(text({ ...saucer, ...fed, dripMl })).toBe('Put about 420 ml in the slow drip.')
  })

  it.each([120, 420, 500])('rinses a saucer plant from the top, leaving a %i ml slow drip empty', (dripMl) => {
    const t = text({ ...saucer, ...fed, lastTopWatered: null, dripMl })
    expect(t).toContain('About 420 ml of water, poured on the soil')
    expect(t).toContain('rinses out built-up salts')
    expect(t).toContain('leave the slow drip empty this time')
    expect(t).not.toContain('fill the slow drip')
  })

  it('mentions the slow drip once when a rinse and food are both due', () => {
    const t = text({ ...saucer, ...due, lastTopWatered: null, dripMl: 120 })
    expect(t).toContain('rinses out built-up salts')
    expect(t).toContain("half the label's dose")
    expect(t.match(/slow drip/g)).toHaveLength(1)
  })

  it.each([
    ['top', fed, 120],
    ['top', fed, 500],
    ['top', due, 120],
    ['saucer', fed, 120],
    ['saucer', fed, 500],
    ['saucer', due, 120],
  ] as const)('never mentions the slow drip on a plant that wants to dry out (%s, %o, %i ml)', (method, food, dripMl) => {
    const over = { method, lastTopWatered: '2026-07-01', ...food }
    const s = profile({ dripOk: false })
    const t = watering(plant({ ...over, dripMl }), s, JULY).steps
    expect(t).toBe(watering(plant(over), s, JULY).steps)
    expect(t).toContain('About 420 ml')
  })

  it.each([
    [123, 300],
    [377, 40],
  ])('rounds what is left next to a %i ml slow drip to %i ml', (dripMl, ml) => {
    const t = text({ ...fed, dripMl })
    expect(t).toContain(`About ${ml} ml of water`)
    expect(t).toContain(`fill the slow drip (${dripMl} ml)`)
  })

  it.each([
    [378, 378],
    [415, 415],
    [500, 420],
  ])('uses only a %i ml slow drip that holds 90% or more, with %i ml', (dripMl, ml) => {
    expect(text({ ...fed, dripMl })).toBe(`Put about ${ml} ml in the slow drip.`)
  })

  it('never pours 0 ml next to a slow drip in a tiny pot', () => {
    expect(text({ ...fed, potCm: 4, drainage: false, dripMl: 8 })).toBe('Put about 8 ml in the slow drip.')
  })

  it('takes the slow drip out of the smaller amount without a drainage hole', () => {
    const t = text({ ...fed, drainage: false, dripMl: 120 })
    expect(t).toContain('About 90 ml')
    expect(t).toContain('fill the slow drip (120 ml)')
    expect(t).not.toContain('saucer')
  })

  it.each([120, 500])('leaves a %i ml slow drip empty when food is due', (dripMl) => {
    const t = text({ ...due, dripMl })
    expect(t).toContain('About 420 ml')
    expect(t).toContain("half the label's dose")
    expect(t).toContain('leave the slow drip empty this time')
    expect(t).not.toContain('fill the slow drip')
  })
})

describe('warning', () => {
  const wet = /drain.*pot.*light/
  const dry = /after the day I ask.*bigger pot/

  it('is null when all is well', () => {
    expect(warning(plant({ wetStreak: 2, dryStreak: 1, dripMl: 120 }), profile())).toBeNull()
    expect(warning(plant(), profile({ dripOk: false }))).toBeNull()
  })

  it.each([3, 4])('after %i wet checks', (wetStreak) => {
    expect(warning(plant({ wetStreak }), profile())).toMatch(wet)
  })

  it.each([2, 3])('after %i dry checks', (dryStreak) => {
    expect(warning(plant({ dryStreak }), profile())).toMatch(dry)
  })

  it('about a slow drip on a plant that wants to dry out, after any streak', () => {
    const s = profile({ dripOk: false })
    expect(warning(plant({ dripMl: 120 }), s)).toMatch(/dry out.*leave the slow drip out/)
    const both = warning(plant({ dripMl: 120, wetStreak: 3 }), s)!.split('\n')
    expect(both).toHaveLength(2)
    expect(both[0]).toMatch(wet)
    expect(both[1]).toMatch(/dry out/)
  })
})
