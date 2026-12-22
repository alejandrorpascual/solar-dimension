import { useId, type ReactNode } from 'react'
import { useLocale } from '../hooks/useLocale'
import { tr, type Dictionary, type Locale } from '../i18n'
import { fmtHours, fmtInt, fmtInverter, fmtKwh, fmtW } from '../i18n/format'
import { attentionLine } from '../lib/kit-checks'
import { kitDeltas } from '../lib/kit-deltas'
import { hasPanels, type SizingResult } from '../lib/sizing'
import { SOLAR } from '../lib/solar'
import { ChecksAttention } from './ChecksAttention'
import { Delta, signed } from './Delta'
import { RuntimeMeter } from './RuntimeMeter'
import { SolarFigures } from './solar/SolarFigures'

interface Row { label: string; value: string; delta?: string }

/** The kit in seven short rows. Nothing is sized without a load, so those rows read "None" until there is one. */
function railRows(r: SizingResult, before: SizingResult | null, t: Dictionary, locale: Locale): Row[] {
  const { none } = t.ui
  const d = before ? kitDeltas(before, r) : null
  const w = (n: number) => fmtW(n, locale)
  const battery = r.empty || !r.battery ? none : `${r.battery.count} × ${fmtKwh(r.battery.bankWh / r.battery.count, locale)}`
  return [
    { label: t.ui.runningLoad, value: r.empty ? none : w(r.runningW), delta: d ? signed(d.runningW, w) : '' },
    { label: t.ui.startupPeak, value: r.empty ? none : w(r.surgeW), delta: d ? signed(d.surgeW, w) : '' },
    { label: t.ui.railBattery, value: battery },
    { label: t.ui.railVoltage, value: `${r.volts} V` },
    { label: t.ui.inverter, value: r.empty ? none : fmtInverter(r.inverter, locale) },
    { label: t.ui.railBackup, value: tr(t, 'hoursShort', { hours: r.hours }) },
    { label: t.ui.railSolar, value: !r.empty && hasPanels(r) ? `${fmtInt(r.solar.panels, locale)} × ${SOLAR.PANEL_W} W` : none },
  ]
}

interface Props {
  result: SizingResult
  /** The kit before the current quick edits; the figures show how far they moved from it. */
  baseline: SizingResult | null
  /** On the kit step the meter also gives the hard and light day, and any check that needs attention is said here. */
  isKitStep: boolean
  /**
   * Where it stands: beside the page on wide screens, in the kit step's own column on narrower ones, or, on the solar
   * step, as a strip under the page, so the map has the whole width.
   */
  placement: 'side' | 'inline' | 'strip'
  /** Back, Next and what keeps Next off: pinned to the foot of the window where the box runs past it. */
  children?: ReactNode
}

/** The result so far, on every step: the runtime meter, the kit's figures and the way on. */
export function KitRail({ result, baseline, isKitStep, placement, children }: Props) {
  const { t, locale } = useLocale()
  const titleId = useId()
  const deltaH = baseline ? signed(kitDeltas(baseline, result).runtimeH, (n) => fmtHours(n, locale)) : ''
  return (
    <aside className={`krail krail--${placement}`} aria-labelledby={titleId}>
      <div className="krail__box">
        <h2 id={titleId} className="lab krail__title">{t.ui.railTitle}</h2>
        <RuntimeMeter result={result} hasRange={isKitStep} delta={<Delta text={deltaH} />} />
        {isKitStep && <ChecksAttention text={attentionLine(t, result)} />}
        <dl className={`krail__rows${placement === 'strip' && hasPanels(result) ? ' krail__rows--narrow' : ''}`}>
          {railRows(result, baseline, t, locale).map((row) => (
            <div key={row.label} className="krail__row">
              <dt>{row.label}</dt>
              <dd>
                {row.delta && <span className="krail__delta"><Delta text={row.delta} /></span>}
                <span className={row.value === t.ui.none ? 'krail__none' : 'krail__value'}>{row.value}</span>
              </dd>
            </div>
          ))}
        </dl>
        {placement === 'strip' && hasPanels(result) && <SolarFigures solar={result.solar} className="sfig--strip" />}
        {children && <div className="krail__foot">{children}</div>}
      </div>
    </aside>
  )
}
