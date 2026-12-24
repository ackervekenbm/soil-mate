// Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
// SPDX-License-Identifier: AGPL-3.0-or-later

import { expect, it } from 'vitest'
import { diagnose } from './symptoms.ts'

it.each(['droopy', 'yellow'] as const)('calls %s leaves on wet soil overwatering', (symptom) => {
  const { cause, next } = diagnose(symptom, 'wet')
  expect(cause).toMatch(/too much water/i)
  expect(next).toMatch(/don't water/i)
})

it('calls drooping on dry soil thirst', () => {
  const { cause, next } = diagnose('droopy', 'dry')
  expect(cause).toMatch(/thirsty/i)
  expect(next).toMatch(/rounds/)
})

it.each(['wet', 'dry'] as const)('calls a mushy stem rot, soil %s', (soil) => {
  const { cause, next } = diagnose('mushy', soil)
  expect(cause).toMatch(/rot/i)
  expect(next).toMatch(/roots/)
})

it.each([
  ['yellow', 'dry'],
  ['brownTips', 'wet'],
  ['brownTips', 'dry'],
] as const)('gives a cause and a next step for %s on %s soil', (symptom, soil) => {
  const { cause, next } = diagnose(symptom, soil)
  expect(cause).not.toBe('')
  expect(next).not.toBe('')
})
