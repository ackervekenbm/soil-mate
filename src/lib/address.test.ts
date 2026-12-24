// Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
// SPDX-License-Identifier: AGPL-3.0-or-later

import { expect, it } from 'vitest'
import { onOrigin } from './address.ts'

const at = (url: string) => new URL(url)

it('has nothing to say at ORIGIN itself', () => {
  expect(onOrigin('http://nas.local:5186', at('http://nas.local:5186/research'))).toBeNull()
  expect(onOrigin('HTTPS://NAS.local:443/', at('https://nas.local/'))).toBeNull()
})

it.each([
  ['another host', 'http://192.168.1.5:5186/research?x=1'],
  ['another port', 'http://nas.local:8080/research?x=1'],
  ['https against http', 'https://nas.local:5186/research?x=1'],
])('gives the same page on ORIGIN from %s', (_, url) => {
  expect(onOrigin('http://nas.local:5186', at(url))).toBe('http://nas.local:5186/research?x=1')
})

it('has nothing to say while ORIGIN is unset', () => {
  expect(onOrigin('', at('http://localhost:3000/'))).toBeNull()
})
