import { tr, type Dictionary, type Locale } from '../i18n'
import { fmtHours } from '../i18n/format'
import type { RuntimeScenarios } from '../lib/sizing'

interface Props { runtime: RuntimeScenarios; t: Dictionary; locale: Locale; className?: string }

/**
 * The worst and best case around the typical runtime, under the headline figure. Each is a piece of its own: on one line
 * with a dot between them, or one under the other, never broken inside.
 */
export function RuntimeRange({ runtime, t, locale, className }: Props) {
  if (runtime.typical <= 0) return null
  return (
    <span className={className ? `rrange ${className}` : 'rrange'}>
      <span>{tr(t, 'runtimeHardDay', { hours: fmtHours(runtime.worst, locale) })}</span>{' '}
      <span>{tr(t, 'runtimeLightDay', { hours: fmtHours(runtime.optimistic, locale) })}</span>
    </span>
  )
}
