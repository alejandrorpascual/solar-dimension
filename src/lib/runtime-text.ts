import { hoursText, tr, type Dictionary, type Locale } from '../i18n'
import { fmtHoursNumber } from '../i18n/format'
import type { SizingResult } from './sizing'

/** How long the kit runs the list, or null while there is nothing on it to run. */
export const runtimeHours = (r: SizingResult): number | null => (r.empty || !r.battery ? null : r.battery.hoursActual)

/** Whether the battery lasts the hours asked for, to the tenth the figure is printed at. */
export const coversAsked = (hours: number, asked: number): boolean => Math.round(hours * 10) >= asked * 10

/** "Covers the 10 hours you asked for.", or that it falls short of them. */
export function runtimeVerdict(t: Dictionary, hours: number, asked: number): string {
  const isCovered = coversAsked(hours, asked)
  if (asked === 1) return isCovered ? t.ui.coversOne : t.ui.shortOne
  return tr(t, isCovered ? 'coversMany' : 'shortMany', { hours: asked })
}

/** The meter in one sentence, for the status line a screen reader hears. */
export function runtimeStatus(t: Dictionary, r: SizingResult, locale: Locale): string {
  const hours = runtimeHours(r)
  if (hours === null) return t.ui.noLoadTitle
  const shown = fmtHoursNumber(hours, locale)
  const runtime = shown === '1' ? hoursText(t, 1) : tr(t, 'hoursValueText', { hours: shown })
  return tr(t, 'runtimeStatus', { runtime, verdict: runtimeVerdict(t, hours, r.hours) })
}
