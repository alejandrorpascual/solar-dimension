import { useEffect, useRef, useState } from 'react'
import { useLocale } from '../hooks/useLocale'
import { batteryCount, hoursText, hourWord, loadCount, tr, type Dictionary, type Locale } from '../i18n'
import { fmtKwh, fmtW } from '../i18n/format'
import { backupMeaning } from '../lib/backup-meaning'
import { CHEMISTRIES, FEW_INVERTERS_VOLTAGE, VOLTAGES, type ChemistryId, type Voltage } from '../lib/catalog'
import { isWholeHome } from '../lib/home-use'
import { HOURS_MAX, HOURS_MIN, type Electrical, type Project, type Store } from '../lib/schema'
import type { SizingResult } from '../lib/sizing'
import { currentProject, patchCurrent, setElectricalIn } from '../lib/store'
import { CableConditions, StartsPicker, startsTitle } from './ElectricalSettings'
import { Fold } from './Fold'
import { keepUnits } from './keep-units'
import { OptionCard } from './OptionCard'
import { OptionGroup } from './OptionGroup'
import { RangeInput } from './RangeInput'

const PRESET_HOURS = [4, 8, 10, 12, 24, 48] as const
const CHEMISTRY_IDS = Object.keys(CHEMISTRIES) as ChemistryId[]

const usablePct = (chemistry: ChemistryId): number => Math.round(CHEMISTRIES[chemistry].dod * 100)

interface Props {
  store: Store
  commit: (s: Store) => void
  result: SizingResult
  /** Opened from the kit to change the voltage: the battery fold starts open, with the voltage in view and in focus. */
  startsAtVoltage?: boolean
}

/** How long the list runs without the grid: the slider, what that many hours are like, and the usual picks. */
function HoursPicker({ hours, onHours }: { hours: number; onHours: (hours: number) => void }) {
  const { t } = useLocale()
  return (
    <div className="hours">
      <div className="hours__head">
        <label htmlFor="hours">{t.ui.hoursLabel}</label>
        <output htmlFor="hours" className="hours-value"><span className="figure figure--hero">{hours}</span> <span>{hourWord(t, hours)}</span></output>
      </div>
      <RangeInput id="hours" min={HOURS_MIN} max={HOURS_MAX} step={1} value={hours} valueText={hoursText(t, hours)} onValue={onHours} />
      <p className="hint">{t.ui[backupMeaning(hours)]}</p>
      <div className="hs presets" role="group" aria-label={t.ui.hoursPresets}>
        {PRESET_HOURS.map((h) => (
          <button key={h} type="button" className={`chip chip--num${h === hours ? ' chip--on' : ''}`} aria-pressed={h === hours} onClick={() => onHours(h)}>{h} h</button>
        ))}
      </div>
    </div>
  )
}

/** What the battery has to hold for those hours, and how that comes out of the list. */
function NeedCard({ result: r, t, locale }: { result: SizingResult; t: Dictionary; locale: Locale }) {
  if (r.empty || !r.battery) return <p className="tile-card">{t.ui.step2Empty}</p>
  return (
    <div className="tile-card">
      <p className="need"><span className="figure figure--md">{fmtKwh(r.requiredWh, locale)}</span> <span className="need__label">{t.ui.needLabel}</span></p>
      <p className="muted">
        {keepUnits(tr(t, r.items.some(isWholeHome) ? 'step2SummaryMeasured' : 'step2Summary', {
          appliances: loadCount(t, r.items), running: fmtW(r.runningW, locale), load: fmtKwh(r.loadWh, locale), hours: hoursText(t, r.hours),
          dod: usablePct(r.chemistry), need: fmtKwh(r.requiredWh, locale), batteries: batteryCount(t, r.battery.count), unit: r.battery.unitLabel,
        }))}
      </p>
    </div>
  )
}

interface BatteryFoldProps {
  project: Project
  result: SizingResult
  onVolts: (volts: Voltage) => void
  onChemistry: (chemistry: ChemistryId) => void
  onElectrical: (patch: Partial<Electrical>) => void
  startsAtVoltage: boolean
}

function BatteryFold({ project: p, result, onVolts, onChemistry, onElectrical, startsAtVoltage }: BatteryFoldProps) {
  const { t } = useLocale()
  const [isOpen, setOpen] = useState(startsAtVoltage)
  const voltageRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!startsAtVoltage) return
    voltageRef.current?.querySelector<HTMLElement>('[aria-pressed="true"]')?.focus({ preventScroll: true })
    // After the router has put the new step's scroll at the top.
    const frame = requestAnimationFrame(() => voltageRef.current?.scrollIntoView({ block: 'center' }))
    return () => cancelAnimationFrame(frame)
  }, [startsAtVoltage])
  return (
    <Fold title={t.ui.batteryDetails} values={`${p.volts} V · ${t.chemistries[p.chemistry]} · ${startsTitle(t, p.electrical.simultaneousStarts)}`} isOpen={isOpen} onToggle={setOpen}>
      <OptionGroup ref={voltageRef} label={t.ui.batteryVoltage}>
        {VOLTAGES.map((v) => <OptionCard key={v} title={`${v} V`} hint={t.voltageHints[v]} isOn={v === p.volts} onPick={() => onVolts(v)} />)}
      </OptionGroup>
      <OptionGroup label={t.ui.batteryChemistry}>
        {CHEMISTRY_IDS.map((k) => <OptionCard key={k} title={t.chemistries[k]} hint={tr(t, 'usableCapacity', { pct: usablePct(k) })} isOn={k === p.chemistry} onPick={() => onChemistry(k)} />)}
      </OptionGroup>
      <StartsPicker electrical={p.electrical} onChange={onElectrical} surgeW={result.empty ? null : result.surgeW} />
    </Fold>
  )
}

/** Step 2: the backup hours, and behind two folds the battery and the cable for whoever knows them. */
export function BackupWindow({ store, commit, result, startsAtVoltage = false }: Props) {
  const { t, locale } = useLocale()
  const p = currentProject(store)
  const setElectrical = (patch: Partial<Electrical>) => commit(setElectricalIn(store, p.id, patch))
  return (
    <div className="window">
      <HoursPicker hours={p.hours} onHours={(hours) => commit(patchCurrent(store, { hours }))} />
      <NeedCard result={result} t={t} locale={locale} />
      <div className="folds">
        <BatteryFold project={p} result={result} onVolts={(volts) => commit(patchCurrent(store, { volts }))} onChemistry={(chemistry) => commit(patchCurrent(store, { chemistry }))} onElectrical={setElectrical} startsAtVoltage={startsAtVoltage} />
        {/* Outside the fold: it has to show whether the fold is open or not. */}
        {p.volts === FEW_INVERTERS_VOLTAGE && <p className="warn">{tr(t, 'fewInvertersNote', { volts: FEW_INVERTERS_VOLTAGE })}</p>}
        <CableConditions electrical={p.electrical} onChange={setElectrical} bundleFactor={result.cable.bundleFactor} />
      </div>
    </div>
  )
}
