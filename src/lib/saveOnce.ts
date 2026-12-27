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
          // Only an answer from the server has a status.
          const reason = result.status ? result.error.message : 'Check your connection and try again.'
          report(`Not saved. ${reason}`)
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
