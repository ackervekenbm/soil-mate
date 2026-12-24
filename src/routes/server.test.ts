// Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
// SPDX-License-Identifier: AGPL-3.0-or-later

import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, expect, it, vi } from 'vitest'
import { fern } from '#lib/care/fern.fixture.ts'
import { localToday } from '#lib/server/env.ts'
import { getDb } from '#lib/server/db.ts'
import { addPlant, getPlant, parsePlant, toValues } from '#lib/server/plants.ts'
import { saveProfile } from '#lib/server/species.ts'
import { actions, load } from './+page.server.ts'

const dir = mkdtempSync(join(tmpdir(), 'soil-mate-'))
vi.stubEnv('DATA_DIR', dir)
afterAll(() => {
  getDb().close()
  rmSync(dir, { recursive: true, force: true })
})

const today = localToday()
const page = async () => (await load({} as Parameters<typeof load>[0]))!
const add = (name: string, species: string) =>
  addPlant(getDb(), parsePlant({ ...toValues(null), name, species, room: 'Hall', potCm: '15' }).data!, today)

async function answer(plantId: number, a: string, extra: Record<string, string> = {}) {
  const body = new FormData()
  for (const [name, value] of Object.entries({ plantId: String(plantId), checkDate: today, answer: a, ...extra })) {
    body.set(name, value)
  }
  const request = new Request('http://localhost/?/answer', { method: 'POST', body })
  return actions.answer({ request } as Parameters<typeof actions.answer>[0])
}

it('asks each due plant its question, takes the answers and then names the next one', async () => {
  saveProfile(getDb(), fern, today)
  const fred = add('Fred', 'Testus fern')
  add('Paula', 'Testus palm')
  expect(await page()).toMatchObject({
    due: [{ plant: { name: 'Fred' }, question: fern.check, watering: null }],
    waiting: 1,
    next: null,
    plants: 2,
  })

  expect(await answer(fred, 'dry')).toEqual({ message: null })
  const { steps, feed, top, ml } = (await page()).due[0].watering!
  expect(steps).toContain('ml')

  const shown = { feed: String(feed), top: String(top), ml: String(ml) }
  const handled = { message: 'Already handled. Nothing was changed.' }
  for (const wrong of [{}, { ...shown, feed: 'yes' }, { ...shown, ml: '9' }, { ...shown, ml: '12.5' }, { ...shown, ml: '999999' }]) {
    expect(await answer(fred, 'watered', wrong as Record<string, string>)).toEqual(handled)
  }
  expect(await answer(fred, 'watered', shown)).toEqual({ message: expect.stringMatching(/^Fred: Watered/) })
  const after = await page()
  expect(after.due).toEqual([])
  expect(after.next).toEqual({ name: 'Fred', date: getPlant(getDb(), fred)!.nextCheck })

  expect(await answer(fred, 'watered', shown)).toEqual(handled)
})

it.each([
  ['0', 'dry'],
  ['x', 'dry'],
  ['1', 'sold'],
])('changes nothing for plant %s and answer %s', async (id, a) => {
  expect(await answer(Number(id), a)).toEqual({ message: 'Already handled. Nothing was changed.' })
})
