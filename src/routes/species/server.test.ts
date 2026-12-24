// Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
// SPDX-License-Identifier: AGPL-3.0-or-later

import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, expect, it, vi } from 'vitest'
import { fern } from '#lib/care/fern.fixture.ts'
import { getDb } from '#lib/server/db.ts'
import { getProfile, saveProfile } from '#lib/server/species.ts'
import { actions } from './[name]/+page.server.ts'

// In a hook: with every test filtered out, no afterAll would run to remove a folder made here.
let dir: string
beforeAll(() => {
  dir = mkdtempSync(join(tmpdir(), 'soil-mate-'))
  vi.stubEnv('DATA_DIR', dir)
  saveProfile(getDb(), fern, '2026-12-24')
})
afterAll(() => {
  getDb().close()
  rmSync(dir, { recursive: true, force: true })
})

async function save(fields: Record<string, string>, sources: { title: string; url: string }[]) {
  const body = new FormData()
  for (const [name, value] of Object.entries(fields)) body.set(name, value)
  for (const { title, url } of [...sources, { title: '', url: '' }]) {
    body.append('sourceTitle', title)
    body.append('sourceUrl', url)
  }
  const request = new Request('http://localhost/species', { method: 'POST', body })
  return actions.default({ request, params: { name: 'testus FERN' } } as never)
}

const fields = {
  commonName: 'Lacy fern',
  check: 'Is it dry?',
  summerDays: '4',
  winterDays: '11',
  light: 'Shade.',
  feedDays: '45',
  feedFrom: '3',
  feedTo: '10',
  tips: 'Mist it.',
  overwatered: 'Soft stems\n\n Yellow leaves ',
  underwatered: 'Curled leaves',
}

it('saves every field of a profile where it belongs', async () => {
  const sources = fern.sources.map(({ url }, i) => ({ title: `Page ${i}`, url }))
  expect(await save(fields, sources)).toEqual({ saved: true })
  const saved = {
    ...fields,
    species: 'Testus fern',
    summerDays: 4,
    winterDays: 11,
    feedDays: 45,
    feedFrom: 3,
    feedTo: 10,
    dripOk: false,
    overwatered: ['Soft stems', 'Yellow leaves'],
    underwatered: ['Curled leaves'],
    sources,
  }
  expect(getProfile(getDb(), 'Testus fern')).toEqual(saved)

  await save({ ...fields, dripOk: 'on' }, sources)
  expect(getProfile(getDb(), 'Testus fern')).toEqual({ ...saved, dripOk: true })
})

it('keeps what was typed, and the stored profile, when something is wrong', async () => {
  const before = getProfile(getDb(), 'Testus fern')
  const result = await save({ ...fields, summerDays: '1' }, fern.sources)
  expect(result).toMatchObject({ status: 400, data: { values: { summerDays: '1', commonName: 'Lacy fern' } } })
  expect(getProfile(getDb(), 'Testus fern')).toEqual(before)
})
