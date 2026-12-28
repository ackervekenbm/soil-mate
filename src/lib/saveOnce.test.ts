// Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
// SPDX-License-Identifier: AGPL-3.0-or-later

import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { saveOnce } from './saveOnce.ts'

type Input = Parameters<ReturnType<typeof saveOnce>>[0]
type Done = (opts: { result: object; update: () => Promise<void> }) => Promise<void>

const page = { pathname: '/plants/1' }
beforeEach(() => {
  page.pathname = '/plants/1'
  vi.stubGlobal('location', page)
})
afterEach(() => {
  vi.unstubAllGlobals()
})

function setup() {
  const report = vi.fn()
  const saved = vi.fn()
  const submit = saveOnce(report, saved)
  const cancel = vi.fn()
  const formElement = { isConnected: true }
  return { report, saved, cancel, formElement, tap: () => submit({ cancel, formElement } as unknown as Input) as unknown as Done | undefined }
}

it('sends a second tap only after the first is answered', async () => {
  const { tap, cancel, saved } = setup()
  const done = tap()!
  expect(tap()).toBeUndefined()
  expect(cancel).toHaveBeenCalledOnce()

  let finish = () => {}
  const answered = done({ result: { type: 'success' }, update: () => new Promise((ready) => (finish = ready)) })
  tap() // the page is still being brought up to date
  expect(cancel).toHaveBeenCalledTimes(2)
  finish()
  await answered
  expect(saved).toHaveBeenCalledOnce()
  expect(tap()).toBeTypeOf('function')
})

const UNSURE = 'This may not have been saved. Check your connection and try again.'

it('says when a save takes long, and when it is over', async () => {
  vi.useFakeTimers()
  try {
    const slow = vi.fn()
    const done = saveOnce(vi.fn(), undefined, slow)({ cancel: vi.fn() } as unknown as Input) as unknown as Done
    vi.advanceTimersByTime(900)
    expect(slow).not.toHaveBeenCalled()
    vi.advanceTimersByTime(200)
    expect(slow.mock.calls).toEqual([[true]])
    await done({ result: { type: 'success' }, update: async () => {} })
    expect(slow.mock.calls).toEqual([[true], [false]])
  } finally {
    vi.useRealTimers()
  }
})

it.each([
  // No connection: SvelteKit makes this one itself. The server may have saved it, and only its answer got lost.
  [{ type: 'error', error: { status: 500, message: 'Internal Error' } }, UNSURE],
  [{ type: 'error', status: 500, error: { status: 500, message: 'Internal Error' } }, UNSURE],
  [{ type: 'error', status: 404, error: { status: 404, message: 'There is no such plant.' } }, 'Not saved. There is no such plant.'],
  // A proxy over HTTP/2 gives no text.
  [{ type: 'error', error: { status: 413, message: '' } }, 'Not saved. The server answered 413.'],
  // Refused before the action ran, by the ORIGIN check or a proxy: only the error has the status.
  [{ type: 'error', error: { status: 403, message: 'Cross-site POST form submissions are forbidden' } }, 'Not saved. Cross-site POST form submissions are forbidden'],
])('keeps the page after a failed save and says why', async (result, problem) => {
  const { tap, report, saved, cancel } = setup()
  const update = vi.fn()
  await tap()!({ result, update })
  expect(update).not.toHaveBeenCalled()
  expect(saved).not.toHaveBeenCalled()
  expect(report).toHaveBeenLastCalledWith(problem)

  tap()
  expect(cancel).not.toHaveBeenCalled()
  expect(report).toHaveBeenLastCalledWith('')
})

it('keeps the fields after a save, as a reset would bring back the values from before it', async () => {
  const { tap } = setup()
  const update = vi.fn()
  await tap()!({ result: { type: 'success' }, update })
  expect(update).toHaveBeenCalledWith({ reset: false })
})

it('leaves the user where they went during a slow save, and can save again', async () => {
  const { tap, saved } = setup()
  const update = vi.fn()
  const done = tap()!
  page.pathname = '/plants/2'
  await done({ result: { type: 'success' }, update })
  expect(update).not.toHaveBeenCalled()
  expect(saved).not.toHaveBeenCalled()
  expect(tap()).toBeTypeOf('function')
})

it('follows a redirect only from a form that is still on the page', async () => {
  const { tap, formElement } = setup()
  const update = vi.fn()
  await tap()!({ result: { type: 'redirect' }, update })
  expect(update).toHaveBeenCalledOnce()
  const done = tap()!
  formElement.isConnected = false // left, and came back to a new form at the same address
  await done({ result: { type: 'redirect' }, update })
  expect(update).toHaveBeenCalledOnce()
})
