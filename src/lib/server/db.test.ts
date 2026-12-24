// Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
// SPDX-License-Identifier: AGPL-3.0-or-later

import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { openDb } from '#lib/server/db.ts';

let dir: string;
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'soil-mate-'));
});
afterEach(() => rmSync(dir, { recursive: true, force: true }));

it('creates the data folder, and keeps its data when opened again', () => {
  const dataDir = join(dir, 'not', 'there', 'yet');
  const first = openDb(dataDir);
  first.exec("CREATE TABLE t (v TEXT); INSERT INTO t VALUES ('fern')");
  first.close();

  const second = openDb(dataDir);
  expect(second.prepare('SELECT v FROM t').pluck().get()).toBe('fern');
  expect(second.pragma('user_version', { simple: true })).toBe(1);
  second.close();
});

it('never lowers the version a newer build has set', () => {
  const first = openDb(dir);
  first.pragma('user_version = 7');
  first.close();

  const second = openDb(dir);
  expect(second.pragma('user_version', { simple: true })).toBe(7);
  second.close();
});
