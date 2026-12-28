// Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
// SPDX-License-Identifier: AGPL-3.0-or-later

import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { isHttpError, isRedirect } from '@sveltejs/kit'
import { afterAll, afterEach, beforeAll, expect, it, vi } from 'vitest'
import { getDb } from '#lib/server/db.ts'
import { getPlant, listPlants } from '#lib/server/plants.ts'
import { POST as identifyRoute } from '../identify/+server.ts'
import { actions as detail, load as show } from './[id]/+page.server.ts'
import { actions as edit } from './[id]/edit/+page.server.ts'
import { GET } from './[id]/photo/+server.ts'
import { load as list } from './+page.server.ts'
import { actions as add, load as addPage } from './new/+page.server.ts'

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
afterEach(() => {
  vi.stubEnv('PLANTNET_API_KEY', '')
  vi.unstubAllGlobals()
})

const fields = {
  name: 'Fred',
  species: 'Testus fern',
  room: 'Hall',
  potCm: '15',
  material: 'plastic',
  drainage: 'on',
  light: 'medium',
  method: 'top',
}
const jpeg = (last = 0, size = 8) => {
  const bytes = new Uint8Array(size)
  bytes.set([0xff, 0xd8, 0xff])
  bytes[size - 1] = last
  return new File([bytes], 'a.jpg', { type: 'image/jpeg' })
}
const text = () => new File(['not a photo'], 'a.jpg', { type: 'image/jpeg' })

function event(entries: [string, string | File][], id = '') {
  const body = new FormData()
  for (const [name, value] of entries) body.append(name, value)
  const request = new Request('http://localhost/plants', { method: 'POST', body })
  return { request, params: { id } } as never
}
const form = (photos: File[], changes: Record<string, string> = {}) =>
  [
    ...Object.entries({ ...fields, ...changes }),
    ...photos.map((photo) => ['photo', photo]),
  ] as [string, string | File][]

async function redirect(action: () => unknown): Promise<string> {
  try {
    await action()
  } catch (thrown) {
    if (isRedirect(thrown)) return thrown.location
    throw thrown
  }
  throw new Error('no redirect')
}
const view = async (id: string) =>
  (await show({ params: { id }, url: new URL(`http://localhost/plants/${id}`) } as never))!
const file = (id: string) => readFileSync(join(dir, 'photos', `${id}.jpg`))
const served = async (id: string) => GET({ params: { id } } as never)
const bytes = async (blob: Blob) => Buffer.from(await blob.arrayBuffer())

it('stores the first photo, serves it, replaces it and drops it with the plant', async () => {
  const id = (await redirect(() => add.default(event(form([jpeg(1), jpeg(2)]))))).split('/').pop()!
  expect(file(id)).toEqual(await bytes(jpeg(1)))
  const first = (await view(id)).photo
  expect(first).not.toBeNull()
  expect((await list({} as never))!.plants[0].photo).toBe(first)

  const response = await served(id)
  expect(response.headers.get('content-type')).toBe('image/jpeg')
  expect(response.headers.get('x-content-type-options')).toBe('nosniff')
  expect(response.headers.get('cache-control')).toBe('private, no-cache')
  const etag = response.headers.get('etag')
  expect(Buffer.from(await response.arrayBuffer())).toEqual(await bytes(jpeg(1)))

  await redirect(() => edit.default(event(form([jpeg(4, 10)]), id)))
  expect((await served(id)).headers.get('etag')).not.toBe(etag)
  expect(file(id)).toEqual(await bytes(jpeg(4, 10)))
  // Saving without choosing a photo keeps the one there is.
  await redirect(() => edit.default(event(form([new File([], '')]), id)))
  expect(file(id)).toEqual(await bytes(jpeg(4, 10)))

  rmSync(join(dir, 'photos', `${id}.jpg`))
  await expect(served(id)).rejects.toSatisfy((e) => isHttpError(e, 404))
  expect((await view(id)).photo).toBeNull()

  await redirect(() => detail.delete(event([], id)))
  await expect(served(id)).rejects.toSatisfy((e) => isHttpError(e, 404))
})

it('stores a photo that was added to the form before it was sent again', async () => {
  const send = (photos: File[]) => redirect(() => add.default(event(form(photos, { key: 'form-1' }))))
  const first = await send([])
  expect(await send([jpeg(7)])).toBe(first)
  const id = first.split('/').pop()!
  expect(file(id)).toEqual(await bytes(jpeg(7)))
  await send([jpeg(8)]) // never over a photo that is there
  expect(file(id)).toEqual(await bytes(jpeg(7)))
  await redirect(() => detail.delete(event([], id)))
})

it.each([
  ['not a JPEG', text()],
  ['over 3 MB', jpeg(0, 3 * 1024 * 1024 + 1)],
])('refuses a photo that is %s, keeps what was typed and adds nothing', async (_, photo) => {
  const result = await add.default(event(form([photo], { name: 'Kept' })))
  expect(result).toMatchObject({ status: 400, data: { values: { name: 'Kept' } } })
  expect((result as { data: { errors: string[] } }).data.errors).toEqual([expect.stringMatching(/photo/i)])
  expect(listPlants(getDb())).toEqual([])
})

it('changes nothing for a refused photo on an existing plant', async () => {
  const id = (await redirect(() => add.default(event(form([]))))).split('/').pop()!
  expect(await edit.default(event(form([text()], { name: 'Other' }), id))).toMatchObject({ status: 400 })
  expect(getPlant(getDb(), Number(id))).toMatchObject({ name: 'Fred', hasPhoto: false })
  await redirect(() => detail.delete(event([], id)))
})

it('leaves no half-made plant when the photo cannot be saved', async () => {
  rmSync(join(dir, 'photos'), { recursive: true, force: true })
  writeFileSync(join(dir, 'photos'), 'in the way')
  const logged = vi.spyOn(console, 'error').mockImplementation(() => {})
  expect(await add.default(event(form([jpeg()])))).toMatchObject({ status: 500, data: { values: { name: 'Fred' } } })
  expect(listPlants(getDb())).toEqual([])
  expect(logged).toHaveBeenCalled()
  logged.mockRestore()
  rmSync(join(dir, 'photos'))
})

const ask = async (photos: (File | string)[]) => {
  const response = await identifyRoute(event(photos.map((photo) => ['images', photo])))
  return { status: response.status, body: await response.json() }
}
const reply = (status: number) =>
  vi.fn<typeof fetch>(async () =>
    Response.json({ results: [{ score: 0.5, species: { scientificNameWithoutAuthor: 'Testus fern' } }] }, { status }),
  )

it('identifies only with a key, and says so on the add page', async () => {
  const fetchFn = reply(200)
  vi.stubGlobal('fetch', fetchFn)
  expect(await addPage({} as never)).toMatchObject({ canIdentify: false })
  expect(await ask([jpeg()])).toEqual({ status: 503, body: { message: expect.stringContaining('free Pl@ntNet key') } })
  expect(fetchFn).not.toHaveBeenCalled()

  vi.stubEnv('PLANTNET_API_KEY', 'secret-key-123')
  expect(await addPage({} as never)).toMatchObject({ canIdentify: true })
  expect(await ask([jpeg(), jpeg()])).toEqual({
    status: 200,
    body: { suggestions: [{ species: 'Testus fern', commonName: null, score: 0.5 }] },
  })
})

it.each([
  ['no photo', [], 400],
  ['four photos', [jpeg(), jpeg(), jpeg(), jpeg()], 400],
  ['text instead of a file', ['hello'], 400],
  ['a file that is no JPEG', [jpeg(), text()], 415],
  ['a photo over 3 MB', [jpeg(0, 3 * 1024 * 1024 + 1)], 413],
])('does not send %s to Pl@ntNet', async (_, photos, status) => {
  vi.stubEnv('PLANTNET_API_KEY', 'secret-key-123')
  const fetchFn = reply(200)
  vi.stubGlobal('fetch', fetchFn)
  expect(await ask(photos)).toEqual({ status, body: { message: expect.any(String) } })
  expect(fetchFn).not.toHaveBeenCalled()
})

it('passes on why identification failed, without the key', async () => {
  vi.stubEnv('PLANTNET_API_KEY', 'secret-key-123')
  vi.stubGlobal('fetch', reply(429))
  expect(await ask([jpeg()])).toEqual({ status: 429, body: { message: 'Daily identification limit reached' } })
  vi.stubGlobal('fetch', reply(500))
  expect(await ask([jpeg()])).toEqual({
    status: 502,
    body: { message: 'Identification is unavailable, type the name instead' },
  })
  const garbled = new Request('http://localhost/identify', {
    method: 'POST',
    headers: { 'content-type': 'multipart/form-data; boundary=x' },
    body: 'rubbish',
  })
  expect((await identifyRoute({ request: garbled } as never)).status).toBe(400)
})

it('says so and keeps what was typed when a photo cannot be written', async () => {
  const id = (await redirect(() => add.default(event(form([]))))).split('/').pop()!
  vi.spyOn(console, 'error').mockImplementation(() => {})
  // A file where the photo folder belongs makes every write fail.
  rmSync(join(dir, 'photos'), { recursive: true, force: true })
  writeFileSync(join(dir, 'photos'), '')
  try {
    expect(await edit.default(event(form([jpeg()], { name: 'Typed' }), id))).toMatchObject({
      status: 500,
      data: { values: { name: 'Typed' }, errors: [expect.stringMatching(/could not be saved/)] },
    })
    expect(getPlant(getDb(), Number(id))).toMatchObject({ name: 'Fred', hasPhoto: false })
  } finally {
    rmSync(join(dir, 'photos'))
    vi.restoreAllMocks()
  }
})
