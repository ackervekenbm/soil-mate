// Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
// SPDX-License-Identifier: AGPL-3.0-or-later

import { render } from 'svelte/server'
import { afterEach, expect, it, vi } from 'vitest'
import { buildInfo } from '#lib/server/build.ts'
import About from './+page.svelte'

afterEach(() => vi.unstubAllEnvs())

const about = (sha: string, time: string) =>
  render(About, { props: { data: buildInfo(sha, time, 'someone/soil-mate') } as never }).body

it('calls a build without build arguments a development build', () => {
  const body = about('dev', '')
  expect(body).toContain('development build')
  expect(body).not.toContain('/commit/')
})

it('links an image build to its commit and gives its time in TZ', () => {
  vi.stubEnv('TZ', 'Europe/Brussels')
  const body = about('abcdef1234567890', '2026-12-24T23:30:00+00:00')
  expect(body).toMatch(/href="https:\/\/github.com\/someone\/soil-mate\/commit\/abcdef1234567890"[^>]*>abcdef1</)
  expect(body).toContain('25 December 2026')
  expect(body).toContain('00:30')
})

it('leaves out a build time it cannot read', () => {
  expect(buildInfo('abcdef1234567890', 'yesterday', 'someone/soil-mate').time).toBe('')
})

it('links to the source, the issues and the licence', () => {
  const body = about('dev', '')
  for (const path of ['', '/issues', '/blob/main/LICENSE']) {
    expect(body).toContain(`href="https://github.com/someone/soil-mate${path}"`)
  }
})
