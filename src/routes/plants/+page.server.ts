// Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
// SPDX-License-Identifier: AGPL-3.0-or-later

import { getDb } from '#lib/server/db.ts'
import { localToday } from '#lib/server/env.ts'
import { photoVersion } from '#lib/server/photos.ts'
import { listPlants } from '#lib/server/plants.ts'
import type { PageServerLoad } from './$types'

export const load: PageServerLoad = () => {
  const db = getDb()
  return { today: localToday(), plants: listPlants(db).map((plant) => ({ ...plant, photo: photoVersion(db, plant) })) }
}
