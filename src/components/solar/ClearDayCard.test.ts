import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { expect, test, vi } from 'vitest'
import { CATALOG_SNAPSHOT } from '../../lib/catalog-snapshot'
import { compute, type SizingResult } from '../../lib/sizing'
import { ClearDayCard } from './ClearDayCard'

vi.mock('../../hooks/useLocale', async () => {
  const { getDictionary } = await import('../../i18n')
  return { useLocale: () => ({ locale: 'en', t: getDictionary('en') }) }
})

const withPanels = (panels: number) =>
  compute({ qty: { fridge: 1, lights: 1 }, hours: 10, volts: 48, chemistry: 'lifepo4', solar: { roofM2: 40, panels, sunHours: 5 } }, CATALOG_SNAPSHOT)

/** Where the fill stops and where the day's-use mark stands, as shares of the bar. */
function bar(result: SizingResult, coverRatio: number): { fill: number; mark: number } {
  const html = renderToStaticMarkup(createElement(ClearDayCard, { result: { ...result, solar: { ...result.solar!, coverRatio } } }))
  return { fill: Number(/scaleX\(([\d.]+)\)/.exec(html)?.[1]), mark: Number(/left:(\d+)%/.exec(html)?.[1]) / 100 }
}

test('the bar agrees with the figure over it: short of the mark under 100%, on it at 100%, past it above', () => {
  const result = withPanels(4)
  const short = bar(result, 0.95)
  expect(short.fill).toBeLessThan(short.mark)
  expect(short.fill / short.mark).toBeCloseTo(0.95, 2)
  expect(bar(result, 1).fill).toBeCloseTo(short.mark, 2)
  expect(bar(result, 1.2).fill).toBeGreaterThan(short.mark)
})

test('a share far over a day of use fills the bar and goes no further', () => {
  expect(bar(withPanels(4), 2.27).fill).toBe(1)
})
