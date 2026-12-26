import { describe, expect, test } from 'vitest'
import { getDictionary, type Locale } from '../i18n'
import { CATALOG_SNAPSHOT } from './catalog-snapshot'
import { bankLayout, kitScene, panelLayout } from './kit-scene'
import { sceneCaptions } from './kit-scene-captions'
import { compute } from './sizing'

type ComputeInput = Parameters<typeof compute>[0]

const lithium48 = { unitV: 48, unitWh: 4800 }
const bank = (series: number, parallel: number, unit: { unitV: number; unitWh: number }, isAgm = false) => bankLayout({ count: series * parallel, series, parallel, ...unit }, isAgm)
const HOME: ComputeInput = { qty: { fridge: 1, lights: 1 }, hours: 10, volts: 48, chemistry: 'lifepo4' }
const size = (input: Partial<ComputeInput>) => compute({ ...HOME, ...input }, CATALOG_SNAPSHOT)

describe('the bank as drawn', () => {
  test('batteries wired in series share a shelf, one shelf for each string', () => {
    expect(bank(4, 2, { unitV: 12, unitWh: 1200 })).toMatchObject({ form: 'block', cols: 4, rows: 2, shown: 8, isPart: false })
  })
  test('big 48 V batteries stand side by side, six to a row', () => {
    expect(bank(1, 3, lithium48)).toMatchObject({ form: 'cabinet', cols: 3, rows: 1, shown: 3, isPart: false })
    expect(bank(1, 8, lithium48)).toMatchObject({ cols: 6, rows: 2, shown: 8, isPart: false })
  })
  test('small 48 V and 24 V lithium batteries stack in a rack', () => {
    expect(bank(1, 3, { unitV: 24, unitWh: 2400 })).toMatchObject({ form: 'module', cols: 1, rows: 3, isPart: false })
  })
  test('a 6 V golf-cart battery is a small block, and lead-acid never a cabinet', () => {
    expect(bank(8, 1, { unitV: 6, unitWh: 1350 }, true).form).toBe('smallBlock')
    expect(bank(1, 1, { unitV: 48, unitWh: 5000 }, true).form).toBe('block')
  })
  test.each([[1, 300, lithium48], [1, 40, { unitV: 24, unitWh: 2400 }], [4, 6, { unitV: 12, unitWh: 1200 }], [16, 2, { unitV: 3, unitWh: 900 }]] as const)('%i in series by %i in parallel is drawn in part, at most 16', (series, parallel, unit) => {
    const drawn = bank(series, parallel, unit)
    expect(drawn.isPart).toBe(true)
    expect(drawn.shown).toBeGreaterThan(0)
    expect(drawn.shown).toBeLessThanOrEqual(16)
    expect(drawn.shown).toBe(drawn.cols * drawn.rows)
  })
})

test.each([[1, 1, 1, false], [6, 6, 1, false], [7, 7, 1, false], [8, 4, 2, false], [12, 6, 2, false], [13, 4, 2, true], [166, 4, 2, true]])('%i panels are drawn as %i by %i', (panels, cols, rows, isPart) => {
  expect(panelLayout(panels)).toEqual({ cols, rows, shown: cols * rows, isPart })
})

describe('the kit as drawn', () => {
  test('nothing is drawn or named before there is a load', () => {
    const empty = size({ qty: {} })
    expect(kitScene(empty)).toBeNull()
    expect(sceneCaptions(empty, getDictionary('en'), 'en')).toBeNull()
  })
  test('panels are drawn only when the kit has them, and not past what a kit can take', () => {
    const solar = (panels: number) => kitScene(size({ solar: { roofM2: 100000, panels, sunHours: 5 } }))?.panels
    expect(kitScene(size({}))?.panels).toBeNull()
    expect(solar(4)).toEqual({ cols: 4, rows: 1, shown: 4, isPart: false })
    expect(solar(5000)).toBeNull()
  })
})

describe('the words by the drawing', () => {
  const words = (locale: Locale, input: Partial<ComputeInput>) => sceneCaptions(size(input), getDictionary(locale), locale)
  test('one battery and one inverter say their size once', () => {
    expect(words('en', {})).toEqual({
      panels: null,
      battery: { total: '4.8 kWh', name: 'Lithium battery', details: ['48 V · 100 Ah'], badge: null },
      inverter: { total: '3.0 kW', name: 'Inverter', details: [], badge: null },
    })
  })
  test('panels past the twelve that are drawn whole carry their count, in both languages', () => {
    const solar = { roofM2: 1000, panels: 20, sunHours: 5 }
    expect(words('en', { solar })?.panels).toEqual({ total: '11.0 kW', name: 'Solar panels', details: ['20 × 550 W'], badge: '20 in total' })
    expect(words('es', { solar })?.panels).toEqual({ total: '11.0 kW', name: 'Paneles solares', details: ['20 × 550 W'], badge: '20 en total' })
  })
  test('a bank of several says what each battery is', () => {
    const battery = words('es', { hours: 48, qty: { fridge: 2, router: 18 }, chemistry: 'agm' })?.battery
    expect(battery?.name).toMatch(/^\d+ baterías AGM$/)
    expect(battery?.details[1]).toBe('1.35 kWh · 6 V · 225 Ah cada una')
  })
})
