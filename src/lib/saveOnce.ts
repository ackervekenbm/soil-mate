// Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
// SPDX-License-Identifier: AGPL-3.0-or-later

import type { SubmitFunction } from '$app/forms'

const SLOW_MS = 1000

/**
 * For `enhance`: sends a form once however often it is tapped. A save that fails leaves the page as it is
 * and gives `report` the reason ('' when a new try starts); `enhance` itself would show the error page.
 * `slow` hears it when a save takes long, and when that one is over.
 */
export function saveOnce(
  report: (problem: string) => void,
  saved?: () => void,
  slow?: (on: boolean) => void,
): SubmitFunction {
  let busy = false
  return ({ cancel, formElement }) => {
    if (busy) return cancel()
    busy = true
    const from = location.pathname
    report('')
    const timer = setTimeout(() => slow?.(true), SLOW_MS)
    return async ({ result, update }) => {
      try {
        // The user tapped a link meanwhile: `update` would come back here and drop what is typed there.
        if (location.pathname !== from) return
        // Or left and came back, to a new form at the same address.
        if (result.type === 'redirect' && !formElement.isConnected) return
        if (result.type === 'error') {
          // No connection is a 500 here too, and then the server may have saved it all the same.
          const { status, message } = result.error
          report(
            status < 500
              ? `Not saved. ${message || `The server answered ${status}.`}`
              : 'This may not have been saved. Check your connection and try again.',
          )
        } else {
          // A reset would bring back the values the page opened with, not the saved ones.
          await update({ reset: false })
          saved?.()
        }
      } finally {
        busy = false
        clearTimeout(timer)
        slow?.(false)
      }
    }
  }
}
