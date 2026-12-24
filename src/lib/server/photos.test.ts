// Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
// SPDX-License-Identifier: AGPL-3.0-or-later

import { existsSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, expect, it } from 'vitest'
import { openDb, type Db } from './db.ts'
import { MAX_PHOTO_BYTES, photoProblem, photoVersion, readPhoto, savePhoto } from './photos.ts'
import { addPlant, deletePlant, getPlant, parsePlant, toValues } from './plants.ts'

let dir: string
let db: Db
let id: number
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'soil-mate-'))
  db = openDb(dir)
  const plant = parsePlant({ ...toValues(null), name: 'Fred', species: 'Testus fern', room: 'Hall', potCm: '15' })
  id = addPlant(db, plant.data!, '2026-12-24')
})
afterEach(() => {
  db.close()
  rmSync(dir, { recursive: true, force: true })
})

const version = () => photoVersion(db, getPlant(db, id)!)

/** A made-up file that starts like a JPEG. */
const jpeg = (size = 8, last = 0) => {
  const bytes = new Uint8Array(size)
  bytes.set([0xff, 0xd8, 0xff])
  bytes[size - 1] = last
  return new Blob([bytes], { type: 'image/jpeg' })
}

it('takes only a JPEG, by its first bytes, of at most 3 MB', async () => {
  expect(await photoProblem(jpeg(MAX_PHOTO_BYTES))).toBeNull()
  expect(await photoProblem(jpeg(MAX_PHOTO_BYTES + 1))).toMatchObject({ status: 413 })
  const png = new Blob([new Uint8Array([0x89, 0x50, 0x4e, 0x47])], { type: 'image/jpeg' })
  expect(await photoProblem(png)).toMatchObject({ status: 415 })
  expect(await photoProblem(new Blob([new Uint8Array([0xff, 0xd8])]))).toMatchObject({ status: 415 })
  expect(MAX_PHOTO_BYTES).toBe(3 * 1024 * 1024)
})

it('saves, replaces and reads a photo, leaving no temporary file', async () => {
  expect(version()).toBeNull()
  expect(readPhoto(db, id)).toBeNull()
  await savePhoto(db, id, jpeg(8, 1))
  expect(getPlant(db, id)?.hasPhoto).toBe(true)
  const first = version()
  expect(first).not.toBeNull()
  await savePhoto(db, id, jpeg(9, 2))
  expect(readPhoto(db, id)).toEqual(Buffer.from(await jpeg(9, 2).arrayBuffer()))
  expect(version()).not.toBe(first)
  expect(readdirSync(join(dir, 'photos'))).toEqual([`${id}.jpg`])
})

it('keeps no trace when the photo cannot be written', async () => {
  writeFileSync(join(dir, 'photos'), 'in the way')
  await expect(savePhoto(db, id, jpeg())).rejects.toThrow()
  expect(getPlant(db, id)?.hasPhoto).toBe(false)
})

it('has no version for a photo whose file is gone', async () => {
  await savePhoto(db, id, jpeg())
  rmSync(join(dir, 'photos', `${id}.jpg`))
  expect(version()).toBeNull()
  expect(readPhoto(db, id)).toBeNull()
  deletePlant(db, id)
  expect(getPlant(db, id)).toBeNull()
})

it('removes the file when the plant is deleted', async () => {
  await savePhoto(db, id, jpeg())
  deletePlant(db, id)
  expect(existsSync(join(dir, 'photos', `${id}.jpg`))).toBe(false)
})
