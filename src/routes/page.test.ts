// Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
// SPDX-License-Identifier: AGPL-3.0-or-later

import { render } from 'svelte/server'
import { expect, it } from 'vitest'
import { fern } from '#lib/care/fern.fixture.ts'
import type { Plant } from '#lib/care/types.ts'
import Today from './+page.svelte'
import PlantPage from './plants/[id]/+page.svelte'

const plant: Plant = {
  id: 1,
  name: 'Fred',
  species: 'Testus fern',
  room: 'Hall',
  potCm: 15,
  material: 'plastic',
  drainage: true,
  light: 'medium',
  heightCm: null,
  method: 'top',
  dripMl: null,
  lastTopWatered: null,
  learned: 1,
  nextCheck: '2026-12-24',
  awaitingWater: true,
  lastWatered: null,
  lastFed: null,
  wetStreak: 0,
  dryStreak: 0,
  hasPhoto: false,
}
const watering = { steps: 'Pour it.', feed: false, top: true, ml: 420 }

const today = (data: object) => {
  const all = { due: [], waiting: 0, plants: 1, next: null, round: { done: 0, total: 0 }, ...data }
  return render(Today, { props: { data: all, form: null } as never }).body
}
const detail = (data: object, form: object | null = null) => {
  const all = { plant, profile: fern, due: true, wateredToday: false, amount: 420, watering, warning: null }
  return render(PlantPage, { props: { data: { ...all, history: [], diagnosis: null, ...data }, form } as never }).body
}
const due = { plant, question: fern.check, watering, warning: null }
const WATERED = 'value="watered"'

it('says on Today that the amount is a starting point, and posts what the steps say', () => {
  const body = today({ due: [due] })
  expect(body).toContain('starting point')
  expect(body).toMatch(/name="ml" value="420"/)
  expect(body).toMatch(/name="feed" value="false"/)
  expect(body).toMatch(/name="top" value="true"/)
})

it('offers no second watering on the day of one', () => {
  const watered = { ...plant, lastWatered: '2026-12-24' }
  const pages = [
    today({ due: [{ ...due, plant: watered, wateredToday: true }] }),
    detail({ plant: watered, wateredToday: true }),
  ]
  for (const body of pages) {
    expect(body).toContain('You watered it today')
    expect(body).not.toContain(WATERED)
  }
})

it('has nothing to say about checking when no plant has a check date', () => {
  expect(today({ waiting: 1 })).not.toContain('Nothing to check')
  expect(today({ next: { name: 'Fred', date: '2026-12-29' } })).toContain('Nothing to check')
})

it('asks about the soil before offering water to a plant that is not due', () => {
  expect(detail({ due: false })).toMatch(/Only if the soil is dry:[^<]*(<!--[^>]*-->)*Is the top 2 cm of soil dry\?/)
})

it('shows a warning once after an answer that repeats it', () => {
  const warning = 'The soil keeps staying wet.'
  const body = detail({ due: false, warning }, { message: `Fred: Don't water it.\n${warning}` })
  expect(body.split(warning)).toHaveLength(2)
})

it('keeps a status area in the page before there is an answer to announce', () => {
  for (const body of [today({}), detail({})]) expect(body).toMatch(/<div role="status">(<!--[^>]*-->)*<\/div>/)
})

it('puts the answer and the warning inside the anchor that the answer form jumps to', () => {
  const body = detail({ warning: 'It stays wet.' }, { message: 'Fred: Watered.' })
  const anchor = body.indexOf('id="plant-1"')
  expect(anchor).toBeGreaterThan(-1)
  expect(body.indexOf('Fred: Watered.')).toBeGreaterThan(anchor)
  expect(body.indexOf('It stays wet.')).toBeGreaterThan(anchor)
})

it('names the plant for each group of answer buttons', () => {
  expect(today({ due: [due] })).toMatch(/role="group"[^>]*aria-label="Fred"/)
})
