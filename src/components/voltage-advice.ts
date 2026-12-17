import { VOLTAGES } from '../lib/catalog'
import type { SizingResult, WarningCode } from '../lib/sizing'

/** Warnings whose wording offers a higher battery voltage as a way out. */
const HIGHER_VOLTAGE_HELPS: ReadonlySet<WarningCode> = new Set<WarningCode>(['parallelStrings', 'bankDischarge', 'fuseAboveCable', 'cableDrop'])
/** Warnings that name the voltage to go to, and leave it out when none would help. */
const NAMES_NEXT_VOLTAGE: ReadonlySet<WarningCode> = new Set<WarningCode>(['highCurrent', 'cableUndersized'])
const TOP_VOLTAGE = Math.max(...VOLTAGES)

/** Where the advice to change the battery voltage stands: in a failing check, or only in a note under them. */
export type VoltageAdvice = 'check' | 'note'

/**
 * Where the kit tells the reader to change the battery voltage, or null where nothing does, read from the warnings'
 * codes and never from their text. A failing check comes before the inverter's note. At the highest voltage there is no
 * higher one to offer, so only that note counts there.
 */
export function voltageAdvice({ warnings, volts }: Pick<SizingResult, 'warnings' | 'volts'>): VoltageAdvice | null {
  const isInCheck = warnings.some(({ code, params }) =>
    (HIGHER_VOLTAGE_HELPS.has(code) && volts < TOP_VOLTAGE)
    || (NAMES_NEXT_VOLTAGE.has(code) && Boolean(params.nextVolts)))
  if (isInCheck) return 'check'
  return warnings.some(({ code }) => code === 'inverterVoltage') ? 'note' : null
}
