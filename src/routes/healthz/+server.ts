// Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
// SPDX-License-Identifier: AGPL-3.0-or-later

import { text } from '@sveltejs/kit';
import { getDb } from '#lib/server/db.ts';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = () => {
  try {
    getDb().pragma('user_version'); // reads the file, unlike SELECT 1
    return text('ok');
  } catch (err) {
    console.error('health check failed:', err);
    return text('database unavailable', { status: 503 });
  }
};
