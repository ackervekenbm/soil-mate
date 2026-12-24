// Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
// SPDX-License-Identifier: AGPL-3.0-or-later

import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fern } from '#lib/care/fern.fixture.ts'
import { openDb, type Db } from './db.ts'
import { sendDigest, startDigest } from './digest.ts'
import { addPlant, parsePlant, setPlant, toValues } from './plants.ts'
import { saveProfile } from './species.ts'

const TOKEN = '123:secret-token'
const cfg = { token: TOKEN, chatId: '42', origin: 'http://nas.local:3000', hour: 9, tz: 'Europe/Brussels' }
// 9:00 in Brussels, in winter (UTC+1) and in summer (UTC+2).
const WINTER = new Date('2026-12-24T08:00:00Z')
const SUMMER = new Date('2026-07-10T07:00:00Z')
const later = (date: Date, minutes: number) => new Date(date.getTime() + minutes * 60_000)

let dir: string
let db: Db
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'soil-mate-'))
  db = openDb(dir)
  saveProfile(db, fern, '2026-07-01')
})
afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
  db.close()
  rmSync(dir, { recursive: true, force: true })
})

function add(name: string, room = 'Hall', species = 'Testus fern') {
  const result = parsePlant({ ...toValues(null), name, species, room: 'x', potCm: '15' })
  if (!result.success) throw result.error
  const id = addPlant(db, result.data, '2026-07-01')
  setPlant(db, id, { room })
  return id
}
const telegram = (status = 200, body: unknown = { ok: status === 200 }) =>
  vi.fn<typeof fetch>(async () => Response.json(body, { status }))
const sent = (fetchFn: ReturnType<typeof telegram>, call = 0) =>
  JSON.parse(String(fetchFn.mock.calls[call][1]!.body)) as { text: string }

describe('sendDigest', () => {
  it.each([
    ['winter', WINTER],
    ['summer', SUMMER],
  ])('waits for the hour in %s time', async (_, nine) => {
    add('Fred')
    const fetchFn = telegram()
    await sendDigest(db, cfg, later(nine, -1), fetchFn)
    expect(fetchFn).not.toHaveBeenCalled()
    await sendDigest(db, cfg, nine, fetchFn)
    expect(fetchFn).toHaveBeenCalledOnce()
  })

  it('sends nothing when no plant is due or waiting, or all were watered today', async () => {
    const watered = add('Wet')
    setPlant(db, watered, { lastWatered: '2026-12-24' })
    setPlant(db, add('Later'), { nextCheck: '2026-12-25' })
    const fetchFn = telegram()
    await sendDigest(db, cfg, WINTER, fetchFn)
    expect(fetchFn).not.toHaveBeenCalled()
  })

  it('counts the plants waiting for research after the due ones', async () => {
    add('Fred')
    add('Unknown', 'Hall', 'Testus mystery')
    const fetchFn = telegram()
    await sendDigest(db, cfg, WINTER, fetchFn)
    expect(sent(fetchFn).text).toBe(
      '1 plant needs a look today\n• Fred (Hall)\n1 plant needs research first\nhttp://nas.local:3000',
    )
  })

  it('sends a message for waiting plants when nothing else is due', async () => {
    add('Unknown', 'Hall', 'Testus mystery')
    add('Other', 'Hall', 'Testus mystery')
    const fetchFn = telegram()
    await sendDigest(db, cfg, WINTER, fetchFn)
    expect(sent(fetchFn).text).toBe('2 plants need research first\nhttp://nas.local:3000')
  })

  it('counts the day as done when the first look finds nothing due, also after a restart', async () => {
    const fetchFn = telegram()
    await sendDigest(db, cfg, WINTER, fetchFn)
    add('Bought tonight')
    await sendDigest(db, cfg, later(WINTER, 1), fetchFn)
    db.close()
    db = openDb(dir)
    await sendDigest(db, cfg, later(WINTER, 2), fetchFn)
    expect(fetchFn).not.toHaveBeenCalled()
    await sendDigest(db, cfg, later(WINTER, 24 * 60), fetchFn)
    expect(fetchFn).toHaveBeenCalledOnce()
  })

  it('sends one plant as plain text, with the link and previews off', async () => {
    add('<b>*Fred*_</b>', '')
    const fetchFn = telegram()
    await sendDigest(db, cfg, WINTER, fetchFn)
    const [url, init] = fetchFn.mock.calls[0]
    expect(url).toBe(`https://api.telegram.org/bot${TOKEN}/sendMessage`)
    expect(init?.method).toBe('POST')
    expect(init?.headers).toEqual({ 'content-type': 'application/json' })
    expect(sent(fetchFn)).toEqual({
      chat_id: '42',
      text: '1 plant needs a look today\n• <b>*Fred*_</b>\nhttp://nas.local:3000',
      link_preview_options: { is_disabled: true },
    })
  })

  it('lists three plants with rooms, and leaves out the link without ORIGIN', async () => {
    add('Fred', 'Hall')
    add('Ann', 'Kitchen')
    add('Bo', 'Hall')
    const fetchFn = telegram()
    await sendDigest(db, { ...cfg, origin: '' }, WINTER, fetchFn)
    expect(sent(fetchFn).text).toBe('3 plants need a look today\n• Bo (Hall)\n• Fred (Hall)\n• Ann (Kitchen)')
  })

  it('says to have plant food ready when any due plant is up for feeding', async () => {
    setPlant(db, add('Fed'), { lastFed: '2026-07-01' })
    add('Hungry')
    const fetchFn = telegram()
    await sendDigest(db, cfg, SUMMER, fetchFn)
    expect(sent(fetchFn).text).toBe(
      '2 plants need a look today\n• Fed (Hall)\n• Hungry (Hall)\nHave plant food ready.\nhttp://nas.local:3000',
    )
  })

  it('names at most 20 plants', async () => {
    for (let i = 10; i < 35; i++) add(`P${i}`)
    const fetchFn = telegram()
    await sendDigest(db, cfg, WINTER, fetchFn)
    const lines = sent(fetchFn).text.split('\n')
    expect(lines[0]).toBe('25 plants need a look today')
    expect(lines.filter((line) => line.startsWith('• '))).toHaveLength(20)
    expect(lines.slice(21)).toEqual(['and 5 more', 'http://nas.local:3000'])
  })

  it('still sends at 15:00, and only once a day, also after a restart', async () => {
    add('Fred')
    const fetchFn = telegram()
    await sendDigest(db, cfg, later(WINTER, 6 * 60), fetchFn)
    db.close()
    db = openDb(dir)
    await sendDigest(db, cfg, later(WINTER, 6 * 60 + 1), fetchFn)
    expect(fetchFn).toHaveBeenCalledOnce()
    await sendDigest(db, cfg, later(WINTER, 24 * 60), fetchFn)
    expect(fetchFn).toHaveBeenCalledTimes(2)
  })

  it('counts the day in TZ', async () => {
    add('Fred')
    const fetchFn = telegram()
    const midnight = { ...cfg, hour: 0 }
    await sendDigest(db, midnight, new Date('2026-12-24T22:59:00Z'), fetchFn)
    await sendDigest(db, midnight, new Date('2026-12-24T23:00:00Z'), fetchFn) // the 25th in Brussels
    expect(fetchFn).toHaveBeenCalledTimes(2)
  })

  it.each([
    ['refuses it', telegram(401, { ok: false, description: 'Unauthorized' }), ['Telegram answered', 401, 'Unauthorized']],
    ['answers no JSON', vi.fn<typeof fetch>(async () => new Response('<html>', { status: 502 })), ['Telegram answered', 502]],
    [
      'cannot be reached',
      vi.fn<typeof fetch>(async (url) => {
        throw new TypeError(`fetch failed: ${String(url)}`)
      }),
      ['Could not reach Telegram'],
    ],
  ])('retries after 10 minutes when Telegram %s, without logging the token', async (_, failing, line) => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    add('Fred')
    await sendDigest(db, cfg, WINTER, failing)
    expect(log.mock.calls).toEqual([line])
    const fetchFn = telegram()
    await sendDigest(db, cfg, later(WINTER, 9), fetchFn)
    expect(fetchFn).not.toHaveBeenCalled()
    await sendDigest(db, cfg, later(WINTER, 10), fetchFn)
    expect(fetchFn).toHaveBeenCalledOnce()
  })

  it('gives up after 15 seconds', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const timeout = vi.spyOn(AbortSignal, 'timeout')
    add('Fred')
    await sendDigest(db, cfg, WINTER, telegram())
    expect(timeout).toHaveBeenCalledWith(15_000)
  })

  it('does not send again when the day cannot be stored', async () => {
    add('Fred')
    const fetchFn = telegram()
    db.exec("CREATE TRIGGER full BEFORE INSERT ON settings BEGIN SELECT RAISE(ABORT, 'disk full'); END")
    await expect(sendDigest(db, cfg, WINTER, fetchFn)).rejects.toThrow('disk full')
    await sendDigest(db, cfg, later(WINTER, 1), fetchFn)
    expect(fetchFn).toHaveBeenCalledOnce()
  })
})

describe('startDigest', () => {
  function setUp(settings: Record<string, string> = {}) {
    const all = { TELEGRAM_BOT_TOKEN: TOKEN, TELEGRAM_CHAT_ID: '42', REMINDER_HOUR: '', ORIGIN: '', TZ: '', ...settings }
    for (const [name, value] of Object.entries(all)) vi.stubEnv(name, value)
    vi.useFakeTimers({ now: WINTER })
  }

  it.each(['24', '-1', '9.5', 'nine'])('refuses REMINDER_HOUR "%s"', (hour) => {
    setUp({ REMINDER_HOUR: hour })
    expect(() => startDigest(db)).toThrow('REMINDER_HOUR must be a whole hour from 0 to 23')
  })

  it.each([TOKEN, ''])('refuses an unknown TZ, with bot token "%s"', (token) => {
    setUp({ TZ: 'Mars/Olympus', TELEGRAM_BOT_TOKEN: token })
    vi.spyOn(console, 'log').mockImplementation(() => {})
    expect(() => startDigest(db)).toThrow('TZ must be a time zone such as Europe/Brussels, not "Mars/Olympus"')
  })

  it.each(['TELEGRAM_BOT_TOKEN', 'TELEGRAM_CHAT_ID'])('logs one line and sets no timer without %s', (name) => {
    setUp({ [name]: '' })
    const log = vi.spyOn(console, 'log').mockImplementation(() => {})
    startDigest(db)
    expect(log).toHaveBeenCalledOnce()
    expect(vi.getTimerCount()).toBe(0)
  })

  it('logs an unexpected error and goes on', async () => {
    setUp()
    add('Fred')
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    const fetchFn = telegram()
    vi.stubGlobal('fetch', fetchFn)
    db.exec('ALTER TABLE settings RENAME TO gone')
    const stop = startDigest(db)
    await vi.advanceTimersByTimeAsync(60_000)
    expect(log).toHaveBeenCalledWith('The daily message failed:', expect.any(Error))
    expect(fetchFn).not.toHaveBeenCalled()
    db.exec('ALTER TABLE gone RENAME TO settings')
    await vi.advanceTimersByTimeAsync(60_000)
    expect(fetchFn).toHaveBeenCalledOnce()
    await stop()
  })

  it('runs every minute, never overlaps itself, and stops after the send in flight', async () => {
    setUp()
    add('Fred')
    let answer!: (response: Response) => void
    const fetchFn = vi.fn<typeof fetch>(() => new Promise((done) => (answer = done)))
    vi.stubGlobal('fetch', fetchFn)
    const stop = startDigest(db)
    await vi.advanceTimersByTimeAsync(59_000)
    expect(fetchFn).not.toHaveBeenCalled()
    await vi.advanceTimersByTimeAsync(3 * 60_000)
    expect(fetchFn).toHaveBeenCalledOnce()
    const stopped = stop()
    expect(vi.getTimerCount()).toBe(0)
    answer(Response.json({ ok: true }))
    await stopped
    expect(db.prepare('SELECT value FROM settings').pluck().get()).toBe('2026-12-24')
  })
})
