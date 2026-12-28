// Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
// SPDX-License-Identifier: AGPL-3.0-or-later

import type { SubmitFunction } from '$app/forms'

/**
 * For `enhance`: sends a form once however often it is tapped. A save that fails leaves the page as it is
 * and gives `report` the reason ('' when a new try starts); `enhance` itself would show the error page.
 */
export function saveOnce(report: (problem: string) => void, saved?: () => void): SubmitFunction {
  let busy = false
  return ({ cancel }) => {
    if (busy) return cancel()
    busy = true
    report('')
    return async ({ result, update }) => {
      try {
        if (result.type === 'error') {
          // No connection is a 500 here too, and then the server may have saved it all the same.
          const { status, message } = result.error
          report(
            status < 500 && message
              ? `Not saved. ${message}`
              : 'This may not be saved. Check your connection and try again in a moment.',
          )
        } else {
          await update()
          saved?.()
        }
      } finally {
        busy = false
      }
    }
  }
}
