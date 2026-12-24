// Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
// SPDX-License-Identifier: AGPL-3.0-or-later

import { afterEach, describe, expect, it, vi } from 'vitest'
import { handle } from './hooks.server.ts'

afterEach(() => vi.unstubAllEnvs())

/** The status a form post with this Host header gets. Posts are never redirected. */
async function statusFor(host: string, origin = '') {
  vi.stubEnv('ORIGIN', origin)
  const request = new Request('http://localhost/', { method: 'POST', headers: { host } })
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

/** The answer to a request for `path` with this Host header. */
async function answer(method: string, host: string, path: string, origin: string) {
  vi.stubEnv('ORIGIN', origin)
  const request = new Request(`http://localhost${path}`, { method, headers: { host } })
  // As in the app, `url` is already built on ORIGIN, so only the Host header tells the addresses apart.
  const url = new URL(path, origin || `http://${host}`)
  const event = { request, url } as Parameters<typeof handle>[0]['event']
  return handle({ event, resolve: async () => new Response('ok') })
}

describe('one address', () => {
  const origin = 'http://nas.local:5186'

  it.each(['localhost:5186', '192.168.1.5:5186', '[::1]:5186', 'nas.local:8080'])(
    'sends a page opened as %s to ORIGIN',
    async (host) => {
      const response = await answer('GET', host, '/research?x=1', origin)
      expect(response.status).toBe(302)
      expect(response.headers.get('location')).toBe(`${origin}/research?x=1`)
    },
  )

  it.each([
    ['nas.local:5186', origin],
    ['NAS.local:5186', origin],
    ['nas.local', 'https://nas.local/'],
    ['nas.local:443', 'https://nas.local'],
  ])('answers %s itself when ORIGIN is %s', async (host, address) => {
    expect((await answer('GET', host, '/research', address)).status).toBe(200)
  })

  it('never redirects the health check, a form post, or anything while ORIGIN is unset', async () => {
    expect((await answer('GET', '127.0.0.1:5186', '/healthz', origin)).status).toBe(200)
    expect((await answer('POST', '127.0.0.1:5186', '/research', origin)).status).toBe(200)
    expect((await answer('GET', '127.0.0.1:5186', '/research', '')).status).toBe(200)
  })
})
