import { useLocale } from '../../hooks/useLocale'
import { tr, type Dictionary } from '../../i18n'
import { fmtDecimal, fmtHours, fmtInt, fmtKw, fmtKwh, fmtPercent } from '../../i18n/format'
import type { SolarPick } from '../../lib/solar'
import { keepUnits } from '../keep-units'

/** From this many days' use on, a multiple reads better than thousands of percent. */
const TIMES_FROM = 10
/** Under this the refill is over before an hour figure means anything. */
const SOON_H = 0.5

function refillText(s: SolarPick, t: Dictionary): string {
  if (s.refillHours === null) return t.ui.none
  if (!s.refillsInOneDay) return tr(t, 'refillInDays', { days: fmtDecimal(s.refillDays ?? 0, 1, t.locale) })
  return s.refillHours < SOON_H ? t.ui.refillSoon : tr(t, 'refillInHours', { hours: fmtHours(s.refillHours, t.locale) })
}

/** What the panels give back, in four figures. Every one is the engine's; this only words them. */
export function SolarFigures({ solar: s, className = '' }: { solar: SolarPick; className?: string }) {
  const { t, locale } = useLocale()
  const isMultiple = s.coverRatio >= TIMES_FROM
  const figures = [
    { name: t.ui.figPower, value: fmtKw(s.arrayW, locale) },
    { name: t.ui.figClearDay, value: fmtKwh(s.dailyWh, locale), note: tr(t, 'figCloudy', { wh: fmtKwh(s.cloudyWh, locale) }) },
    { name: isMultiple ? t.ui.figCoverTimes : t.ui.figCover, value: isMultiple ? `${fmtInt(s.coverRatio, locale)}×` : fmtPercent(s.coverRatio, locale) },
    { name: t.ui.figRefill, value: refillText(s, t) },
  ]
  return (
    <dl className={`sfig ${className}`}>
      {figures.map((f) => (
        <div key={f.name} className="sfig__item">
          <dt>{f.name}</dt>
          <dd><span className="figure sfig__value">{keepUnits(f.value)}</span>{f.note && <span className="sfig__note">{keepUnits(f.note)}</span>}</dd>
        </div>
      ))}
    </dl>
  )
}
