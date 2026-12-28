// Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
// SPDX-License-Identifier: AGPL-3.0-or-later

import { env, timeZone } from '#lib/server/env.ts'
import type { LayoutServerLoad } from './$types'

export const load: LayoutServerLoad = () => ({ origin: env('ORIGIN', ''), timeZone: timeZone() })
