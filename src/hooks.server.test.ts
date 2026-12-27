// Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
// SPDX-License-Identifier: AGPL-3.0-or-later

import { readFileSync } from 'node:fs'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { handle } from './hooks.server.ts'

afterEach(() => vi.unstubAllEnvs())

/** The status a request with this Host header gets. */
async function statusFor(host: string, origin = '') {
  vi.stubEnv('ORIGIN', origin)
  const request = new Request('http://localhost/', { headers: { host } })
  const event = { request } as Parameters<typeof handle>[0]['event']
  return (await handle({ event, resolve: async () => new Response('ok') })).status
}

describe('host names', () => {
  it.each(['localhost', 'localhost:3000', '127.0.0.1:3000', '192.168.1.5:8080', '[::1]:3000', '[fd00::5]'])(
    'always answers to %s',
    async (host) => {
      expect(await statusFor(host)).toBe(200)
    },
  )

  it.each(['', 'evil.example', 'evil.example:8080', 'nas.local', '192.168.1.5.evil.example', '[evil.example]'])(
    'refuses the unlisted name "%s"',
    async (host) => {
      expect(await statusFor(host)).toBe(403)
    },
  )

  it.each(['http://nas.local:5186', 'https://nas.local/', 'HTTPS://NAS.local'])(
    'answers to the name of ORIGIN %s only',
    async (origin) => {
      expect(await statusFor('NAS.local:8080', origin)).toBe(200)
      expect(await statusFor('x.nas.local', origin)).toBe(403)
      expect(await statusFor('evil.example', origin)).toBe(403)
    },
  )
})

it.each(['localhost', 'evil.example'])('lets no other site put a page in a frame (%s)', async (host) => {
  const request = new Request('http://localhost/', { headers: { host } })
  const event = { request } as Parameters<typeof handle>[0]['event']
  const response = await handle({ event, resolve: async () => new Response('ok') })
  expect(response.headers.get('x-frame-options')).toBe('DENY')
})

it('puts the chosen style in the page itself', async () => {
  const request = new Request('http://localhost/', { headers: { host: 'localhost' } })
  const event = { request, cookies: { get: () => 'greenhouse' } } as unknown as Parameters<typeof handle>[0]['event']
  const html = readFileSync('./src/app.html', 'utf8')
  const response = await handle({ event, resolve: async (_, options) => new Response(await options!.transformPageChunk!({ html, done: true })) })
  const page = await response.text()
  expect(page).toContain('data-style="greenhouse"')
  for (const ground of ['#dff0ee', '#0b1a1a']) expect(page).toContain(`content="${ground}"`)
  expect(page).not.toMatch(/%(style|ground)/)
})
