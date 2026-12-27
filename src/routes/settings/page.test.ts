// Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
// SPDX-License-Identifier: AGPL-3.0-or-later

import { render } from 'svelte/server'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { buildInfo } from '#lib/server/build.ts'
import { actions, load } from './+page.server.ts'
import Settings from './+page.svelte'

beforeEach(() => {
  vi.stubGlobal('__BUILD_SHA__', 'dev')
  vi.stubGlobal('__BUILD_TIME__', '')
  vi.stubGlobal('__REPO__', 'someone/soil-mate')
  for (const name of ['PLANTNET_API_KEY', 'TELEGRAM_BOT_TOKEN', 'TELEGRAM_CHAT_ID', 'REMINDER_HOUR']) vi.stubEnv(name, '')
})
afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})

const jar = new Map<string, string>()
const cookies = { get: (name: string) => jar.get(name), set: (name: string, value: string) => jar.set(name, value) }

const settings = (build = {}) => {
  const data = { ...(load({ cookies } as never) as object), ...build }
  return render(Settings, { props: { data } as never }).body
}
const withBuild = (sha: string, time: string) => settings({ build: buildInfo(sha, time, 'someone/soil-mate') })

it('names every setting that is missing', () => {
  const body = settings()
  expect(body.match(/>Not set up</g)).toHaveLength(2)
  for (const name of ['PLANTNET_API_KEY', 'TELEGRAM_BOT_TOKEN', 'TELEGRAM_CHAT_ID']) expect(body).toContain(name)
})

it('shows what is set up, without the values', () => {
  vi.stubEnv('PLANTNET_API_KEY', 'secret-key')
  vi.stubEnv('TELEGRAM_BOT_TOKEN', '1:secret-token')
  vi.stubEnv('TELEGRAM_CHAT_ID', '987654')
  vi.stubEnv('REMINDER_HOUR', '08')
  const body = settings()
  expect(body.match(/>Set up</g)).toHaveLength(2)
  expect(body).toContain('at 8:00')
  expect(body + JSON.stringify(load({ cookies } as never))).not.toMatch(/secret|987654/)
})

it('does not call a half filled in Telegram set up', () => {
  vi.stubEnv('TELEGRAM_BOT_TOKEN', '1:secret-token')
  const body = settings()
  expect(body).not.toContain('>Set up<')
  expect(body).toContain('TELEGRAM_CHAT_ID')
  expect(body).not.toContain('TELEGRAM_BOT_TOKEN')
})

it('calls a build without build arguments a development build', () => {
  const body = withBuild('dev', '')
  expect(body).toContain('development build')
  expect(body).not.toContain('/commit/')
})

it('links an image build to its commit and gives its time in TZ', () => {
  vi.stubEnv('TZ', 'Europe/Brussels')
  const body = withBuild('abcdef1234567890', '2026-12-24T23:30:00+00:00')
  expect(body).toMatch(/href="https:\/\/github.com\/someone\/soil-mate\/commit\/abcdef1234567890"[^>]*>abcdef1</)
  expect(body).toContain('25 December 2026')
  expect(body).toContain('00:30')
})

it('leaves out a build time it cannot read', () => {
  expect(buildInfo('abcdef1234567890', 'yesterday', 'someone/soil-mate').time).toBe('')
})

it('links to the source, the bug form with the build filled in, and the licence', () => {
  const body = withBuild('dev', '')
  for (const path of ['', '/issues/new?template=bug.yml&amp;version=dev', '/blob/main/LICENSE']) {
    expect(body).toContain(`href="https://github.com/someone/soil-mate${path}"`)
  }
})

it('keeps the chosen style in a cookie, and the standard one for a name it does not know', async () => {
  const choose = (style: string) => {
    const body = new FormData()
    body.set('style', style)
    const url = new URL('http://localhost/settings')
    return actions.style({ request: new Request(url, { method: 'POST', body }), cookies, url } as never)
  }
  const checked = () => /value="([a-z-]+)" checked/.exec(settings())?.[1]
  expect(checked()).toBe('potting-shed')
  await choose('greenhouse')
  expect(checked()).toBe('greenhouse')
  await choose('"><script>')
  expect(jar.get('style')).toBe('potting-shed')
})
