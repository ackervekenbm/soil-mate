// Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
// SPDX-License-Identifier: AGPL-3.0-or-later

import { buildInfo } from '#lib/server/build.ts'
import type { PageServerLoad } from './$types'

export const load: PageServerLoad = () => buildInfo(__BUILD_SHA__, __BUILD_TIME__, __REPO__)
