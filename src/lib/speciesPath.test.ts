// Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
// SPDX-License-Identifier: AGPL-3.0-or-later

import { expect, it } from 'vitest'
import { speciesPath } from './speciesPath.ts'

it.each(['Testus a/b', 'Testus 50% x', 'Testus #1?', 'Testus x/', '/Testus'])('links to the page of "%s"', (name) => {
  const url = new URL(speciesPath(name), 'http://localhost/research')
  expect([url.search, url.hash]).toEqual(['', ''])
  const [, route, param, ...rest] = url.pathname.split('/')
  expect([route, rest]).toEqual(['species', []])
  expect(decodeURIComponent(param)).toBe(name)
})
