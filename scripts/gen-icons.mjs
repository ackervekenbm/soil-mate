// Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
// SPDX-License-Identifier: AGPL-3.0-or-later

// Writes every app icon and the Telegram bot's picture from the one drawing below: a stick
// figure watering a potted plant that is just as happy about it.
// Run `npm run icons` after changing the drawing, and commit what it writes to static/.
import { mkdir, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'

const out = (name) => fileURLToPath(new URL(`../static/${name}`, import.meta.url))

const SUN = '#ffd35c'
const INK = '#2b2118'
const PAPER = '#fffdf5'
const LEAF = '#3f8f3a'
const CLAY = '#d9683a'
const WATER = '#2b7fb8'

// Thick lines, so that it still reads at 32 px. The leaves make a heart.
const drawing = `
  <g fill="none" stroke="${INK}" stroke-width="22" stroke-linecap="round" stroke-linejoin="round">
    <path d="M146 196Q138 262 146 322M146 322Q122 372 92 432L68 434M146 322Q176 370 186 432L212 434"/>
    <path d="M144 236Q104 250 74 214L60 176"/>
    <path d="M144 236Q194 240 234 166"/>
    <path d="M146 62Q142 44 150 34" stroke-width="14"/>
    <path d="M150 36Q160 6 198 14Q190 48 150 36Z" fill="${LEAF}" stroke-width="12"/>
    <circle cx="146" cy="128" r="66" fill="${PAPER}" stroke-width="20"/>
    <path d="M122 144Q146 174 172 142" stroke-width="14"/>
    <path d="M128 110V118M166 110V118" stroke-width="18"/>
    <g transform="translate(-4 -14) rotate(26 300 150)" stroke-width="18">
      <path d="M262 122C214 112 214 194 262 182" stroke-width="16"/>
      <path d="M262 106H342V196H262Z" fill="${WATER}"/>
      <path d="M344 172L398 142" stroke-width="20"/>
      <path d="M388 118L410 160"/>
    </g>
  </g>
  <g fill="${WATER}">
    <path d="M420 164q26 36 0 46q-26-10 0-46Z"/>
    <path d="M450 190q26 36 0 46q-26-10 0-46Z"/>
  </g>
  <g transform="translate(8 0)">
    <path d="M382 372Q380 340 382 320" fill="none" stroke="${LEAF}" stroke-width="20"/>
    <path d="M382 346C312 316 306 252 344 250C366 249 378 264 382 278C386 264 398 249 420 250C458 252 452 316 382 346Z" fill="${LEAF}" stroke="${INK}" stroke-width="16" stroke-linejoin="round"/>
    <g stroke="${INK}" stroke-width="18" stroke-linecap="round" stroke-linejoin="round">
      <path d="M306 374H458L438 442H326Z" fill="${CLAY}"/>
      <path d="M356 396V400M408 396V400" stroke-width="15"/>
      <path d="M368 414Q382 426 396 414" fill="none" stroke-width="10"/>
    </g>
  </g>`

const svg = (body) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">${body}\n</svg>\n`
const tile = (rx, scale) =>
  svg(`
  <rect width="512" height="512" rx="${rx}" fill="${SUN}"/>
  <g transform="translate(256 256) scale(${scale}) translate(-257 -238)">${drawing}
  </g>`)

const rounded = tile(112, 1)
// Full-bleed, with the drawing inside the circle that phones and Telegram may cut out.
const square = tile(0, 0.76)

await mkdir(out('icons'), { recursive: true })
await writeFile(out('favicon.svg'), rounded)
const png = (source, size, name) => sharp(Buffer.from(source)).resize(size, size).png().toFile(out(name))
await png(rounded, 192, 'icons/icon-192.png')
await png(rounded, 512, 'icons/icon-512.png')
await png(square, 512, 'icons/icon-512-maskable.png')
await png(tile(0, 0.9), 180, 'apple-touch-icon.png')
await png(tile(0, 0.84), 512, 'icons/bot-picture.png')
console.log('wrote favicon.svg, apple-touch-icon.png, icons/icon-192.png, icon-512.png, icon-512-maskable.png, bot-picture.png')
