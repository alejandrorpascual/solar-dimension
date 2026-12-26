import { expect, test } from 'vitest'
import { CATALOG_SNAPSHOT } from './catalog-snapshot'
import { windowWatts, type HomeUse } from './home-use'
import { compute } from './sizing'

/** Heavy from six in the evening to six in the morning, as a home with night air conditioning is. */
const hourlyWatts = [5800, 3100, 4500, 5900].flatMap((w) => Array<number>(6).fill(w))
const use: HomeUse = { hourlyWatts, isPeakGuessed: true }

test('a cut is taken at its worst time, past midnight too', () => {
  expect(windowWatts(use, 6)).toBe(5900)
  expect(windowWatts(use, 10)).toBeCloseTo((6 * 5900 + 4 * 5800) / 10)
  expect(windowWatts(use, 24)).toBe(4825)
  expect(windowWatts(use, 30)).toBeCloseTo((24 * 4825 + 6 * 5900) / 30)
})

test('one figure for every hour is the same at any length', () => {
  const flat = { hourlyWatts: [3500], isPeakGuessed: false }
  expect([1, 10, 24, 72].map((h) => windowWatts(flat, h))).toEqual([3500, 3500, 3500, 3500])
})

test('the engine works the energy out again when the hours change, whatever share was saved', () => {
  const sized = (hours: number) => compute({
    qty: { x: 1 }, custom: [{ id: 'x', name: 'Home', watts: 6600, surge: 6600, note: '', duty: 0.1, use }], hours, volts: 48, chemistry: 'lifepo4', solar: null,
  }, CATALOG_SNAPSHOT)
  expect(sized(10).items[0]).toMatchObject({ totalWatts: 6600, wh: 58600 })
  expect(sized(24).items[0]).toMatchObject({ wh: 115800 })
  expect(sized(10).warnings.map((w) => w.code)).toContain('homeUse')
  expect(sized(10).warnings.map((w) => w.code)).not.toContain('dominantLoad')
})
