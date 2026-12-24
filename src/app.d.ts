// Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
// SPDX-License-Identifier: AGPL-3.0-or-later

// See https://svelte.dev/docs/kit/types#app.d.ts
declare global {
  namespace App {}

  // Build facts, from `define` in vite.config.ts
  const __BUILD_SHA__: string
  const __BUILD_TIME__: string
  const __REPO__: string
}

export {}
