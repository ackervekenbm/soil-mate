// Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
// SPDX-License-Identifier: AGPL-3.0-or-later

import adapter from '@sveltejs/adapter-node'
import { sveltekit } from '@sveltejs/kit/vite'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  plugins: [
    sveltekit({
      compilerOptions: {
        // Force runes mode for the project, except for libraries. Can be removed in svelte 6.
        runes: ({ filename }) => (filename.split(/[/\\]/).includes('node_modules') ? undefined : true),
      },
      adapter: adapter(),
    }),
  ],
  // For the Settings page. The image build passes these; a local build is a development build.
  define: {
    __BUILD_SHA__: JSON.stringify(process.env.COMMIT_SHA || 'dev'),
    __BUILD_TIME__: JSON.stringify(process.env.BUILD_TIME || ''),
    __REPO__: JSON.stringify(process.env.GITHUB_REPOSITORY || 'ackervekenbm/soil-mate'),
  },
  test: { include: ['src/**/*.test.ts'] },
})
