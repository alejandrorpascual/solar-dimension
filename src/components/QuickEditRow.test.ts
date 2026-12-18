import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { expect, test, vi } from 'vitest'
import type { Locale } from '../i18n'
import { CATALOG_SNAPSHOT } from '../lib/catalog-snapshot'
import { selectItems } from '../lib/sizing/loads'
import { QuickEditRow } from './QuickEditRow'

const view = vi.hoisted(() => ({ locale: 'en' as Locale }))
vi.mock('../hooks/useLocale', async () => {
  const { getDictionary } = await import('../i18n')
  return { useLocale: () => ({ locale: view.locale, t: getDictionary(view.locale) }) }
})

/** The line under the appliance's name in the kit's quick edit, its figures' no-break spaces read as plain ones. */
function watts(id: string, qty: number, locale: Locale = 'en'): string {
  view.locale = locale
  const [item] = selectItems(CATALOG_SNAPSHOT, { [id]: qty }, 10, {})
  const html = renderToStaticMarkup(createElement(QuickEditRow, { item: item!, name: id, onQty: () => {}, onDuty: () => {} }))
  const line = /qedit__watts">([^<]*)</.exec(html)?.[1] ?? ''
  return line.replaceAll('\u00a0', ' ')
}

test('the quick edit prints one unit\'s watts, as step 1 does, times how many there are', () => {
  expect(watts('phone', 1)).toBe('10 W')
  expect(watts('phone', 2)).toBe('2 × 10 W')
})

test('the average of several cycling units says it is of all of them, in English and Spanish', () => {
  expect(watts('fridge', 1)).toBe('150 W · ~53 W average')
  expect(watts('fridge', 2)).toBe('2 × 150 W · ~105 W average in all')
  expect(watts('fridge', 2, 'es')).toBe('2 × 150 W · ~105 W de promedio en total')
})
