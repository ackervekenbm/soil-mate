// Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
// SPDX-License-Identifier: AGPL-3.0-or-later

import { expect, it, vi } from 'vitest'
import { saveOnce } from './saveOnce.ts'

type Input = Parameters<ReturnType<typeof saveOnce>>[0]
type Done = (opts: { result: object; update: () => Promise<void> }) => Promise<void>

function setup() {
  const report = vi.fn()
  const saved = vi.fn()
  const submit = saveOnce(report, saved)
  const cancel = vi.fn()
  return { report, saved, cancel, tap: () => submit({ cancel } as unknown as Input) as unknown as Done | undefined }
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

it.each([
  [{ type: 'error', error: { message: 'Internal Error' } }, 'Not saved. Check your connection and try again.'],
  [{ type: 'error', status: 404, error: { message: 'There is no such plant.' } }, 'Not saved. There is no such plant.'],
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
