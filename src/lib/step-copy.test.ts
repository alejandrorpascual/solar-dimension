import { describe, expect, test } from 'vitest'
import { getDictionary, type Locale } from '../i18n'
import { CATALOG_SNAPSHOT } from './catalog-snapshot'
import { compute, type SizingInput } from './sizing'
import { stepCopy } from './step-copy'
import { DEFAULT_QTY } from './store'

const size = (input: Partial<SizingInput> = {}) => compute({ qty: DEFAULT_QTY, hours: 10, volts: 48, chemistry: 'lifepo4', ...input }, CATALOG_SNAPSHOT)
const kitIntro = (locale: Locale, input: Partial<SizingInput> = {}, isOversize = false) => stepCopy(4, getDictionary(locale), size(input), 'Home', isOversize).intro

describe('stepCopy', () => {
  test('the kit intro counts appliances and names the units when they differ, in English and Spanish', () => {
    // The starting Home project: 6 appliances, 7 units (two phone chargers).
    expect(kitIntro('en')).toMatch(/^Backs up 6 appliances \(7 units\) for 10 hours on a 48 V /)
    expect(kitIntro('es')).toMatch(/^Respalda 6 aparatos \(7 unidades\) durante 10 horas con un banco de 48 V /)
    expect(kitIntro('en', { qty: { fridge: 1, lights: 1 } })).toMatch(/^Backs up 2 appliances for 10 hours on a 48 V /)
  })

  test('it says why the runtime is past the hours asked for, and leaves that to the oversize note where there is one', () => {
    const why = { en: 'The bank is sized for the 10 h you asked for. Batteries come whole, so these last longer.', es: 'El banco se dimensiona para las 10 h que pediste. Las baterías vienen enteras, así que estas duran más.' }
    for (const locale of ['en', 'es'] as const) {
      expect(kitIntro(locale)).toContain(why[locale])
      expect(kitIntro(locale, {}, true)).not.toContain(why[locale])
    }
  })

  test('it names the panels that refill the bank only when the kit has some', () => {
    const solar = (panels: number) => ({ solar: { roofM2: 40, panels, sunHours: 5 } })
    expect(kitIntro('en', solar(4))).toContain('4 panels')
    expect(kitIntro('en', solar(0))).not.toContain('panels')
  })

  test('an empty kit says so by the project name', () => {
    expect(kitIntro('en', { qty: {} })).toBe('Home has nothing selected yet.')
  })
})
