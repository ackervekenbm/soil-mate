// Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
// SPDX-License-Identifier: AGPL-3.0-or-later

// Regenerates the README screenshots in docs/screenshots/ from made-up plants
// (scripts/seed-demo.ts), in a temporary data folder of its own.
//
//   npm run build
//   npm i --no-save playwright && npx playwright install chromium
//   node scripts/screenshots.mjs
//
// Playwright is not a dependency on purpose: only this script and the banner need it.
import { execFileSync, spawn } from 'node:child_process'
import { mkdtemp, mkdir, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

const { chromium } = await import('playwright').catch(() => {
  console.error('Needs Playwright: npm i --no-save playwright && npx playwright install chromium')
  process.exit(1)
})

const PORT = 3991
const APP = `http://localhost:${PORT}`
const OUT = resolve('docs/screenshots')
const PHONE = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }
const DESKTOP = { viewport: { width: 1200, height: 960 }, deviceScaleFactor: 1 }
// A machine without a bold font would draw thin headings. Nunito is in the app's own list of fonts.
const FONT = 'https://fonts.googleapis.com/css2?family=Nunito:wght@400;600;700&display=block'
const SHOTS = [
  ['today-phone', '/', PHONE, 'light'],
  ['plant-phone', '/plants/1', PHONE, 'light'],
  ['plants-phone-dark', '/plants', PHONE, 'dark'],
  ['today-desktop', '/', DESKTOP, 'light'],
]

const data = await mkdtemp(join(tmpdir(), 'soil-mate-demo-'))
execFileSync('npm', ['run', 'seed', '--', data], { stdio: 'inherit' })
// Only these settings: no keys or tokens from your shell, so nothing is sent anywhere.
const env = { PATH: process.env.PATH, PORT: String(PORT), ORIGIN: APP, DATA_DIR: data }
const server = spawn('node', ['build'], { env, stdio: 'inherit' })

try {
  for (let i = 0; !(await fetch(`${APP}/healthz`).catch(() => null))?.ok; i++) {
    if (i === 50 || server.exitCode !== null) throw new Error('The app did not start. Run npm run build first.')
    await new Promise((done) => setTimeout(done, 200))
  }
  await mkdir(OUT, { recursive: true })
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH })
  for (const [name, path, device, colorScheme] of SHOTS) {
    const page = await browser.newPage({ ...device, colorScheme, reducedMotion: 'reduce' })
    page.on('pageerror', (error) => console.error('page error:', error.message))
    await page.goto(APP + path, { waitUntil: 'networkidle' })
    await page.addStyleTag({ url: FONT })
    await page.addStyleTag({ content: 'body { font-family: Nunito, system-ui, sans-serif }' })
    await page.evaluate(() => document.fonts.ready)
    // Viewport only, top of the page: the pages scroll on below the fold.
    await page.screenshot({ path: join(OUT, `${name}.png`) })
    console.log('wrote', `${name}.png`)
    await page.close()
  }
  await browser.close()
} finally {
  server.kill()
  await rm(data, { recursive: true, force: true })
}
