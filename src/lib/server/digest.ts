// Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
// SPDX-License-Identifier: AGPL-3.0-or-later

import { today } from '../care/dates.ts'
import { feedDue } from '../care/schedule.ts'
import type { Db } from './db.ts'
import { env, timeZone } from './env.ts'
import { duePlants, listPlants } from './plants.ts'
import { getProfile } from './species.ts'

const EVERY_MS = 60_000
const RETRY_MS = 10 * 60_000
const TIMEOUT_MS = 15_000
const MOST_NAMED = 20
const SENT_KEY = 'digestSent' // the last day that is done: message accepted by Telegram, or nothing due

export interface DigestConfig {
  token: string
  chatId: string
  origin: string // empty for a message without a link
  hour: number // 0 to 23, in tz
  tz: string
}

// In memory too: a day that could not be stored must not mean a message every minute.
const memory = new WeakMap<Db, { sentDay?: string; retryAt?: number }>()

const hourIn = (tz: string, now: Date) =>
  Number(new Intl.DateTimeFormat('en-GB', { timeZone: tz, hour: '2-digit', hourCycle: 'h23' }).format(now))

function message(db: Db, day: string, origin: string): string | null {
  const due = duePlants(db, day).filter((plant) => plant.lastWatered !== day)
  const waiting = listPlants(db).filter((plant) => plant.nextCheck === null).length
  if (!due.length && !waiting) return null
  const lines: string[] = []
  if (due.length) lines.push(due.length === 1 ? '1 plant needs a look today' : `${due.length} plants need a look today`)
  for (const { name, room } of due.slice(0, MOST_NAMED)) lines.push(room ? `• ${name} (${room})` : `• ${name}`)
  if (due.length > MOST_NAMED) lines.push(`and ${due.length - MOST_NAMED} more`)
  if (waiting) lines.push(waiting === 1 ? '1 plant needs research first' : `${waiting} plants need research first`)
  const feeding = due.some((plant) => {
    const profile = getProfile(db, plant.species)
    return profile !== null && feedDue(plant, profile, day)
  })
  if (feeding) lines.push('Have plant food ready.')
  if (origin) lines.push(origin)
  return lines.join('\n')
}

/** True when Telegram accepted the message. Never throws. */
async function post({ token, chatId }: DigestConfig, text: string, fetchFn: typeof fetch): Promise<boolean> {
  // Only ever the status and Telegram's own words: the address holds the token.
  try {
    // https://core.telegram.org/bots/api#sendmessage
    const response = await fetchFn(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ chat_id: chatId, text, link_preview_options: { is_disabled: true } }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    })
    if (response.ok) return true
    const body = (await response.json().catch(() => null)) as { description?: unknown } | null
    const description = typeof body?.description === 'string' ? [body.description] : []
    console.error('Telegram answered', response.status, ...description)
  } catch {
    console.error('Could not reach Telegram')
  }
  return false
}

/** Sends today's message, once, from the set hour on. A first look with nothing due is that day's look. */
export async function sendDigest(db: Db, cfg: DigestConfig, now: Date, fetchFn: typeof fetch = fetch): Promise<void> {
  const state = memory.get(db) ?? {}
  memory.set(db, state)
  const day = today(cfg.tz, now)
  if (hourIn(cfg.tz, now) < cfg.hour || now.getTime() < (state.retryAt ?? 0)) return
  const stored = db.prepare('SELECT value FROM settings WHERE key = ?').pluck().get(SENT_KEY)
  if (state.sentDay === day || stored === day) return
  const text = message(db, day, cfg.origin)
  if (text && !(await post(cfg, text, fetchFn))) {
    state.retryAt = now.getTime() + RETRY_MS
    return
  }
  state.sentDay = day
  db.prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value').run(
    SENT_KEY,
    day,
  )
}

/**
 * Looks every minute whether the message is due. Returns how to stop,
 * which resolves once a send in flight is done with the database.
 */
export function startDigest(db: Db): () => Promise<void> {
  const hour = env('REMINDER_HOUR', '9')
  if (!/^\d{1,2}$/.test(hour) || Number(hour) > 23) {
    throw new Error(`REMINDER_HOUR must be a whole hour from 0 to 23, not "${hour}".`)
  }
  const tz = timeZone()
  try {
    hourIn(tz, new Date())
  } catch {
    throw new Error(`TZ must be a time zone such as Europe/Brussels, not "${tz}".`)
  }
  const cfg: DigestConfig = {
    token: env('TELEGRAM_BOT_TOKEN', ''),
    chatId: env('TELEGRAM_CHAT_ID', ''),
    origin: env('ORIGIN', ''),
    hour: Number(hour),
    tz,
  }
  if (!cfg.token || !cfg.chatId) {
    console.log('No daily Telegram message: set TELEGRAM_BOT_TOKEN and TELEGRAM_CHAT_ID to get one.')
    return async () => {}
  }
  let running: Promise<void> | undefined
  const timer = setInterval(() => {
    running ??= sendDigest(db, cfg, new Date())
      .catch((error) => console.error('The daily message failed:', error))
      .finally(() => (running = undefined))
  }, EVERY_MS).unref()
  return async () => {
    clearInterval(timer)
    await running
  }
}
