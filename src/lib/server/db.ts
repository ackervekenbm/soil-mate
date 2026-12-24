// Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
// SPDX-License-Identifier: AGPL-3.0-or-later

import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import Database from 'better-sqlite3'
import { env } from './env.ts'

export type Db = Database.Database

// Raise it with every change to SCHEMA once there is a release, so that an older build refuses the database.
const SCHEMA_VERSION = 1

// Every table is created here, with CREATE TABLE IF NOT EXISTS.
const SCHEMA = `
  CREATE TABLE IF NOT EXISTS species (
    name TEXT PRIMARY KEY,
    profile TEXT NOT NULL -- a Profile as JSON
  );
  -- Columns are named as in the Plant interface.
  CREATE TABLE IF NOT EXISTS plants (
    id INTEGER PRIMARY KEY AUTOINCREMENT, -- never reused: an old page must not act on another plant
    name TEXT NOT NULL,
    species TEXT NOT NULL,
    room TEXT NOT NULL,
    potCm REAL NOT NULL,
    material TEXT NOT NULL,
    drainage INTEGER NOT NULL,
    light TEXT NOT NULL,
    heightCm REAL,
    method TEXT NOT NULL,
    dripMl INTEGER,
    lastTopWatered TEXT,
    learned REAL NOT NULL DEFAULT 1,
    nextCheck TEXT,
    dryOn TEXT,
    boneDry INTEGER NOT NULL DEFAULT 0,
    lastWatered TEXT,
    lastFed TEXT,
    wetStreak INTEGER NOT NULL DEFAULT 0,
    dryStreak INTEGER NOT NULL DEFAULT 0,
    hasPhoto INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  );
  CREATE TABLE IF NOT EXISTS events (
    id INTEGER PRIMARY KEY AUTOINCREMENT, -- never reused: "Undo" names an answer by it
    plant_id INTEGER NOT NULL REFERENCES plants (id) ON DELETE CASCADE,
    date TEXT NOT NULL,
    kind TEXT NOT NULL,
    ml INTEGER, -- only for a watering
    before TEXT -- on the first event of the answer that can still be undone: the plant before it, as JSON
  );
  -- What the app itself has to remember, such as the day of the last daily message.
  CREATE TABLE IF NOT EXISTS settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
  );
`

/** Opens (creating if needed) `soil-mate.db` in `dataDir`. */
export function openDb(dataDir: string): Db {
  mkdirSync(dataDir, { recursive: true })
  const db = new Database(join(dataDir, 'soil-mate.db'))
  const version = db.pragma('user_version', { simple: true }) as number
  if (version > SCHEMA_VERSION) {
    db.close()
    throw new Error(
      `The database in ${dataDir} is from a newer version of Soil Mate. Run that version again, or restore a backup made before the upgrade.`,
    )
  }
  db.pragma('journal_mode = WAL')
  db.pragma('synchronous = FULL') // the default here (NORMAL) can lose the last saves in a power cut
  db.pragma('foreign_keys = ON')
  db.exec(SCHEMA)
  db.pragma(`user_version = ${SCHEMA_VERSION}`)
  return db
}

let shared: Db | undefined

/** The app's database. `init` in hooks.server.ts opens it, so that importing or building never does. */
export function getDb(): Db {
  return (shared ??= openDb(env('DATA_DIR', 'data')))
}
