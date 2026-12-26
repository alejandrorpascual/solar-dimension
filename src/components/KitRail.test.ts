import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { expect, test, vi } from 'vitest'
import type { Locale } from '../i18n'
import { CATALOG_SNAPSHOT } from '../lib/catalog-snapshot'
import { compute, type SizingInput, type SizingResult } from '../lib/sizing'
import { KitRail } from './KitRail'

const view = vi.hoisted(() => ({ locale: 'en' as Locale }))
vi.mock('../hooks/useLocale', async () => {
  const { getDictionary } = await import('../i18n')
  return { useLocale: () => ({ locale: view.locale, t: getDictionary(view.locale) }) }
})

const size = (input: Partial<SizingInput> = {}) => compute({ qty: { fridge: 1 }, hours: 10, volts: 48, chemistry: 'lifepo4', ...input }, CATALOG_SNAPSHOT)
/** A microwave for 8 h on 12 V 100 Ah AGM units: the bank's continuous current and the fuse need attention. */
const twoFailing = () => size({ qty: { micro: 1 }, dutyOverrides: { micro: 0.08 }, hours: 8, volts: 12, chemistry: 'agm', batteryUnit: '12-100' })

function rail(result: SizingResult, { isKitStep = true, baseline = null, locale = 'en' }: { isKitStep?: boolean; baseline?: SizingResult | null; locale?: Locale } = {}): string {
  view.locale = locale
  return renderToStaticMarkup(createElement(KitRail, { result, baseline, isKitStep, placement: 'side' }))
}

/** Each figure row as "name: value", tags out. */
const rows = (html: string) => [...html.matchAll(/<dt>(.*?)<\/dt><dd>(.*?)<\/dd>/g)].map(([, name, value]) => `${name}: ${value.replace(/<[^>]+>/g, '')}`)

test('the rail lists the kit as names and values, in English and Spanish', () => {
  expect(rows(rail(size()))).toEqual(['Running load: 150 W', 'Start-up power: 1,200 W', 'Battery: 1 × 4.8 kWh', 'Voltage: 48 V', 'Inverter: 3,000 W', 'Backup: 10 h', 'Solar: None'])
  expect(rows(rail(size(), { locale: 'es' }))).toContain('Solar: Ninguno')
})

test('nothing is sized without a load: those rows read None and the meter says what to do', () => {
  const html = rail(size({ qty: {} }))
  expect(rows(html)).toEqual(['Running load: None', 'Start-up power: None', 'Battery: None', 'Voltage: 48 V', 'Inverter: None', 'Backup: 10 h', 'Solar: None'])
  expect(html).toContain('No load yet')
})

test('a quick edit shows how far the load moved from the kit before it', () => {
  expect(rows(rail(size({ qty: { fridge: 2 } }), { baseline: size() }))[0]).toMatch(/^Running load: \+150 W.*300 W$/)
})

test('on the kit step 2 failing checks are said as a button to the checks, in English and Spanish', () => {
  expect(rail(twoFailing())).toMatch(/<button type="button" class="attn"[^>]*>.*2 checks need attention<\/span><\/button>/)
  expect(rail(twoFailing(), { locale: 'es' })).toMatch(/<button type="button" class="attn"[^>]*>.*2 verificaciones necesitan atención<\/span><\/button>/)
})

test('no attention line before the kit step, or when every check passes', () => {
  expect(rail(twoFailing(), { isKitStep: false })).not.toContain('class="attn"')
  expect(rail(size())).not.toContain('class="attn"')
})
