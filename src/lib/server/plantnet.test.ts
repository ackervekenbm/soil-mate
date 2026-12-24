// Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
// SPDX-License-Identifier: AGPL-3.0-or-later

import { afterEach, expect, it, vi } from 'vitest'
import { identify } from './plantnet.ts'

const KEY = 'secret-key-123'
const UNAVAILABLE = 'Identification is unavailable, type the name instead'
const photo = () => new Blob([new Uint8Array([0xff, 0xd8, 0xff, 0xd9])])
const answer = (status: number, body: unknown) => vi.fn<typeof fetch>(async () => Response.json(body, { status }))
const result = (name: string, score: number, commonNames?: string[]) => ({
  score,
  species: {
    scientificNameWithoutAuthor: name,
    scientificNameAuthorship: 'L.',
    scientificName: `${name} L.`,
    commonNames,
  },
})

async function failure(fetchFn: typeof fetch) {
  const thrown = await identify([photo()], KEY, fetchFn).then(
    () => null,
    (error: Error) => error,
  )
  expect(thrown).not.toBeNull()
  // Nothing that reaches a log or a page may carry the key.
  expect(`${thrown!.message} ${thrown!.stack} ${String(thrown!.cause)} ${JSON.stringify(thrown)}`).not.toContain(KEY)
  return thrown!
}

afterEach(() => {
  vi.restoreAllMocks()
})

it('posts the photos as Pl@ntNet asks and maps the best three', async () => {
  const fetchFn = answer(200, {
    results: [
      result('Testus fern', 0.9, ['Test fern', 'Other']),
      result('Testus palm', 0.05, []),
      result('Testus ivy', 0.03),
      result('Testus moss', 0.01),
    ],
  })
  expect(await identify([photo(), photo()], KEY, fetchFn)).toEqual([
    { species: 'Testus fern', commonName: 'Test fern', score: 0.9 },
    { species: 'Testus palm', commonName: null, score: 0.05 },
    { species: 'Testus ivy', commonName: null, score: 0.03 },
  ])
  const [url, init] = fetchFn.mock.calls[0]
  const sent = new URL(String(url))
  expect(sent.origin + sent.pathname).toBe('https://my-api.plantnet.org/v2/identify/all')
  expect(Object.fromEntries(sent.searchParams)).toEqual({ 'api-key': KEY, 'nb-results': '3', lang: 'en' })
  expect(init?.method).toBe('POST')
  const images = (init?.body as FormData).getAll('images') as File[]
  expect(images.map((image) => image.type)).toEqual(['image/jpeg', 'image/jpeg'])
})

it('reads null common names as none', async () => {
  const fetchFn = answer(200, { results: [{ ...result('Testus fern', 0.9), species: { scientificNameWithoutAuthor: 'Testus fern', commonNames: null } }] })
  expect(await identify([photo()], KEY, fetchFn)).toEqual([{ species: 'Testus fern', commonName: null, score: 0.9 }])
})

it.each([429, 500, 401])('logs only the status number after a %s', async (status) => {
  const log = vi.spyOn(console, 'error').mockImplementation(() => {})
  await failure(answer(status, { message: KEY }))
  expect(log.mock.calls).toEqual([['Pl@ntNet answered', status]])
})

it('logs one fixed line, never the error, when there is no usable answer', async () => {
  const log = vi.spyOn(console, 'error').mockImplementation(() => {})
  await failure(
    vi.fn<typeof fetch>(async (url) => {
      throw new TypeError(`fetch failed: ${String(url)}`)
    }),
  )
  expect(log.mock.calls).toEqual([['No usable answer from Pl@ntNet']])
})

it('gives nothing when no species is found', async () => {
  expect(await identify([photo()], KEY, answer(404, { message: 'Species not found' }))).toEqual([])
})

it('says when the daily limit is reached', async () => {
  expect(await failure(answer(429, {}))).toMatchObject({ message: 'Daily identification limit reached', status: 429 })
})

it.each([
  ['a server error', answer(500, {})],
  ['a refused key', answer(401, { message: KEY })],
  ['an unexpected answer', answer(200, { results: 'none' })],
  ['a page that is not JSON', vi.fn<typeof fetch>(async () => new Response('<html>'))],
  [
    'a network error naming the address',
    vi.fn<typeof fetch>(async (url) => {
      throw new TypeError(`fetch failed: ${String(url)}`)
    }),
  ],
])('is unavailable after %s', async (_, fetchFn) => {
  expect(await failure(fetchFn)).toMatchObject({ message: UNAVAILABLE, status: 502 })
})

it('gives up after 15 seconds', async () => {
  const timeout = vi
    .spyOn(AbortSignal, 'timeout')
    .mockReturnValue(AbortSignal.abort(new DOMException('too slow', 'TimeoutError')))
  const fetchFn = vi.fn<typeof fetch>(async (_, init) => {
    init!.signal!.throwIfAborted()
    return Response.json({ results: [] })
  })
  expect((await failure(fetchFn)).message).toBe(UNAVAILABLE)
  expect(timeout).toHaveBeenCalledWith(15_000)
})
