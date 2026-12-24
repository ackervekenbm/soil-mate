// Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
// SPDX-License-Identifier: AGPL-3.0-or-later

import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, expect, it, vi } from 'vitest'
import { getDb } from '#lib/server/db.ts'
import { GET } from './+server.ts'

// In a hook: with every test filtered out, no afterAll would run to remove a folder made here.
let dir: string
beforeAll(() => {
  dir = mkdtempSync(join(tmpdir(), 'soil-mate-'))
  vi.stubEnv('DATA_DIR', dir)
})
afterAll(() => rmSync(dir, { recursive: true, force: true }))

const status = async () => (await GET({} as Parameters<typeof GET>[0])).status

it('is 200 only while the database answers', async () => {
  expect(await status()).toBe(200)
  getDb().close()
  expect(await status()).toBe(503)
})
