// Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
// SPDX-License-Identifier: AGPL-3.0-or-later

import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { isHttpError, isRedirect } from '@sveltejs/kit'
import { afterAll, beforeAll, expect, it, vi } from 'vitest'
import { fern } from '#lib/care/fern.fixture.ts'
import { getDb } from '#lib/server/db.ts'
import { localToday } from '#lib/server/env.ts'
import { getPlant } from '#lib/server/plants.ts'
import { saveProfile } from '#lib/server/species.ts'
import { actions as detail, load as show } from './[id]/+page.server.ts'
import { actions as edit } from './[id]/edit/+page.server.ts'
import { actions as add } from './new/+page.server.ts'

// In a hook: with every test filtered out, no afterAll would run to remove a folder made here.
let dir: string
beforeAll(() => {
  dir = mkdtempSync(join(tmpdir(), 'soil-mate-'))
  vi.stubEnv('DATA_DIR', dir)
})
afterAll(() => {
  getDb().close()
  rmSync(dir, { recursive: true, force: true })
})

function event(fields: Record<string, string>, id = '') {
  const body = new FormData()
  for (const [name, value] of Object.entries(fields)) body.set(name, value)
  const request = new Request('http://localhost/plants', { method: 'POST', body })
  // Only what these actions read.
  return { request, params: { id } } as never
}

const fields = {
  name: 'Fred',
  species: 'Testus fern',
  room: 'Hall',
  potCm: '15',
  material: 'plastic',
  drainage: 'on',
  light: 'medium',
  heightCm: '',
  method: 'top',
  dripMl: '',
}

async function redirect(action: () => unknown): Promise<string> {
  try {
    await action()
  } catch (thrown) {
    if (isRedirect(thrown)) return thrown.location
    throw thrown
  }
  throw new Error('no redirect')
}

const view = async (id: string, query = '') =>
  (await show({ params: { id }, url: new URL(`http://localhost/plants/${id}${query}`) } as never))!

it('keeps what was typed when something is wrong', async () => {
  const result = await add.default(event({ ...fields, potCm: 'huge', drip: 'on' }))
  expect(result).toMatchObject({ status: 400, data: { values: { name: 'Fred', potCm: 'huge', drip: true } } })
  expect((result as { data: { errors: string[] } }).data.errors).toHaveLength(2)
})

it('adds, shows, edits, answers and deletes a plant', async () => {
  const location = await redirect(() => add.default(event(fields)))
  const id = location.split('/').pop()!
  expect(location).toBe(`/plants/${id}`)
  expect(await view(id)).toMatchObject({ profile: null, due: false, watering: null, diagnosis: null })

  saveProfile(getDb(), fern, localToday())
  expect(await view(id, '?symptom=droopy&soil=wet')).toMatchObject({
    due: true,
    amount: 420,
    diagnosis: { cause: expect.stringMatching(/water/i) },
  })
  expect((await view(id, '?symptom=sad&soil=wet')).diagnosis).toBeNull()

  expect(await redirect(() => edit.default(event({ ...fields, name: 'Ferny' }, id)))).toBe(`/plants/${id}`)
  expect(await edit.default(event({ ...fields, name: '' }, id))).toMatchObject({ status: 400 })
  expect(getPlant(getDb(), Number(id))?.name).toBe('Ferny')

  const { feed, top, ml } = (await view(id)).watering!
  const shown = { feed: String(feed), top: String(top), ml: String(ml) }
  const watered = { plantId: id, checkDate: localToday(), answer: 'watered', ...shown }
  expect(await detail.answer(event(watered, id))).toMatchObject({ message: expect.stringMatching(/^Ferny: Watered/) })

  expect(await redirect(() => detail.delete(event({}, id)))).toBe('/plants')
  await expect(view(id)).rejects.toSatisfy((e) => isHttpError(e, 404))
})

it('adds a plant once when the answer got lost and the form is sent again', async () => {
  const send = (more: Record<string, string>) =>
    redirect(() => add.default(event({ ...fields, name: 'Twin', ...more })))
  const first = await send({ key: 'form-1' })
  expect(await send({ key: 'form-1' })).toBe(first)
  // The browser's Back button can bring the same form back, for the next plant.
  expect(await send({ key: 'form-1', name: 'Other twin' })).not.toBe(first)
  expect(await send({ key: 'form-2' })).not.toBe(first)
  // Deleted since: then it is a new plant.
  getDb().prepare('DELETE FROM plants WHERE id = ?').run(Number(first.split('/').at(-1)))
  expect(await send({ key: 'form-1' })).not.toBe(first)
})
