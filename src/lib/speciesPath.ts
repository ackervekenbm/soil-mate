// Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
// SPDX-License-Identifier: AGPL-3.0-or-later

import { resolve } from '$app/paths'

/** The page of a species. Names are free text, and `resolve` puts them in as they are. */
export const speciesPath = (name: string) => resolve('/species/[name]', { name: encodeURIComponent(name) })
