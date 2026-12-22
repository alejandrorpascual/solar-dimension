import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { expect, test, vi } from 'vitest'
import { CATALOG_SNAPSHOT } from '../../lib/catalog-snapshot'
import type { SolarPlace } from '../../lib/solar'
import { compute } from '../../lib/sizing'
import { SolarFigures } from './SolarFigures'
import { SolarMap } from './SolarMap'

vi.mock('../../hooks/useLocale', async () => {
  const { getDictionary } = await import('../../i18n')
  return { useLocale: () => ({ locale: 'en', t: getDictionary('en') }) }
})

const pick = (panels: number, roofM2 = 40, place: SolarPlace = 'roof') =>
  compute({ qty: { fridge: 1, lights: 1 }, hours: 10, volts: 48, chemistry: 'lifepo4', solar: { roofM2, panels, sunHours: 5, place } }, CATALOG_SNAPSHOT).solar!
const plain = (html: string) => html.replace(/<[^>]+>/g, ' ').replaceAll('&#x27;', "'").replace(/[\s\u00a0\u202f]+/g, ' ')
const figures = (solar: ReturnType<typeof pick>) => plain(renderToStaticMarkup(createElement(SolarFigures, { solar })))
const map = (solar: ReturnType<typeof pick>) => renderToStaticMarkup(createElement(SolarMap, { solar, unit: 'acre', onPanels: () => {} }))

test('a home array reads in percent of a day and hours of sun', () => {
  const text = figures({ ...pick(4), coverRatio: 1.52, refillHours: 4, refillsInOneDay: true })
  expect(text).toContain('2.2 kW')
  expect(text).toContain("Of a day's use 152%")
  expect(text).toMatch(/Battery full after (~|about )?4 ?h.* of sun/)
})

test('a refill that takes more than a day reads in sunny days, and a farm reads in times a day of use', () => {
  expect(figures({ ...pick(2), refillsInOneDay: false, refillDays: 2.4 })).toContain('2.4 sunny days')
  const farm = figures({ ...pick(1815, 4_000_000, 'land'), coverRatio: 812, refillHours: 0.02, refillsInOneDay: true })
  expect(farm).toContain('times over 812×')
  expect(farm).toContain('Minutes of sun')
})

test('a roof is places to tap; a farm is a map to zoom into, with no place buttons', () => {
  const roof = map(pick(4))
  expect(roof.match(/class="tile"/g)).toHaveLength(12)
  expect(roof.match(/class="tile" aria-pressed="true"/g)).toHaveLength(4)
  expect(roof).not.toContain('map__zoom')
  const farm = map(pick(1815, 4_046_856, 'land'))
  expect(farm).not.toContain('class="tile"')
  expect(farm).toContain('map__zoom')
  expect(plain(farm)).toContain('1,815 panels, drawn to scale on 1,000 acres')
})
