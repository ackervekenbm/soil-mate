// Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
// SPDX-License-Identifier: AGPL-3.0-or-later

import type { Profile } from './types.ts'

/** A made-up species for tests. */
export const fern: Profile = {
  species: 'Testus fern',
  commonName: 'Test fern',
  check: 'Is the top 2 cm of soil dry?',
  summerDays: 5,
  winterDays: 9,
  light: 'Bright shade.',
  feedDays: 30,
  feedFrom: 4,
  feedTo: 9,
  dripOk: true,
  tips: 'Likes humid air.',
  overwatered: ['Yellow leaves'],
  underwatered: ['Crispy tips'],
  sources: [
    { title: 'Fern care', url: 'https://example.edu/fern' },
    { title: 'Ferns indoors', url: 'https://example.org/fern' },
  ],
}
