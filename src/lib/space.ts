import { fmtNumberUpTo } from '../i18n/format'
import type { Locale } from '../i18n'
import { parseAmount } from './parse-amount'

/** The units a space can be typed in, and the square metres in one of each. */
export const SPACE_UNITS = { m2: 1, ft2: 0.092_903_04, acre: 4_046.856_422_4, ha: 10_000 } as const
export type SpaceUnit = keyof typeof SPACE_UNITS
export const SPACE_UNIT_IDS = ['m2', 'ft2', 'acre', 'ha'] as const satisfies readonly SpaceUnit[]

export const toM2 = (amount: number, unit: SpaceUnit): number => amount * SPACE_UNITS[unit]
export const fromM2 = (m2: number, unit: SpaceUnit): number => m2 / SPACE_UNITS[unit]

/** Below this many of its unit a space reads better in square metres: 65 m², not 0.02 acres. */
const SMALLEST_SHOWN = 0.1
export const shownUnit = (m2: number, unit: SpaceUnit): SpaceUnit => (fromM2(m2, unit) < SMALLEST_SHOWN ? 'm2' : unit)

/** The number alone, as short as its size allows: "1,000", "80.5", "2.92", "0.004". */
export function fmtSpaceNumber(m2: number, unit: SpaceUnit, locale: Locale): string {
  const n = fromM2(m2, unit)
  return fmtNumberUpTo(n, n < SMALLEST_SHOWN ? 4 : n < 10 ? 2 : n < 100 ? 1 : 0, locale)
}

/** A typed number in either convention. "0.125" is a fraction: nobody groups thousands after a lone zero. */
export function parseQuantity(text: string): number | null {
  const trimmed = text.trim()
  if (/^0[.,]\d+$/.test(trimmed)) return Number(trimmed.replace(',', '.'))
  return parseAmount(trimmed)
}

/** A typed price of one watt: always small, so its one separator is the decimal point, "1.125" included. */
export function parseUnitPrice(text: string): number | null {
  const trimmed = text.trim()
  return /^\d+[.,]\d+$/.test(trimmed) ? Number(trimmed.replace(',', '.')) : parseAmount(trimmed)
}
