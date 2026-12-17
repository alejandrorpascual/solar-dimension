import { VOLTAGES } from '../lib/catalog'
import type { SizingResult, WarningCode } from '../lib/sizing'

/** Warnings whose wording offers a higher battery voltage as a way out. */
const HIGHER_VOLTAGE_HELPS: ReadonlySet<WarningCode> = new Set<WarningCode>(['parallelStrings', 'bankDischarge', 'fuseAboveCable', 'cableDrop'])
/** Warnings that name the voltage to go to, and leave it out when none would help. */
const NAMES_NEXT_VOLTAGE: ReadonlySet<WarningCode> = new Set<WarningCode>(['highCurrent', 'cableUndersized'])
const TOP_VOLTAGE = Math.max(...VOLTAGES)

/**
 * Whether a failing check or a note tells the reader to change the battery voltage, read from the warnings' codes and
 * never from their text. At the highest voltage there is no higher one to offer, so only the inverter's own voltage
 * counts there.
 */
export function advisesVoltage({ warnings, volts }: Pick<SizingResult, 'warnings' | 'volts'>): boolean {
  return warnings.some(({ code, params }) =>
    code === 'inverterVoltage'
    || (HIGHER_VOLTAGE_HELPS.has(code) && volts < TOP_VOLTAGE)
    || (NAMES_NEXT_VOLTAGE.has(code) && Boolean(params.nextVolts)))
}
