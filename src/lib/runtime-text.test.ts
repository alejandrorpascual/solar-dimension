import { expect, test } from 'vitest'
import { getDictionary } from '../i18n'
import { CATALOG_SNAPSHOT } from './catalog-snapshot'
import { runtimeStatus, runtimeVerdict } from './runtime-text'
import { compute } from './sizing'

const en = getDictionary('en')
const es = getDictionary('es')

test('the verdict says whether the battery lasts the hours asked for, with one hour in the singular', () => {
  expect(runtimeVerdict(en, 16.6, 10)).toBe('Covers the 10 hours you asked for.')
  expect(runtimeVerdict(en, 9.4, 10)).toBe('Short of the 10 hours you asked for.')
  expect(runtimeVerdict(en, 3, 1)).toBe('Covers the hour you asked for.')
  expect(runtimeVerdict(es, 9.4, 10)).toBe('No llega a las 10 horas que pediste.')
})

test('a runtime that prints as the hours asked for counts as covering them', () => {
  expect(runtimeVerdict(en, 9.96, 10)).toBe('Covers the 10 hours you asked for.')
})

test('the status reads the meter as a sentence, and says when there is no load', () => {
  const kit = (qty: Record<string, number>) => compute({ qty, hours: 10, volts: 48, chemistry: 'lifepo4' }, CATALOG_SNAPSHOT)
  expect(runtimeStatus(en, kit({ fridge: 1 }), 'en')).toMatch(/^About [\d.]+ hours of runtime\. Covers the 10 hours you asked for\.$/)
  expect(runtimeStatus(en, kit({}), 'en')).toBe('No load yet')
})
