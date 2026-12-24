// Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
// SPDX-License-Identifier: AGPL-3.0-or-later

/** The page at `here` on `origin`, or null when `here` is already there or `origin` is unset. */
export function onOrigin(origin: string, here: Pick<URL, 'origin' | 'pathname' | 'search'>): string | null {
  const target = URL.parse(origin)?.origin
  return target && target !== here.origin ? target + here.pathname + here.search : null
}
