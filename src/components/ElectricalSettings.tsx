import { useId } from 'react'
import { useLocale } from '../hooks/useLocale'
import { tr, type Dictionary } from '../i18n'
import { fmtNumber, fmtW } from '../i18n/format'
import { AMBIENTS, INSULATIONS, RUN_LENGTH, STARTS, type Electrical } from '../lib/schema'
import { keepUnits } from './keep-units'
import { Fold } from './Fold'
import { OptionCard } from './OptionCard'
import { OptionGroup } from './OptionGroup'
import { RangeInput } from './RangeInput'

interface Props {
  electrical: Electrical
  onChange: (patch: Partial<Electrical>) => void
}

const STARTS_COPY = {
  1: ['startsOne', 'startsOneHelp'],
  2: ['startsTwo', 'startsTwoHelp'],
  all: ['startsAll', 'startsAllHelp'],
} as const

/** The chosen start-up option's title, for the line that sums up a closed fold. */
export const startsTitle = (t: Dictionary, starts: Electrical['simultaneousStarts']): string => t.ui[STARTS_COPY[starts][0]]

/** How many motors may start in the same instant; it sets the start-up peak (`surgeW`, null without a load) the inverter and the bank must ride. */
export function StartsPicker({ electrical, onChange, surgeW }: Props & { surgeW: number | null }) {
  const { t, locale } = useLocale()
  return (
    <div>
      <OptionGroup label={t.ui.startsLabel}>
        {STARTS.map((s) => (
          <OptionCard key={String(s)} title={t.ui[STARTS_COPY[s][0]]} hint={t.ui[STARTS_COPY[s][1]]} isOn={s === electrical.simultaneousStarts} onPick={() => onChange({ simultaneousStarts: s })} />
        ))}
      </OptionGroup>
      {surgeW !== null && <p className="hint opts__note">{keepUnits(tr(t, 'startsNote', { w: fmtW(surgeW, locale) }))}</p>}
    </div>
  )
}

const PERCENT = 100

/** Where the battery cable runs. Closed by default; the line under its name still states the values in effect. `bundleFactor` is the derating the engine gave the main cable; the help shows it only while the box is ticked, since an unbundled run always gets 1. */
export function CableConditions({ electrical: e, onChange, bundleFactor }: Props & { bundleFactor: number }) {
  const { t, locale } = useLocale()
  const rangeId = useId()
  const length = fmtNumber(e.runLengthM, locale)
  const summary = tr(t, 'cableSummary', { length, ambient: e.ambientC, insulation: e.insulationC, bundled: e.bundled ? t.ui.cableBundledShort : '' })
  return (
    <Fold title={t.ui.cableRun} values={summary}>
      <div className="slider">
        <div className="slider__head"><label htmlFor={rangeId}>{t.ui.runLength}</label><span className="figure figure--sm">{length} m</span></div>
        <RangeInput id={rangeId} min={RUN_LENGTH.min} max={RUN_LENGTH.max} step={RUN_LENGTH.step} value={e.runLengthM} onValue={(runLengthM) => onChange({ runLengthM })} />
      </div>
      <OptionGroup label={t.ui.ambientLabel}>
        {AMBIENTS.map((a) => <OptionCard key={a} title={`${a} °C`} hint={t.ui[`ambient${a}`]} isOn={a === e.ambientC} onPick={() => onChange({ ambientC: a })} />)}
      </OptionGroup>
      <OptionGroup label={t.ui.insulationLabel}>
        {INSULATIONS.map((c) => <OptionCard key={c} title={`${c} °C`} hint={t.ui[`insulation${c}`]} isOn={c === e.insulationC} onPick={() => onChange({ insulationC: c })} />)}
      </OptionGroup>
      <label className="tick">
        <input type="checkbox" checked={e.bundled} onChange={(ev) => onChange({ bundled: ev.target.checked })} />
        <span>{t.ui.bundledLabel}{e.bundled && <span className="hint tick__help">{tr(t, 'bundledHelp', { factor: Math.round(bundleFactor * PERCENT) })}</span>}</span>
      </label>
      <p className="hint">{t.ui.cableHelp}</p>
    </Fold>
  )
}
