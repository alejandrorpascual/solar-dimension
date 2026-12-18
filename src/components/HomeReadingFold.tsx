import { useId, useRef, useState } from 'react'
import { useLocale } from '../hooks/useLocale'
import { applianceName, loadCount, tr } from '../i18n'
import { fmtInt, fmtW } from '../i18n/format'
import { MAX_APPLIANCE_SURGE, MAX_APPLIANCE_WATTS } from '../lib/catalog'
import { nextId } from '../lib/custom'
import { EMPTY_READING, formOf, readingItem, readingLoad, USUAL_VOLTS, VOLT_RANGE, type ReadingField, type ReadingForm, type ReadingResult, type Wires } from '../lib/home-reading'
import { dutyPct } from '../lib/load-kinds'
import { DUTY_PRESETS, type Store } from '../lib/schema'
import { currentProject, readingOf, setReading, takenLoadIds } from '../lib/store'
import { Field } from './Field'
import { Fold } from './Fold'

interface Props { store: Store; onUse: (next: Store, name: string) => void }

const SHARES = [...DUTY_PRESETS].reverse()

/** Step 1's other way in: what a meter read at the home's panel, in place of a list of appliances. */
export function HomeReadingFold({ store, onUse }: Props) {
  const { t } = useLocale()
  const [isOpen, setOpen] = useState(false)
  // Kept once opened, so closing the box does not lose what was typed.
  const [wasOpened, setWasOpened] = useState(false)
  const boxRef = useRef<HTMLDivElement>(null)
  const load = readingOf(currentProject(store))
  const name = load?.reading && applianceName(t, readingItem(load, load.reading))
  const use = (next: Store, used: string) => {
    setOpen(false)
    boxRef.current?.querySelector('summary')?.focus()
    onUse(next, used)
  }
  return (
    <div ref={boxRef}>
      <Fold className="reading-fold" title={t.ui.measureTitle} values={name ?? t.ui.measureHelp} isOpen={isOpen} onToggle={(open) => { setOpen(open); if (open) setWasOpened(true) }}>
        {/* A new form for each saved reading, so Undo or a removal never leaves the old figures in the boxes. */}
        {wasOpened && <HomeReadingForm key={load ? JSON.stringify([load.reading, load.duty]) : ''} store={store} onUse={use} />}
      </Fold>
    </div>
  )
}

function HomeReadingForm({ store, onUse }: Props) {
  const { t, locale } = useLocale()
  const project = currentProject(store)
  const saved = readingOf(project)
  const others = Object.entries(project.qty).filter(([id, qty]) => qty > 0 && id !== saved?.id).map(([, qty]) => ({ qty }))
  const [form, setForm] = useState<ReadingForm>(saved ? formOf(saved) : EMPTY_READING)
  // Appliances beside a saved reading were added on top of it, so correcting the reading keeps them.
  const [keepsList, setKeepsList] = useState(saved !== undefined)
  const [bad, setBad] = useState<Extract<ReadingResult, { ok: false }> | null>(null)
  const formRef = useRef<HTMLFormElement>(null)
  const id = useId()
  const errorId = `${id}-error`
  const set = (patch: Partial<ReadingForm>) => { setForm({ ...form, ...patch }); setBad(null) }
  const setWires = (wires: Wires) => set({ wires, volts: USUAL_VOLTS[wires] })
  const result = readingLoad(form, saved?.id ?? nextId(takenLoadIds(project)))

  function submit() {
    if (!result.ok) {
      setBad(result)
      // The error renders on the next frame; focus on the field it names is what makes a screen reader read it out.
      requestAnimationFrame(() => formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus())
      return
    }
    const { item } = result
    onUse(setReading(store, item, keepsList), applianceName(t, readingItem(item, item.reading!)))
  }

  const [min, max] = VOLT_RANGE[form.wires]
  const box = (field: ReadingField, label: string, value: string, onValue: (v: string) => void) => {
    const isBad = bad?.field === field
    return (
      <Field
        id={`${id}-${field}`} label={label}
        error={isBad && <div id={errorId} className="error" role="alert">{tr(t, bad.error, { min, max, maxW: fmtInt(MAX_APPLIANCE_WATTS, locale), maxSurge: fmtInt(MAX_APPLIANCE_SURGE, locale) })}</div>}
      >
        <input
          id={`${id}-${field}`} className="in" type="number" inputMode="decimal" min="0" step="any" value={value} onChange={(e) => onValue(e.target.value)}
          {...(isBad ? { 'aria-invalid': true, 'aria-describedby': errorId } : {})}
        />
      </Field>
    )
  }
  const wiresChip = (wires: Wires, label: string) => (
    <button type="button" className={`chip chip--sm${form.wires === wires ? ' chip--on' : ''}`} aria-pressed={form.wires === wires} onClick={() => setWires(wires)}>{label}</button>
  )
  const [first, second] = form.amps
  return (
    <form ref={formRef} className="reading" noValidate aria-label={t.ui.measureTitle} onSubmit={(e) => { e.preventDefault(); submit() }}>
      <div className="seg-row" role="group" aria-label={t.ui.measureWires}>
        {wiresChip(2, t.ui.measureTwo)}
        {wiresChip(1, t.ui.measureOne)}
      </div>
      <p className="hint">{form.wires === 2 ? t.ui.measureTwoHint : t.ui.measureOneHint}</p>
      <div className="custom__row">
        {box('amps1', form.wires === 2 ? t.ui.measureAmps1 : t.ui.amps, first, (v) => set({ amps: [v, second] }))}
        {form.wires === 2 && box('amps2', t.ui.measureAmps2, second, (v) => set({ amps: [first, v] }))}
        {box('volts', form.wires === 2 ? t.ui.measureVoltsTwo : t.ui.volts, form.volts, (volts) => set({ volts }))}
        {box('startAmps', t.ui.measureStart, form.startAmps, (startAmps) => set({ startAmps }))}
        <Field id={`${id}-share`} label={t.ui.measureShare} error={null} isWide>
          <select id={`${id}-share`} className="in" aria-describedby={`${id}-share-hint`} value={form.share} onChange={(e) => set({ share: e.target.value })}>
            {SHARES.map((d) => <option key={d} value={String(d)}>{d === 1 ? t.ui.measureShareAll : tr(t, 'measureShareSome', { pct: dutyPct(d) })}</option>)}
          </select>
        </Field>
      </div>
      <p id={`${id}-share-hint`} className="hint">{t.ui.measureShareHint}</p>
      {others.length > 0 && (
        <label className="tick">
          <input type="checkbox" checked={keepsList} onChange={() => setKeepsList(!keepsList)} />
          <span>{tr(t, 'measureKeep', { appliances: loadCount(t, others) })}</span>
        </label>
      )}
      {result.ok && (
        <p className="reading__total">
          {tr(t, 'measureTotal', { w: fmtW(result.item.watts, locale), average: fmtW(Math.round(result.item.watts * (result.item.duty ?? 1)), locale) })}
        </p>
      )}
      <button type="submit" className="btn btn--primary">{saved ? t.ui.measureUpdate : t.ui.measureUse}</button>
    </form>
  )
}
