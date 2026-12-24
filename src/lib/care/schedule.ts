// Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
// SPDX-License-Identifier: AGPL-3.0-or-later

import { addDays, daysBetween } from './dates.ts'
import type { Plant, Profile } from './types.ts'

const SUMMER_FROM = 4 // April
const SUMMER_TO = 9 // September
const REFERENCE_POT_CM = 15
const POT_FACTOR_MIN = 0.6
const POT_FACTOR_MAX = 1.6
const TERRACOTTA_FACTOR = 0.8
const LIGHT_FACTOR = { low: 1.3, medium: 1, bright: 0.85 }
const INTERVAL_MIN_DAYS = 2
const INTERVAL_MAX_DAYS = 90
const SOIL_SHARE_OF_CUBE = 0.8 // a pot holds less than a cylinder as tall as it is wide
const WATER_SHARE_DRAINED = 0.2
const WATER_SHARE_UNDRAINED = 0.1
const FEED_GAP_MIN_DAYS = 14
const TOP_FLUSH_DAYS = 120
const DRIP_ONLY_SHARE = 0.9
const WET_STREAK_WARN = 3
const DRY_STREAK_WARN = 2
const LARGE_ML = 1000 // from here on in litres, and more than a saucer holds at once

const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n))
const monthOf = (date: string) => Number(date.slice(5, 7))
const roundTo10 = (ml: number) => Math.round(ml / 10) * 10

/** Days until the next soil check. */
export function intervalDays(p: Plant, s: Profile, date: string): number {
  const month = monthOf(date)
  const base = month >= SUMMER_FROM && month <= SUMMER_TO ? s.summerDays : s.winterDays
  const pot = clamp(Math.sqrt(p.potCm / REFERENCE_POT_CM), POT_FACTOR_MIN, POT_FACTOR_MAX)
  const material = p.material === 'terracotta' ? TERRACOTTA_FACTOR : 1
  const days = Math.round(base * pot * material * LIGHT_FACTOR[p.light] * p.learned)
  return clamp(days, INTERVAL_MIN_DAYS, INTERVAL_MAX_DAYS)
}

/** The first day of the season after the one `date` is in. */
function nextSeason(date: string): string {
  const year = Number(date.slice(0, 4))
  const month = monthOf(date)
  const first = (y: number, m: number) => `${y}-${String(m).padStart(2, '0')}-01`
  if (month < SUMMER_FROM) return first(year, SUMMER_FROM)
  return month <= SUMMER_TO ? first(year, SUMMER_TO + 1) : first(year + 1, SUMMER_FROM)
}

/** When to check after `from`: one interval later, and never far into a new season on the old one's interval. */
export function nextCheckAfter(p: Plant, s: Profile, from: string): string {
  const next = addDays(from, intervalDays(p, s, from))
  const season = nextSeason(from)
  const cap = addDays(season, intervalDays(p, s, season))
  return next < cap ? next : cap
}

/**
 * The next check after a plant or its profile was corrected. A shorter interval brings it forward,
 * to today at the soonest (tomorrow when watered today). It never moves later.
 */
export function correctedCheck(old: Plant, oldProfile: Profile, p: Plant, s: Profile, today: string): string | null {
  const { nextCheck, lastWatered } = p
  if (nextCheck === null || lastWatered === null) return nextCheck
  const due = nextCheckAfter(p, s, lastWatered)
  // Not for any other edit: a check postponed by "still wet" or "later" stays.
  if (due >= nextCheckAfter(old, oldProfile, lastWatered)) return nextCheck
  const soonest = lastWatered === today ? addDays(today, 1) : today
  const to = due > soonest ? due : soonest
  return to < nextCheck ? to : nextCheck
}

/** An amount of water, as a page says it. */
export const amount = (ml: number) => (ml >= LARGE_ML ? `${(ml / 1000).toFixed(1)} litres` : `${ml} ml`)

/** Water for one watering, to the nearest 10 ml. */
export function waterMl(p: Pick<Plant, 'potCm' | 'drainage'>): number {
  const soil = (Math.PI / 4) * p.potCm ** 3 * SOIL_SHARE_OF_CUBE
  return Math.max(10, roundTo10(soil * (p.drainage ? WATER_SHARE_DRAINED : WATER_SHARE_UNDRAINED)))
}

export function feedDue(p: Plant, s: Profile, date: string): boolean {
  const month = monthOf(date)
  const inSeason =
    s.feedFrom <= s.feedTo ? month >= s.feedFrom && month <= s.feedTo : month >= s.feedFrom || month <= s.feedTo
  if (!inSeason) return false
  if (p.lastFed === null) return true
  const every = Math.max(1, Math.round(s.feedDays / 30))
  const months = (Number(date.slice(0, 4)) - Number(p.lastFed.slice(0, 4))) * 12 + month - monthOf(p.lastFed)
  return months >= every && daysBetween(p.lastFed, date) >= FEED_GAP_MIN_DAYS
}

/** Whether this watering goes on top of the soil. Saucer plants get one now and then to rinse out salts. */
export function useTop(p: Plant, date: string): boolean {
  return p.method === 'top' || p.lastTopWatered === null || daysBetween(p.lastTopWatered, date) >= TOP_FLUSH_DAYS
}

// `leftover`: what the soil does not take goes into the slow drip instead of being thrown away.
function topSteps(p: Plant, ml: number, feed: boolean, leftover: boolean): string[] {
  const steps = [
    `About ${amount(ml)} of water, poured on the soil in two slow rounds.`,
    'Round 1: pour half, then wait a few minutes.',
    feed
      ? "Round 2: add plant food at half the label's dose to the rest, then pour it."
      : 'Round 2: pour the rest.',
    p.drainage
      ? leftover
        ? 'After 15 minutes, pour what is in the saucer into the slow drip.'
        : 'After 15 minutes, empty the saucer.'
      : leftover
        ? 'If water stays on top, stop early and put the rest in the slow drip.'
        : "If water stays on top, stop early, this pot can't drain.",
  ]
  if (p.method === 'saucer') steps.push('Watering from the top now and then rinses out built-up salts.')
  return steps
}

function saucerSteps(ml: number, feed: boolean, leftover: boolean): string[] {
  const steps = feed
    ? [
        // Food goes onto soil that is wet already, never onto dry roots.
        `About ${amount(ml)} of water in all, into the saucer in two halves.`,
        'Pour half of it, plain, into the saucer and wait until it is soaked up.',
        "Mix plant food at half the label's dose into the other half and pour that in too.",
      ]
    : [`About ${amount(ml)} into the saucer.`]
  if (ml >= LARGE_ML) steps.push('That is more than a saucer holds at once: refill the saucer as the pot drinks.')
  steps.push(`Wait 30 minutes, then ${leftover ? "pour what's left into the slow drip" : "tip out what's left"}.`)
  return steps
}

/** What a page says about a watering, and so what "Watered" on that page records. */
export interface Watering {
  steps: string // one per line
  feed: boolean
  top: boolean
  ml: number // all the water the steps ask for, the slow drip's included
}

export function watering(p: Plant, s: Profile, date: string): Watering {
  const total = waterMl(p)
  const feed = feedDue(p, s, date)
  const top = useTop(p, date)
  const drip = s.dripOk ? (p.dripMl ?? 0) : 0
  // Food and a saucer plant's rinse both need all the water poured in by hand.
  const byHand = feed || (top && p.method === 'saucer')
  let dripShare = byHand ? 0 : drip
  let ml = roundTo10(total - dripShare)
  // A drip holding nearly all of it gets all of it: what is left is too little to pour.
  const dripOnly = ml === 0 || dripShare >= total * DRIP_ONLY_SHARE
  // But a drip is too slow for bone-dry soil: that gets the water by hand first.
  const soak = dripOnly && p.boneDry && p.dryOn === date
  if (soak) {
    dripShare = 0
    ml = total
  } else if (dripOnly) {
    const fill = Math.min(drip, total)
    return { steps: `Put about ${amount(fill)} in the slow drip.`, feed, top, ml: fill }
  }
  const steps = top ? topSteps(p, ml, feed, soak) : saucerSteps(ml, feed, soak)
  if (drip && !soak) {
    if (!byHand) steps.push(`Then fill the slow drip (${amount(drip)}).`)
    else if (feed) steps.push('Feeding day, so leave the slow drip empty this time.')
    else steps.push('For a good rinse, leave the slow drip empty this time.')
  }
  return { steps: steps.join('\n'), feed, top, ml: ml + dripShare }
}

/** How to water today, one step per line. */
export const instructions = (p: Plant, s: Profile, date: string) => watering(p, s, date).steps

export function warning(p: Plant, s: Profile): string | null {
  const warnings: string[] = []
  if (p.wetStreak >= WET_STREAK_WARN) {
    warnings.push(
      'The soil keeps staying wet. Check the drainage, whether the pot is too big, and whether the plant gets enough light.',
    )
  }
  if (p.dryStreak >= DRY_STREAK_WARN) {
    warnings.push(
      'The soil keeps drying out. Maybe you often look after the day I ask. If you look on time, move the plant to a bigger pot.',
    )
  }
  if (p.dripMl && !s.dripOk) {
    warnings.push('This plant likes its soil to dry out, so leave the slow drip out.')
  }
  return warnings.join('\n') || null
}
