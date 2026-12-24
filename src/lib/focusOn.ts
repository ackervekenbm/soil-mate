// Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
// SPDX-License-Identifier: AGPL-3.0-or-later

/** Attach to a message with `tabindex="-1"`: brings it into view with the focus on it, again for every new `result`. */
export const focusOn = (result: unknown) => (message: HTMLElement) => {
  if (result) message.focus()
}
