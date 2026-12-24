// Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
// SPDX-License-Identifier: AGPL-3.0-or-later

import { daysBetween } from './dates.ts'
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

function topSteps(p: Plant, ml: number, feed: boolean): string[] {
  const steps = [
    `About ${ml} ml of water, poured on the soil in two slow rounds.`,
    'Round 1: pour half, then wait a few minutes.',
    feed
      ? "Round 2: add plant food at half the label's dose to the rest, then pour it."
      : 'Round 2: pour the rest.',
    p.drainage
      ? 'After 15 minutes, empty the saucer.'
      : "If water stays on top, stop early, this pot can't drain.",
  ]
  if (p.method === 'saucer') steps.push('Watering from the top now and then rinses out built-up salts.')
  return steps
}

function saucerSteps(ml: number, feed: boolean): string[] {
  const food = feed ? ", with plant food at half the label's dose mixed into the water" : ''
  return [`About ${ml} ml into the saucer${food}.`, "Wait 30 minutes, then tip out what's left."]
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
  const dripShare = byHand ? 0 : drip
  const ml = roundTo10(total - dripShare)
  // A drip holding nearly all of it gets all of it: what is left is too little to pour.
  if (ml === 0 || dripShare >= total * DRIP_ONLY_SHARE) {
    const fill = Math.min(drip, total)
    return { steps: `Put about ${fill} ml in the slow drip.`, feed, top, ml: fill }
  }
  const steps = top ? topSteps(p, ml, feed) : saucerSteps(ml, feed)
  if (drip) {
    if (!byHand) steps.push(`Then fill the slow drip (${drip} ml).`)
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
    warnings.push('The soil keeps drying out early. Check it sooner, or move the plant to a bigger pot.')
  }
  if (p.dripMl && !s.dripOk) {
    warnings.push('This plant likes its soil to dry out, so leave the slow drip out.')
  }
  return warnings.join('\n') || null
}
