import { Minus, Plus } from 'lucide-react'
import { useId } from 'react'
import { useLocale } from '../../hooks/useLocale'
import { panelCount, tr } from '../../i18n'
import { fmtDecimal, fmtInt, fmtNumberUpTo } from '../../i18n/format'
import { panelsAt, panelSlider } from '../../lib/panel-slider'
import type { Project, Store } from '../../lib/schema'
import { nextWirable, SOLAR, SOLAR_AIMS, type SolarAim, type SolarPick } from '../../lib/solar'
import { fmtSpaceNumber, parseQuantity, parseUnitPrice, SPACE_UNIT_IDS, toM2, type SpaceUnit } from '../../lib/space'
import { withSolarAim, withSolarDetails, withSolarPanels, withSolarSpace, withSolarSun } from '../../lib/store'
import { AmountInput } from '../AmountInput'
import { RangeInput } from '../RangeInput'
import { unitName } from './space-text'

export interface SolarEditProps {
  store: Store
  commit: (s: Store) => void
  projectId: string
  choice: NonNullable<Project['solar']>
  solar: SolarPick
}

/** How much space there is, in the unit it is known in, and whether it is a roof or open land. */
function SpaceSize({ store, commit, projectId, choice }: SolarEditProps) {
  const { t, locale } = useLocale()
  const id = useId()
  return (
    <>
      <div className="field">
        <label className="field__label" htmlFor={id}>{t.ui.spaceLabel}</label>
        <div className="space__size">
          <AmountInput id={id} className="space__amount" value={fmtSpaceNumber(choice.roofM2, choice.unit, locale)}
            onAmount={(n) => commit(withSolarSpace(store, projectId, toM2(n, choice.unit)))} />
          <select className="in space__unit" aria-label={t.ui.spaceUnit} value={choice.unit}
            onChange={(e) => commit(withSolarDetails(store, projectId, { unit: e.target.value as SpaceUnit }))}>
            {SPACE_UNIT_IDS.map((unit) => <option key={unit} value={unit}>{unitName(t, unit, 2)}</option>)}
          </select>
        </div>
      </div>
      <div className="field" role="group" aria-label={t.ui.placeLabel}>
        <span className="field__label" aria-hidden="true">{t.ui.placeLabel}</span>
        <div className="seg-row">
          {(['roof', 'land'] as const).map((place) => (
            <button key={place} type="button" className={`chip${choice.place === place ? ' chip--on' : ''}`} aria-pressed={choice.place === place}
              onClick={() => commit(withSolarDetails(store, projectId, { place }))}>{place === 'roof' ? t.ui.placeRoof : t.ui.placeLand}</button>
          ))}
        </div>
      </div>
    </>
  )
}

/** The amount to spend and what an installed watt costs. Both are the reader's own figures: the app has no prices. */
function Budget({ store, commit, projectId, choice, solar }: SolarEditProps) {
  const { t, locale } = useLocale()
  const id = useId()
  const field = (key: 'budget' | 'pricePerW', label: string) => (
    <div className="field">
      <label className="field__label" htmlFor={`${id}-${key}`}>{label}</label>
      <AmountInput id={`${id}-${key}`} describedBy={`${id}-hint`} parse={key === 'budget' ? parseQuantity : parseUnitPrice}
        value={choice[key] === null ? '' : fmtNumberUpTo(choice[key], key === 'budget' ? 2 : 4, locale)}
        onAmount={(n) => commit(withSolarDetails(store, projectId, { [key]: n > 0 ? n : null }))}
        onClear={() => commit(withSolarDetails(store, projectId, { [key]: null }))} />
    </div>
  )
  const isReady = solar.aims.budget !== null && choice.pricePerW !== null
  return (
    <div className="space__budget">
      <div className="space__money">{field('budget', t.ui.budget)}{field('pricePerW', t.ui.pricePerW)}</div>
      <p id={`${id}-hint`} className="hint">
        {isReady ? tr(t, 'budgetBuys', { panels: panelCount(t, solar.panels), cost: fmtInt(solar.arrayW * choice.pricePerW!, locale) }) : t.ui.budgetHint}
      </p>
    </div>
  )
}

/** The count: typed, stepped or slid, or set by an aim. */
function PanelCount(props: SolarEditProps) {
  const { store, commit, projectId, choice, solar: s } = props
  const { t, locale } = useLocale()
  const id = useId()
  const set = (n: number) => commit(withSolarPanels(store, projectId, n))
  const less = nextWirable(s.panels, -1, s.volts)
  const more = nextWirable(s.panels, 1, s.volts)
  const slider = panelSlider(s.panels, s.wiredFit)
  const aimNames: Record<SolarAim, string> = {
    battery: t.ui.aimBattery, day: t.ui.aimDay, budget: t.ui.aimBudget, space: s.place === 'roof' ? t.ui.aimRoof : t.ui.aimLand,
  }
  return (
    <div className="space__count">
      <label className="field__label" htmlFor={id}>{t.ui.panelsLabel}</label>
      <div className="space__stepper">
        <button type="button" className="st" aria-label={t.ui.panelsLess} disabled={s.panels === 0} onClick={() => set(less)}><Minus size={18} aria-hidden="true" /></button>
        <AmountInput id={id} className="space__panels" value={fmtInt(s.panels, locale)} onAmount={set} />
        <button type="button" className="st" aria-label={t.ui.panelsMore} disabled={s.panels >= s.wiredFit} onClick={() => set(more)}><Plus size={18} aria-hidden="true" /></button>
      </div>
      {s.wiredFit > 0 && (
        <RangeInput id={`${id}-slider`} label={t.ui.panelsLabel} min={0} max={slider.max} step={1} value={slider.position} valueText={panelCount(t, s.panels)}
          onValue={(at) => set(panelsAt(at, s.panels, s.wiredFit, s.volts))} />
      )}
      <div className="seg-row" role="group" aria-label={t.ui.aimsLabel}>
        {SOLAR_AIMS.map((aim) => (
          <button key={aim} type="button" className={`chip chip--sm${s.aim === aim ? ' chip--on' : ''}`} aria-pressed={s.aim === aim} onClick={() => commit(withSolarAim(store, projectId, aim))}>
            {aimNames[aim]}{s.aims[aim] !== null && <span className="figure">{fmtInt(s.aims[aim], locale)}</span>}
          </button>
        ))}
      </div>
      {s.aim === 'budget' && <Budget {...props} choice={choice} />}
    </div>
  )
}

function SunHours({ store, commit, projectId, solar: s }: SolarEditProps) {
  const { t, locale } = useLocale()
  const id = useId()
  const hours = fmtDecimal(s.sunHours, 1, locale)
  return (
    <div className="slider">
      <div className="slider__head"><label htmlFor={id}>{t.ui.sunHours}</label><span className="figure">{`${hours} h`}</span></div>
      <RangeInput id={id} min={SOLAR.SUN_RANGE[0]} max={SOLAR.SUN_RANGE[1]} step={SOLAR.SUN_STEP} value={s.sunHours}
        valueText={tr(t, 'sunValueText', { hours })} onValue={(h) => commit(withSolarSun(store, projectId, h))} />
      <p className="hint">{t.ui.sunHint}</p>
    </div>
  )
}

/** Everything the panels are set by, beside the map it changes. */
export function SpaceControls(props: SolarEditProps) {
  return (
    <div className="space tile-card">
      <SpaceSize {...props} />
      <PanelCount {...props} />
      <SunHours {...props} />
    </div>
  )
}
