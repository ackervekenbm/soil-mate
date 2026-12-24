// Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
// SPDX-License-Identifier: AGPL-3.0-or-later

// Fills an empty data folder with made-up plants, a few weeks of history and drawn pictures.
// Writes straight to the database, so that the history can lie in the past:
//   npm run seed -- <data folder>
import { readFileSync } from 'node:fs'
import sharp from 'sharp'
import { addDays } from '../src/lib/care/dates.ts'
import { watering } from '../src/lib/care/schedule.ts'
import type { Profile } from '../src/lib/care/types.ts'
import { answer } from '../src/lib/server/answer.ts'
import { openDb } from '../src/lib/server/db.ts'
import { localToday } from '../src/lib/server/env.ts'
import { savePhoto } from '../src/lib/server/photos.ts'
import { addPlant, getPlant, listPlants, setPlant, type PlantInput } from '../src/lib/server/plants.ts'
import { saveProfile } from '../src/lib/server/species.ts'

const dir = process.argv[2]
if (!dir) {
  console.error('Usage: npm run seed -- <data folder>')
  process.exit(2)
}
const db = openDb(dir)
// Never mix demo plants into someone's own.
if (listPlants(db).length) {
  console.error(`Refusing to seed: ${dir} already has plants.`)
  process.exit(1)
}

const leaf = (x: number, y: number, turn: number, rx: number, ry: number, fill: string) =>
  `<ellipse cx="${x}" cy="${y - ry}" rx="${rx}" ry="${ry}" fill="${fill}" transform="rotate(${turn} ${x} ${y})"/>`

const DRAWINGS = {
  monstera: [-70, -35, 0, 35, 70].map((turn, i) => leaf(400, 400, turn, 70, 140, i % 2 ? '#3f8f3a' : '#2f7036')).join(''),
  snake: [-24, -10, 2, 14, 27].map((turn, i) => leaf(400, 420, turn, 26, i % 2 ? 150 : 185, i % 2 ? '#5d9c4a' : '#2f7036')).join(''),
  orchid:
    leaf(400, 420, -75, 45, 110, '#3f8f3a') +
    leaf(400, 420, 75, 45, 110, '#2f7036') +
    `<path d="M400 420Q380 180 520 130" fill="none" stroke="#2f7036" stroke-width="10"/>` +
    [[520, 130], [455, 135], [405, 190]]
      .map(([x, y]) => `<g fill="#d9599b">${[0, 72, 144, 216, 288].map((t) => leaf(x, y, t, 17, 26, '#d9599b')).join('')}<circle cx="${x}" cy="${y}" r="10" fill="#ffd35c"/></g>`)
      .join(''),
}

const picture = (drawing: keyof typeof DRAWINGS, wall: string, pot: string) =>
  sharp(
    Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="800" height="600">
      <rect width="800" height="600" fill="${wall}"/>
      <rect y="520" width="800" height="80" fill="#a97c50"/>
      <g stroke="#2b2118" stroke-width="5">${DRAWINGS[drawing]}
        <path d="M295 405H505L475 545H325Z" fill="${pot}" stroke-linejoin="round"/>
      </g>
    </svg>`),
  )
    .jpeg({ quality: 85 })
    .toBuffer()

// Public care facts about three species; the plants are made up.
const profiles = JSON.parse(
  readFileSync(new URL('../src/lib/care/research-answers.json', import.meta.url), 'utf8'),
) as Profile[]
const profileOf = (species: string) => profiles.find((p) => p.species === species)!

const today = localToday()
for (const p of profiles) saveProfile(db, p, today)

const base = { material: 'plastic', drainage: true, light: 'medium', heightCm: null, method: 'top', dripMl: null } as const
type Demo = [PlantInput, keyof typeof DRAWINGS, string, string, 'water' | 'ask' | 'later']
const demo: Demo[] = [
  [
    { ...base, name: 'Monty', species: 'Monstera deliciosa', room: 'Living room', potCm: 24, material: 'terracotta' },
    'monstera', '#cfe3f0', '#d9683a', 'water',
  ],
  [
    { ...base, name: 'Spike', species: 'Dracaena trifasciata', room: 'Bedroom', potCm: 15, light: 'low' },
    'snake', '#f6e2b8', '#2b7fb8', 'ask',
  ],
  [
    { ...base, name: 'Dot', species: 'Phalaenopsis', room: 'Kitchen', potCm: 12, method: 'saucer', light: 'bright' },
    'orchid', '#e4efd5', '#fffdf5', 'ask',
  ],
  [
    { ...base, name: 'Big Leaf', species: 'Monstera deliciosa', room: 'Study', potCm: 19, material: 'glazed' },
    'monstera', '#f8d9c8', '#ffd35c', 'later',
  ],
]

for (const [input, drawing, wall, pot, state] of demo) {
  const profile = profileOf(input.species)
  const id = addPlant(db, input, addDays(today, -60))
  setPlant(db, id, { nextCheck: addDays(today, -60) })
  await savePhoto(db, id, new Blob([new Uint8Array(await picture(drawing, wall, pot))]))
  // Two months of "dry" and "watered" on the days the app would have asked.
  for (let day = getPlant(db, id)!.nextCheck!; day < today; day = getPlant(db, id)!.nextCheck!) {
    answer(db, id, day, 'dry', day)
    answer(db, id, day, 'watered', day, watering(getPlant(db, id)!, profile, day))
  }
  setPlant(db, id, { nextCheck: state === 'later' ? addDays(today, 3) : today })
  if (state === 'water') answer(db, id, today, 'dry', today)
}
// A new one: no picture, and its species still needs research.
addPlant(db, { ...base, name: 'Curly', species: 'Chlorophytum comosum', room: 'Hall', potCm: 14 }, today)
db.close()
console.log(`added ${demo.length + 1} made-up plants to ${dir}`)
