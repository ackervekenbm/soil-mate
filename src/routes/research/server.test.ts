// Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
// SPDX-License-Identifier: AGPL-3.0-or-later

import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, expect, it, vi } from 'vitest'
import { fern } from '#lib/care/fern.fixture.ts'
import { getDb } from '#lib/server/db.ts'
import { getProfile } from '#lib/server/species.ts'
import { actions } from './+page.server.ts'

// In a hook: with every test filtered out, no afterAll would run to remove a folder made here.
let dir: string
beforeAll(() => {
  dir = mkdtempSync(join(tmpdir(), 'soil-mate-'))
  vi.stubEnv('DATA_DIR', dir)
})
beforeAll(() => {
  const add = getDb().prepare(
    `INSERT INTO plants (name, species, room, potCm, material, drainage, light, method)
     VALUES ('Fred', ?, 'Hall', 15, 'plastic', 1, 'medium', 'top')`,
  )
  add.run('Testus fern')
  add.run('Testus palm')
})
afterAll(() => {
  getDb().close()
  rmSync(dir, { recursive: true, force: true })
})

const palm = { ...fern, species: 'Testus palm' }
const errors = [{ species: 'Testus moss', message: 'This one is not in the answer.' }]
const carried = { others: JSON.stringify([palm]), errors: JSON.stringify(errors), text: 'the pasted reply' }

async function approve(profile: string) {
  const body = new FormData()
  for (const [name, value] of Object.entries({ profile, ...carried })) body.set(name, value)
  const request = new Request('http://localhost/research?/approve', { method: 'POST', body })
  return (await actions.approve({ request } as Parameters<typeof actions.approve>[0])) as Record<string, unknown>
}

it('saves a valid profile and keeps the rest of the screen', async () => {
  expect(await approve(JSON.stringify(fern))).toEqual({
    preview: [palm],
    errors,
    text: 'the pasted reply',
    saved: 'Testus fern',
  })
  expect(getProfile(getDb(), 'Testus fern')).toEqual(fern)
})

it('changes nothing when the same profile is approved again', async () => {
  const result = await approve(JSON.stringify({ ...fern, summerDays: 8 }))
  // Not a `fail`, so that the page also reloads the species still waiting.
  expect(result).toMatchObject({ preview: [palm], text: 'the pasted reply', errors: [...errors, { species: 'Testus fern' }] })
  expect(result).not.toHaveProperty('status')
  expect(getProfile(getDb(), 'Testus fern')?.summerDays).toBe(5)
})

it.each(['not json', JSON.stringify({ ...palm, summerDays: 1 })])('refuses the invalid profile %s', async (profile) => {
  const result = await approve(profile)
  expect(result).toMatchObject({ status: 400, data: { preview: [palm], text: 'the pasted reply' } })
  expect(result.data).toMatchObject({ errors: [...errors, { species: '' }] })
  expect(getProfile(getDb(), 'Testus palm')).toBeNull()
})
