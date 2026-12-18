import { useLocale } from '../../hooks/useLocale'
import { panelCount, tr, type Dictionary, type Locale } from '../../i18n'
import { cssPercent, fmtDecimal, fmtHours, fmtKw, fmtKwh, fmtPercent, fmtW } from '../../i18n/format'
import type { SizingResult } from '../../lib/sizing'
import type { SolarPick } from '../../lib/solar'
import { Fold } from '../Fold'
import { keepUnits } from '../keep-units'

/** Where a day's use stands on the bar. Fixed, so a share just short of 100% fills to just short of the mark. */
const USE_MARK = 0.75

/** The share over it, drawn: how much of a day's use a clear day covers, and past the mark what is left over. */
function CoverBar({ solar: s, t, locale }: { solar: SolarPick; t: Dictionary; locale: Locale }) {
  const at = cssPercent(USE_MARK)
  return (
    <div className="cover" aria-hidden="true">
      <div className="cover__bar">
        <span className="cover__fill" style={{ transform: `scaleX(${Math.min(1, s.coverRatio * USE_MARK).toFixed(3)})` }} />
        <span className="cover__mark" style={{ left: at }} />
      </div>
      <div className="cover__axis" style={{ maxWidth: at }}>{tr(t, 'coverAxis', { use: fmtKwh(s.dailyUseWh, locale) })}</div>
    </div>
  )
}

/** From the sun to the list: the four figures a clear day passes through. */
function EnergyPath({ result: r, solar: s, bankWh, t, locale }: { result: SizingResult; solar: SolarPick; bankWh: number; t: Dictionary; locale: Locale }) {
  const stops = [
    { name: t.ui.pathSun, value: `${fmtDecimal(s.sunHours, 1, locale)} h`, note: t.ui.flowSun },
    { name: t.ui.pathPanels, value: fmtKw(s.arrayW, locale), note: tr(t, 'pathPanelsNote', { wh: fmtKwh(s.dailyWh, locale) }) },
    { name: t.ui.pathBattery, value: fmtKwh(bankWh, locale), note: tr(t, 'pathBatteryNote', { wh: fmtKwh(s.refillWh, locale) }) },
    { name: t.ui.pathHome, value: fmtW(r.averageW, locale), note: t.ui.pathHomeNote },
  ]
  return (
    <ol className="path" aria-label={t.ui.pathLabel}>
      {stops.map((stop) => (
        <li key={stop.name} className="path__stop">
          <span className="path__name">{stop.name}</span>
          <span className="figure path__value">{stop.value}</span>
          <span className="path__note">{keepUnits(stop.note)}</span>
        </li>
      ))}
    </ol>
  )
}

/** When the sun refills the battery: within the day with how much to spare, or over how many. */
function refillLine(s: SolarPick, t: Dictionary, locale: Locale): string {
  return s.refillsInOneDay && s.refillHours !== null
    ? tr(t, 'refillSameDay', { hours: fmtHours(s.refillHours, locale), spare: fmtKwh(s.spareWh, locale) })
    : tr(t, 'refillDays', { days: fmtDecimal(s.refillDays ?? 0, 1, locale) })
}

/** What the panels give back on a clear day, as a share of a day's use. Every figure is the engine's; this only formats them. */
export function ClearDayCard({ result: r }: { result: SizingResult }) {
  const { t, locale } = useLocale()
  const s = r.solar
  if (!s || !r.battery) return null
  // A roof too small for a string that charges says why it has no panels instead of asking for a tap.
  const tooShort = r.warnings.find((w) => w.code === 'stringTooShort')
  if (tooShort || s.panels === 0) {
    return (
      <div className="clear tile-card">
        <h2 className="lab">{t.ui.clearDay}</h2>
        <p>{tooShort ? keepUnits(t.warnings.stringTooShort(tooShort.params)) : t.ui.noPanelsYet}</p>
      </div>
    )
  }
  return (
    <div className="clear tile-card">
      <div>
        <h2 className="lab">{t.ui.clearDay}</h2>
        <p className="clear__cover"><span className="figure figure--hero">{fmtPercent(s.coverRatio, locale)}</span> <span className="need__label">{t.ui.coverOf}</span></p>
        <p>{keepUnits(tr(t, s.panels === 1 ? 'coverSentenceOne' : 'coverSentenceMany', { panels: panelCount(t, s.panels), wh: fmtKwh(s.dailyWh, locale), carried: fmtKwh(s.dailyUseWh * s.coverRatio, locale), use: fmtKwh(s.dailyUseWh, locale) }))}</p>
      </div>
      <CoverBar solar={s} t={t} locale={locale} />
      <EnergyPath result={r} solar={s} bankWh={r.battery.bankWh} t={t} locale={locale} />
      <dl className="clear__days">
        <div><dt>{t.ui.clearDayRow}</dt><dd>{keepUnits(refillLine(s, t, locale))}</dd></div>
        <div><dt>{t.ui.cloudyDay}</dt><dd>{keepUnits(tr(t, 'cloudyNote', { wh: fmtKwh(s.cloudyWh, locale), pct: fmtPercent(s.cloudyCoverRatio, locale) }))}</dd></div>
      </dl>
      <Fold className="fold--plain" title={t.ui.howCounted}><p className="hint">{t.ui.solarAssumptions}</p></Fold>
    </div>
  )
}
