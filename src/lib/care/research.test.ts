// Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
// SPDX-License-Identifier: AGPL-3.0-or-later

import { describe, expect, it } from 'vitest'
import researched from './research-answers.json' with { type: 'json' }
import { fern } from './fern.fixture.ts'
import { parseAnswer, profileSchema, researchPrompt } from './research.ts'
import type { Profile } from './types.ts'

const palm: Profile = { ...fern, species: 'Testus palm', commonName: 'Test palm' }
const wanted = ['Testus fern', 'Testus palm']
const reply = (...entries: unknown[]) => JSON.stringify(entries, null, 2)
const NOT_FOUND = "Couldn't find the answer in this text. Copy the whole reply."
const DAMAGED = 'The answer looks cut off or damaged. Ask the AI to send the complete JSON again.'

/** The message for a fern whose answer has `change` in it. */
function messageFor(change: Record<string, unknown>): string {
  const { ok, errors } = parseAnswer(reply({ ...fern, ...change }), ['Testus fern'])
  expect(ok).toEqual([])
  expect(errors.map((e) => e.species)).toEqual(['Testus fern'])
  return errors[0].message
}

describe('parseAnswer', () => {
  it('reads a plain JSON array', () => {
    expect(parseAnswer(reply(fern, palm), wanted)).toEqual({ ok: [fern, palm], errors: [] })
  })

  it('finds the array in a code fence with chat text and brackets around it', () => {
    const text = `Sure [1]! Here is what I found [see below]:\n\n\`\`\`json\n${reply(fern)}\n\`\`\`\nSources: [1] [2] {done}`
    expect(parseAnswer(text, ['Testus fern'])).toEqual({ ok: [fern], errors: [] })
  })

  it('is not confused by brackets and quotes inside the text of a field', () => {
    const odd = { ...fern, tips: 'Says "keep moist" ]} and [{ more \\' }
    expect(parseAnswer(`x ${reply(odd)} y`, ['Testus fern']).ok).toEqual([odd])
  })

  it('keeps the good entries when one is bad', () => {
    const { ok, errors } = parseAnswer(reply({ ...fern, summerDays: 1 }, palm), wanted)
    expect(ok).toEqual([palm])
    expect(errors).toEqual([{ species: 'Testus fern', message: expect.stringContaining('Days between checks in summer') }])
  })

  it('matches names ignoring case and spaces, and keeps the name as asked', () => {
    const { ok } = parseAnswer(reply({ ...fern, species: '  testus   FERN ' }), ['Testus  fern'])
    expect(ok).toEqual([{ ...fern, species: 'Testus  fern' }])
  })

  it('rejects a species that was not asked for, and reports the missing one', () => {
    const { ok, errors } = parseAnswer(reply({ ...fern, species: 'Testus cactus' }), ['Testus fern'])
    expect(ok).toEqual([])
    expect(errors.map((e) => e.species)).toEqual(['Testus cactus', 'Testus fern'])
    expect(errors[0].message).toContain('not one you asked for')
    expect(errors[1].message).toContain('not in the answer')
  })

  it.each([
    ['summerDays', [2, 90], [1, 91, 7.5, '7', null]],
    ['winterDays', [2, 90], [1, 91, 7.5]],
    ['feedDays', [7, 365], [6, 366, 30.5]],
    ['feedFrom', [1, 12], [0, 13, 4.5, 'April']],
    ['feedTo', [1, 12], [0, 13]],
    ['dripOk', [true, false], ['yes', 1, null, undefined]],
  ])('checks %s', (field, good, bad) => {
    for (const value of good as unknown[]) {
      expect(parseAnswer(reply({ ...fern, [field]: value }), ['Testus fern']).errors).toEqual([])
    }
    for (const value of bad as unknown[]) expect(messageFor({ [field]: value })).toBeTruthy()
  })

  it.each([
    ['only one source', fern.sources.slice(1)],
    ['the same page twice', [fern.sources[0], fern.sources[0]]],
    ['one page with two #parts', [fern.sources[0], { title: 'x', url: `${fern.sources[0].url}#water` }]],
    ['javascript:', [fern.sources[0], { title: 'x', url: 'javascript:alert(1)' }]],
    ['http', [fern.sources[0], { title: 'x', url: 'http://example.org/' }]],
    ['https without //', [fern.sources[0], { title: 'x', url: 'https:alert(1)' }]],
    ['no title', [fern.sources[0], { url: 'https://example.org/' }]],
  ])('refuses %s as sources', (_, sources) => {
    expect(messageFor({ sources })).toMatch(/source/i)
  })

  it('limits the length of every text and list', () => {
    const long = 'x'.repeat(1001)
    for (const field of ['commonName', 'check', 'light', 'tips']) expect(messageFor({ [field]: long })).toBeTruthy()
    for (const field of ['overwatered', 'underwatered']) {
      expect(messageFor({ [field]: [long] })).toBeTruthy()
      expect(messageFor({ [field]: Array(11).fill('sign') })).toBeTruthy()
    }
    expect(messageFor({ sources: [fern.sources[0], { title: long, url: 'https://example.org/' }] })).toBeTruthy()
    expect(messageFor({ sources: [fern.sources[0], { title: 'x', url: `https://example.org/${long}` }] })).toBeTruthy()
    expect(messageFor({ sources: Array.from({ length: 9 }, (_, i) => ({ title: 'x', url: `https://example.org/${i}` })) })).toBeTruthy()
  })

  it.each([
    '',
    'I could not search the web, sorry.',
    'See [1] and [2] {done}.',
    '[{"title": "x", "url": "https://example.org"}]',
  ])('finds no answer in %#', (text) => {
    expect(parseAnswer(text, wanted)).toEqual({ ok: [], errors: [{ species: '', message: NOT_FOUND }] })
  })

  it.each([
    ['cut off', reply(fern).slice(0, -40)],
    ['cut off early', '[{"species": "Testus fern",'],
    ['a typo', reply(fern).replace('"check":', '"check"')],
  ])('says the answer is damaged when it is %s', (_, text) => {
    expect(parseAnswer(text, ['Testus fern']).ok).toEqual([])
    expect(parseAnswer(text, ['Testus fern']).errors[0]).toEqual({ species: '', message: DAMAGED })
  })

  it('keeps the complete species of a cut-off answer and says it is damaged', () => {
    const both = reply(fern, palm)
    const { ok, errors } = parseAnswer(both.slice(0, -40), wanted)
    expect(ok).toEqual([fern])
    expect(errors.map((e) => e.species)).toEqual(['', 'Testus palm'])
  })

  it('reads single objects outside an array', () => {
    const text = `${JSON.stringify(fern)}\nand\n${JSON.stringify(palm)}`
    expect(parseAnswer(text, wanted)).toEqual({ ok: [fern, palm], errors: [] })
  })

  it('reads an array wrapped in an object', () => {
    expect(parseAnswer(JSON.stringify({ plants: [fern, palm] }), wanted)).toEqual({ ok: [fern, palm], errors: [] })
  })

  it('reads the reply from a paste of the whole chat, request and all', () => {
    const three = [...wanted, 'Testus moss']
    const chat = `${researchPrompt(three)}\n\n${reply(fern, palm, { ...fern, species: 'Testus moss' })}`
    const { ok, errors } = parseAnswer(chat, three)
    expect(ok.map((p) => p.species)).toEqual(three)
    expect(errors).toEqual([])
  })

  it('reads one fenced array per species', () => {
    const three = [...wanted, 'Testus moss']
    const chat = three.map((species) => `For ${species}:\n\`\`\`json\n${reply({ ...fern, species })}\n\`\`\``).join('\n\n')
    const { ok, errors } = parseAnswer(chat, three)
    expect(ok.map((p) => p.species)).toEqual(three)
    expect(errors).toEqual([])
  })

  it('takes a later correction, and a good entry over a bad one', () => {
    const bad = { ...fern, summerDays: 1 }
    const corrected = { ...fern, summerDays: 8 }
    for (const entries of [
      [bad, corrected],
      [fern, corrected],
      [corrected, bad],
    ]) {
      const text = entries.map((e) => reply(e)).join('\nSorry, again:\n')
      expect(parseAnswer(text, ['Testus fern'])).toEqual({ ok: [corrected], errors: [] })
    }
  })

  it('mentions an entry that was not asked for only once', () => {
    const cactus = { ...fern, species: 'Testus cactus' }
    expect(parseAnswer(reply(cactus, cactus, fern), ['Testus fern']).errors).toHaveLength(1)
  })

  it.each(['[{', '{"', '[{"a":', '[{]', '[{}]', '{"a":{}}', '[{"'])('gets through 200 kB of %s quickly', (piece) => {
    const started = performance.now()
    parseAnswer(piece.repeat(Math.floor(199_000 / piece.length)), wanted)
    expect(performance.now() - started).toBeLessThan(1000)
  })

  it('is not stopped by the many source lists before the answer', () => {
    const text = reply(fern.sources).repeat(100) + reply(fern)
    expect(parseAnswer(text, ['Testus fern']).ok).toEqual([fern])
  })

  it('refuses more than 200 kB', () => {
    const { ok, errors } = parseAnswer(reply(fern) + ' '.repeat(200_000), ['Testus fern'])
    expect(ok).toEqual([])
    expect(errors[0].message).toContain('too long')
  })
})

// Answers to the request, written from real pages with web search.
it('accepts the researched answers for three real species', () => {
  const names = researched.map((p) => p.species)
  expect(parseAnswer(JSON.stringify(researched), names)).toEqual({ ok: researched, errors: [] })
})

describe('researchPrompt', () => {
  it('lists the species and shows an example the parser accepts', () => {
    const prompt = researchPrompt(['Testus fern', 'Testus palm'])
    expect(prompt).toContain('- Testus fern\n- Testus palm')
    const example = parseAnswer(prompt, ['Exampleplant fictus'])
    expect(example.errors).toEqual([])
    expect(Object.keys(example.ok[0])).toEqual(Object.keys(profileSchema.shape))
  })
})
