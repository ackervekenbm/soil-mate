// Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
// SPDX-License-Identifier: AGPL-3.0-or-later

/** What a species likes, from research. */
export interface Profile {
  species: string
  commonName: string
  check: string
  summerDays: number
  winterDays: number
  light: string
  feedDays: number
  feedFrom: number // month, 1-12
  feedTo: number // month, 1-12
  dripOk: boolean // false when the soil should dry out fully
  tips: string
  overwatered: string[]
  underwatered: string[]
  sources: { title: string; url: string }[]
}

/** One pot in the house. Dates are YYYY-MM-DD. */
export interface Plant {
  id: number
  name: string
  species: string
  room: string
  potCm: number
  material: 'plastic' | 'glazed' | 'terracotta'
  drainage: boolean
  light: 'low' | 'medium' | 'bright'
  heightCm: number | null
  method: 'top' | 'saucer'
  dripMl: number | null // null = no slow drip
  lastTopWatered: string | null
  learned: number
  nextCheck: string | null // null = needs research
  dryOn: string | null // found dry that day, and not watered since as far as the app knows
  boneDry: boolean // how dry it was on dryOn
  lastWatered: string | null
  lastFed: string | null
  wetStreak: number
  dryStreak: number
  hasPhoto: boolean
}
