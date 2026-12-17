import { Check, Minus, Plus } from 'lucide-react'
import { useEffect, useId, useRef, type CSSProperties } from 'react'
import { useLocale } from '../../hooks/useLocale'
import { panelCount, tr } from '../../i18n'
import { fmtDecimal, fmtKw } from '../../i18n/format'
import { nextWirable, SOLAR, type SolarPick } from '../../lib/solar'

interface Props {
  solar: SolarPick
  onRoof: (m2: number) => void
  onPanels: (n: number | null) => void
  onSun: (hours: number) => void
}

/** How much roof there is, and how many panels that fits. */
function RoofSize({ solar: s, onRoof }: Pick<Props, 'solar' | 'onRoof'>) {
  const { t } = useLocale()
  const roofId = useId()
  const shownFit = s.wiredFit || s.fit
  return (
    <div className="planner__roof">
      <label className="lab" htmlFor={roofId}>{t.ui.roofSpace}</label>
      <div className="planner__roof-row">
        <div className="planner__stepper">
          <button type="button" className="st" aria-label={t.ui.roofLess} disabled={s.roofM2 <= SOLAR.ROOF_RANGE[0]} onClick={() => onRoof(s.roofM2 - SOLAR.ROOF_STEP)}><Minus size={18} aria-hidden="true" /></button>
          <output id={roofId} className="figure figure--sm planner__roof-value" aria-live="polite">{`${s.roofM2} m²`}</output>
          <button type="button" className="st" aria-label={t.ui.roofMore} disabled={s.roofM2 >= SOLAR.ROOF_RANGE[1]} onClick={() => onRoof(s.roofM2 + SOLAR.ROOF_STEP)}><Plus size={18} aria-hidden="true" /></button>
        </div>
        <p className="planner__fits">{tr(t, shownFit === 1 ? 'roofFitsOne' : 'roofFitsMany', { panels: panelCount(t, shownFit) })}</p>
      </div>
      <p className="hint">{t.ui.roofHint}</p>
    </div>
  )
}

/** One tile per panel the roof can wire, the recommended ones laid; a tap sets the count. */
function RoofTiles({ solar: s, onPanels }: Pick<Props, 'solar' | 'onPanels'>) {
  const { t } = useLocale()
  const tiles = Array.from({ length: s.wiredFit }, (_, i) => i)
  // Panels laid or lifted by one tap follow each other from the edge of what was there.
  const shown = useRef(s.panels)
  const before = shown.current
  useEffect(() => { shown.current = s.panels }, [s.panels])
  const orderOf = (i: number, isOn: boolean) => Math.max(0, isOn ? i - before : before - 1 - i)
  return (
    <div className="planner__grid" role="group" aria-label={t.ui.plannerLabel}>
      {tiles.map((i) => {
        const on = i < s.panels
        // Only counts that wire are on offer: the label names the one this tile gives.
        const count = on ? nextWirable(i + 1, -1, s.volts) : nextWirable(i, 1, s.volts)
        return (
          <button key={i} type="button" className={`tile${on ? ' tile--on' : ''}`} style={{ '--order': orderOf(i, on) } as CSSProperties} aria-pressed={on}
            aria-label={count === 0 ? t.ui.setNoPanels : tr(t, 'setPanels', { panels: panelCount(t, count) })} onClick={() => onPanels(count)} />
        )
      })}
    </div>
  )
}

/**
 * Roof area in, panels out: the roof's size, its tiles, the count they add up to and the sun they get. A roof too short
 * for one string has no tiles; the clear-day card says why.
 */
export function RoofPlanner({ solar: s, onRoof, onPanels, onSun }: Props) {
  const { t, locale } = useLocale()
  const sunId = useId()
  return (
    <div className="planner">
      <RoofSize solar={s} onRoof={onRoof} />
      <div className="planner__tiles">
        <div className="planner__head">
          <span className="lab">{t.ui.plannerLabel}</span>
          <span className="planner__scale">{tr(t, 'plannerTile', { w: `${SOLAR.PANEL_W} W` })}</span>
        </div>
        {s.wiredFit > 0 && <RoofTiles solar={s} onPanels={onPanels} />}
        <div className="planner__count">
          <span className="figure figure--md">{tr(t, 'panelsLine', { panels: panelCount(t, s.panels), kw: fmtKw(s.arrayW, locale) })}</span>
          {!s.isTooShort && (s.isRecommended
            ? <span className="planner__pill"><Check size={14} strokeWidth={3} aria-hidden="true" />{s.isRoofLimited ? t.ui.recommendedPillLimited : t.ui.recommendedPill}</span>
            : <button type="button" className="chip chip--sm" onClick={() => onPanels(null)}>{tr(t, 'backToRecommended', { n: s.recommended })}</button>)}
        </div>
      </div>
      <div className="slider">
        <div className="slider__head"><label htmlFor={sunId}>{t.ui.sunHours}</label><span className="figure figure--sm">{`${fmtDecimal(s.sunHours, 1, locale)} h`}</span></div>
        <input id={sunId} type="range" min={SOLAR.SUN_RANGE[0]} max={SOLAR.SUN_RANGE[1]} step={SOLAR.SUN_STEP} value={s.sunHours}
          aria-valuetext={tr(t, 'sunValueText', { hours: fmtDecimal(s.sunHours, 1, locale) })} onChange={(e) => onSun(Number(e.target.value))} />
        <p className="hint">{t.ui.sunHint}</p>
      </div>
    </div>
  )
}
