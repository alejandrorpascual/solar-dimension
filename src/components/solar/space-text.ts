import type { Dictionary, UiKey } from '../../i18n'
import { fmtSpaceNumber, fromM2, shownUnit, SPACE_UNITS, type SpaceUnit } from '../../lib/space'

const UNIT_KEYS = { m2: ['unitM2', 'unitM2'], ft2: ['unitFt2', 'unitFt2'], acre: ['unitAcreOne', 'unitAcreMany'], ha: ['unitHaOne', 'unitHaMany'] } as const satisfies Record<SpaceUnit, readonly [UiKey, UiKey]>

export const unitName = (t: Dictionary, unit: SpaceUnit, amount: number): string => t.ui[UNIT_KEYS[unit][amount === 1 ? 0 : 1]]

/** "2.92 acres", "65 m²": a space in the reader's unit, or in square metres where that unit would round it to nothing. */
export function spaceText(t: Dictionary, m2: number, unit: SpaceUnit): string {
  const shown = shownUnit(m2, unit)
  return `${fmtSpaceNumber(m2, shown, t.locale)} ${unitName(t, shown, fromM2(m2, shown))}`
}

export const squareText = (t: Dictionary, square: number, unit: SpaceUnit): string => spaceText(t, square * SPACE_UNITS[unit], unit)
