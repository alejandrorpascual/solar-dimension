import type { ReactNode } from 'react'
import { useLocale } from '../hooks/useLocale'
import { useRollingNumber } from '../hooks/useRollingNumber'
import { hourWord, hoursText, tr } from '../i18n'
import { fmtHoursNumber } from '../i18n/format'
import { coversAsked, runtimeHours, runtimeVerdict } from '../lib/runtime-text'
import type { SizingResult } from '../lib/sizing'
import { keepUnits } from './keep-units'
import { RuntimeRange } from './RuntimeRange'

/** The bar runs to twice the hours asked for, so the mark for them always stands in the middle. */
const BAR_SPAN = 2

/** "~16.6 hours", rolling to each new value. The rolling digits are for the eye; a screen reader gets the settled figure. */
export function RuntimeFigure({ hours }: { hours: number }) {
  const { t, locale } = useLocale()
  const shown = useRollingNumber(hours)
  const word = hourWord(t, Math.round(hours * 10) / 10)
  return (
    <span className="rtf">
      <span className="visually-hidden">{`~${fmtHoursNumber(hours, locale)} ${word}`}</span>
      <span className="rtf__n" aria-hidden="true">~{fmtHoursNumber(shown, locale)}</span>
      <span className="rtf__u" aria-hidden="true">{word}</span>
    </span>
  )
}

interface Props {
  result: SizingResult
  /** How far the figure moved since a quick edit began. */
  delta?: ReactNode
  /** The hard-day and light-day runtimes under the bar: on the kit step, where the answer is read closely. */
  hasRange?: boolean
}

/** The answer the visitor came for: how long the battery runs the list, against the hours they asked for. */
export function RuntimeMeter({ result: r, delta, hasRange = false }: Props) {
  const { t, locale } = useLocale()
  const hours = runtimeHours(r)
  if (hours === null) {
    return (
      <div className="meter">
        <p className="meter__empty">{t.ui.noLoadTitle}</p>
        <p className="meter__line">{t.ui.noLoadText}</p>
      </div>
    )
  }
  const isCovered = coversAsked(hours, r.hours)
  return (
    <div className="meter">
      <div className="meter__top"><RuntimeFigure hours={hours} />{delta}</div>
      <p className={`meter__line${isCovered ? '' : ' meter__line--short'}`}>{keepUnits(runtimeVerdict(t, hours, r.hours))}</p>
      <div className="meter__bar" aria-hidden="true">
        <span className="meter__fill" style={{ transform: `scaleX(${Math.min(1, hours / (r.hours * BAR_SPAN)).toFixed(3)})` }} />
        <span className="meter__tick" />
      </div>
      <p className="meter__asked">{tr(t, 'askedFor', { hours: hoursText(t, r.hours) })}</p>
      {hasRange && r.battery && <p className="meter__range"><RuntimeRange runtime={r.battery.runtime} t={t} locale={locale} /></p>}
    </div>
  )
}
