import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { expect, test } from 'vitest'
import { getDictionary } from '../i18n'
import type { KitCheck } from '../lib/kit-checks'
import { ChecksList, type KitNote } from './ChecksList'

const check = (id: string, status: KitCheck['status']) => ({ id, name: id, status, lines: [`${id} line`] }) as KitCheck
const html = (checks: KitCheck[], locale: 'en' | 'es' = 'en') => renderToStaticMarkup(createElement(ChecksList, { checks, t: getDictionary(locale) }))

test('when every check passes they fold to one line that says so, in English and Spanish', () => {
  const passing = [check('a', 'pass'), check('b', 'pass')]
  expect(html(passing)).toMatch(/<details class="fold"[^>]*><summary[^>]*>.*All 2 pass.*<\/summary>/)
  expect(html(passing, 'es')).toContain('Las 2 cumplen')
  expect(html(passing)).toContain('a line')
})

test('when any check needs attention the whole list stays out, with no line to open', () => {
  const mixed = html([check('a', 'pass'), check('b', 'warn')])
  expect(mixed).not.toContain('<details')
  expect(mixed).toContain('a line')
  expect(mixed).toContain('b line')
})

const withNotes = (checks: KitCheck[], notes: KitNote[]) => renderToStaticMarkup(createElement(ChecksList, { checks, notes, t: getDictionary('en') }))
const NOTE: KitNote = { key: 'n', text: 'a note' }

test('notes stay out of the fold, in the area the attention line leads to, when every check passes', () => {
  const passing = withNotes([check('a', 'pass')], [NOTE])
  expect(passing).toMatch(/^<section class="checks"[^>]*id="kit-checks"/)
  expect(passing.slice(passing.indexOf('</details>'))).toMatch(/role="status".*Notes.*a note/)
})

test('only a failing check carries the attention mark the rail counts; a note says it is a note, in English and Spanish', () => {
  const card = withNotes([check('a', 'pass'), check('b', 'warn')], [NOTE])
  expect(card.match(/cmark--warn/g)).toHaveLength(1)
  expect(card).toMatch(/class="check check--note"><span class="cmark cmark--note" role="img" aria-label="Note">/)
  expect(getDictionary('es').ui.checkNote).toBe('Nota')
})

test('notes follow the checks in one card when one needs attention, and show with no checks at all', () => {
  expect(withNotes([check('b', 'warn')], [NOTE])).toMatch(/b line.*role="status".*a note/)
  expect(withNotes([], [NOTE])).toContain('a note')
  expect(withNotes([], [])).toBe('')
})

test('the way to the voltage closes the checks that ask for it, and follows the notes when only a note does', () => {
  const card = (from: 'check' | 'note') => renderToStaticMarkup(createElement(ChecksList, {
    checks: [check('b', 'warn')], notes: [NOTE], t: getDictionary('en'), voltage: { from, onChange: () => {} },
  }))
  expect(card('check')).toMatch(/b line.*Change the battery voltage<\/button>.*Notes.*a note/)
  expect(card('note')).toMatch(/b line.*Notes.*a note.*Change the battery voltage<\/button>/)
  for (const from of ['check', 'note'] as const) expect(card(from).split('Change the battery voltage')).toHaveLength(2)
})
