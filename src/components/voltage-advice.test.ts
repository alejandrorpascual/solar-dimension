import { expect, test } from 'vitest'
import { getDictionary } from '../i18n'
import type { Voltage } from '../lib/catalog'
import type { Warning, WarningCode } from '../lib/sizing'
import { voltageAdvice } from './voltage-advice'

const advises = (code: WarningCode, volts: Voltage, params: Warning['params'] = {}) => voltageAdvice({ volts, warnings: [{ code, params }] })

test('a warning that offers a higher voltage counts while there is a higher one', () => {
  for (const code of ['parallelStrings', 'bankDischarge', 'fuseAboveCable', 'cableDrop'] as const) {
    expect(advises(code, 12), code).toBe('check')
    expect(advises(code, 48), code).toBeNull()
  }
})

test('a warning that names the next voltage counts only when it names one', () => {
  for (const code of ['highCurrent', 'cableUndersized'] as const) {
    expect(advises(code, 12, { nextVolts: 24 }), code).toBe('check')
    expect(advises(code, 48, { nextVolts: null }), code).toBeNull()
  }
})

test('an inverter that is not made for the bank voltage counts at every voltage, as a note', () => {
  expect(advises('inverterVoltage', 48)).toBe('note')
})

test('a failing check that asks for the voltage comes before the note about the inverter', () => {
  expect(voltageAdvice({ volts: 12, warnings: [{ code: 'inverterVoltage', params: {} }, { code: 'cableDrop', params: {} }] })).toBe('check')
})

test('a warning with no word about the voltage never counts, and neither does a kit with none', () => {
  for (const code of ['dominantLoad', 'surgeDuration', 'bankPeak', 'startupDrop', 'roofLimited'] as const) expect(advises(code, 12), code).toBeNull()
  expect(voltageAdvice({ volts: 12, warnings: [] })).toBeNull()
})

test('every warning that counts says so in its own words, so the button never stands under unrelated advice', () => {
  const params = { nextVolts: 24 as const, conductor: 'mainCable' as const, voltsList: '48' }
  for (const code of ['inverterVoltage', 'parallelStrings', 'bankDischarge', 'fuseAboveCable', 'cableDrop', 'highCurrent', 'cableUndersized'] as const) {
    expect(getDictionary('en').warnings[code]({ ...params }), code).toMatch(/voltage|Consider 24 V/)
  }
})
