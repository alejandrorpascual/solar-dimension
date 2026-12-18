import { expect, test } from 'vitest'
import { keepUnits } from './keep-units'

/** A no-break space shown as "_". */
const shown = (text: string) => keepUnits(text).replaceAll(' ', '_')

test('a figure keeps its unit, in English and Spanish', () => {
  expect(shown('14.7 kW start-up power, 1,515 W, 8.2 kWh usable on a 12 V bank')).toBe('14.7_kW start-up power, 1,515_W, 8.2_kWh usable on a 12_V bank')
  expect(shown('El cable soporta 230 A tras la corrección (30 °C), 2/0 AWG (67.4 mm²), 1 m cada uno')).toBe('El cable soporta 230_A tras la corrección (30_°C), 2/0_AWG (67.4_mm²), 1_m cada uno')
  expect(shown('for 10 hours; durante 10 horas; 5 s.')).toBe('for 10_hours; durante 10_horas; 5_s.')
})

test('a figure before any other word stays free to wrap', () => {
  const free = '6 appliances (7 units), 2 strings of 6 in series, 4 panels, 400 amps, 3 Ventanas'
  expect(keepUnits(free)).toBe(free)
})
