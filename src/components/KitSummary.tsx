import { useLocale } from '../hooks/useLocale'
import { tr } from '../i18n'
import { fmtInt, fmtKwh, fmtW } from '../i18n/format'
import { CHEMISTRIES } from '../lib/catalog'
import { finePrint } from '../lib/fine-print'
import { kitChecks, uncheckedWarnings, warningKey, warningText } from '../lib/kit-checks'
import { buildParts } from '../lib/kit-parts'
import type { OversizeNote } from '../lib/oversize'
import { hasPanels, type SizingResult } from '../lib/sizing'
import { BatteryPicker } from './BatteryPicker'
import { ChecksList } from './ChecksList'
import { Fold } from './Fold'
import { Glossary } from './Glossary'
import { keepUnits } from './keep-units'
import { KitScene } from './kit-scene/KitScene'
import { PartsList } from './PartsList'
import { voltageAdvice } from './voltage-advice'

interface Props {
  result: SizingResult
  /** Why the bank is far bigger than the load needs, when another voltage sizes a smaller one. */
  oversize: OversizeNote | null
  onBatteryUnit: (id: string | null) => void
  /** The voltage is set on step 2, in a closed fold: whatever here advises changing it also leads there. */
  onChangeVoltage: () => void
}

/** The kit itself: which battery, what to buy, whether it passes, and what it assumes. Its figures are in the rail. */
export function KitSummary({ result: r, oversize, onBatteryUnit, onChangeVoltage }: Props) {
  const { t, locale } = useLocale()
  const parts = buildParts(r, t, locale)
  const notes = uncheckedWarnings(r).map((w) => ({ key: warningKey(w), text: warningText(t, w, r) }))
  const dod = Math.round(CHEMISTRIES[r.chemistry].dod * 100)
  const advice = voltageAdvice(r)
  return (
    <div className="kit">
      {oversize && (
        <div className="warn">
          <p>
            {keepUnits(tr(t, oversize.isSmallestBank ? 'oversizeNoteSmallest' : 'oversizeNote', {
              ratio: fmtInt(oversize.ratio, locale), need: `${fmtInt(oversize.needWh, locale)} Wh`, inverter: fmtW(oversize.inverterW, locale),
              kitVolts: oversize.kitVolts, volts: oversize.volts, bank: fmtKwh(oversize.bankWh, locale),
            }))}
          </p>
          <button type="button" className="btn btn--plain" onClick={onChangeVoltage}>{t.ui.changeVoltage}</button>
        </div>
      )}
      <KitScene result={r} />
      {!r.empty && <BatteryPicker options={r.batteryOptions} selected={r.batteryUnit} onSelect={onBatteryUnit} />}
      {parts.length > 0 && <PartsList parts={parts} t={t} />}
      {parts.length > 0 && <p className="estimate" role="note">{hasPanels(r) ? `${t.ui.estimateNotice} ${t.ui.solarNotSized}` : t.ui.estimateNotice}</p>}
      <div className="folds">
        <ChecksList checks={kitChecks(t, r, locale)} notes={notes} t={t} voltage={advice ? { from: advice, onChange: onChangeVoltage } : undefined} />
        <Fold title={t.ui.incNotes}><p className="hint">{keepUnits(finePrint(t, r, dod, locale))}</p></Fold>
        <Glossary />
      </div>
    </div>
  )
}
