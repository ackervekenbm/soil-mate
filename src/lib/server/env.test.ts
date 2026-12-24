// Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
// SPDX-License-Identifier: AGPL-3.0-or-later

import { afterEach, expect, it, vi } from 'vitest'
import { localToday } from './env.ts'

afterEach(() => {
  vi.unstubAllEnvs()
  vi.useRealTimers()
})

it('gives the date in TZ, Europe/Brussels when unset', () => {
  vi.useFakeTimers({ now: new Date('2026-12-24T23:30:00Z') })
  vi.stubEnv('TZ', '')
  expect(localToday()).toBe('2026-12-25')
  vi.stubEnv('TZ', 'America/New_York')
  expect(localToday()).toBe('2026-12-24')
})
