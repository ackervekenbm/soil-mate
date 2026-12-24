// Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
// SPDX-License-Identifier: AGPL-3.0-or-later

import { randomUUID } from 'node:crypto'
import { mkdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import type { Db } from './db.ts'

export const MAX_PHOTO_BYTES = 3 * 1024 * 1024

// Next to the database, so both always come from the same data directory.
const photoDir = (db: Db) => join(dirname(db.name), 'photos')
const photoPath = (db: Db, id: number) => join(photoDir(db), `${id}.jpg`)

/** Why this file is refused, or null. */
export async function photoProblem(photo: Blob): Promise<{ status: 413 | 415; message: string } | null> {
  if (photo.size > MAX_PHOTO_BYTES) return { status: 413, message: 'The photo is too large: at most 3 MB.' }
  const [a, b, c] = new Uint8Array(await photo.slice(0, 3).arrayBuffer())
  if (a !== 0xff || b !== 0xd8 || c !== 0xff) return { status: 415, message: 'The photo must be a JPEG.' }
  return null
}

/** The first photo chosen in a form, checked. Without JavaScript only this one is stored. */
export async function chosenPhoto(form: FormData): Promise<{ photo: File | null; error: string | null }> {
  // A file input left empty still posts one file, with nothing in it.
  const photo = form.getAll('photo').find((entry) => entry instanceof File && entry.size > 0) as File | undefined
  if (!photo) return { photo: null, error: null }
  const problem = await photoProblem(photo)
  return { photo, error: problem?.message ?? null }
}

/** Stores a checked photo as the plant's one photo. */
export async function savePhoto(db: Db, id: number, photo: Blob): Promise<void> {
  const bytes = new Uint8Array(await photo.arrayBuffer())
  mkdirSync(photoDir(db), { recursive: true })
  const temporary = join(photoDir(db), `${randomUUID()}.tmp`)
  try {
    writeFileSync(temporary, bytes, { flush: true })
    renameSync(temporary, photoPath(db, id))
  } finally {
    rmSync(temporary, { force: true })
  }
  db.prepare('UPDATE plants SET hasPhoto = 1 WHERE id = ?').run(id)
}

export const PHOTO_NOT_SAVED = 'The photo could not be saved. Try again, or leave it out for now.'

/** `savePhoto` for a form: a failed disk write is logged and answered with false. */
export async function trySavePhoto(db: Db, id: number, photo: Blob): Promise<boolean> {
  try {
    await savePhoto(db, id, photo)
    return true
  } catch (cause) {
    console.error('Could not save a photo:', cause)
    return false
  }
}

/** Changes when the photo does, for its address. Null when there is no file. */
export function photoVersion(db: Db, plant: { id: number; hasPhoto: boolean }): number | null {
  const stats = plant.hasPhoto ? statSync(photoPath(db, plant.id), { throwIfNoEntry: false }) : undefined
  return stats ? Math.trunc(stats.mtimeMs * 1000) : null
}

export function readPhoto(db: Db, id: number): Buffer<ArrayBuffer> | null {
  try {
    return readFileSync(photoPath(db, id))
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return null
    throw error
  }
}

export function removePhoto(db: Db, id: number): void {
  try {
    rmSync(photoPath(db, id), { force: true }) // force: already gone is fine
  } catch (error) {
    // The plant is gone already; a file left behind is no reason to fail.
    console.error('Could not remove a photo:', error)
  }
}
