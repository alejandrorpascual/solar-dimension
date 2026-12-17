import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { useLocale } from '../hooks/useLocale'
import { tr } from '../i18n'
import { fmtInt } from '../i18n/format'
import { MAX_APPLIANCE_SURGE, MAX_APPLIANCE_WATTS } from '../lib/catalog'
import { CUSTOM_DUTY_MIN_PCT, CUSTOM_NAME_MAX, EMPTY_FORM, parseCustom, type CustomError, type CustomForm } from '../lib/custom'
import type { Store } from '../lib/schema'
import { addCustom, currentProject, takenLoadIds } from '../lib/store'

type FieldKey = 'name' | 'watts' | 'volts' | 'amps' | 'surge' | 'duty'
/** Digits grouped by "." or ",", as parseCustom questions them: which of the two fields holds them. */
const GROUPED = /^\d{1,3}([.,]\d{3})+$/

/** The field each error is about: it gets the error's text as its description, a red edge, and focus after a failed Add. */
function fieldOf(error: CustomError, form: CustomForm): FieldKey {
  const isVa = form.mode === 'va'
  switch (error) {
    case 'errName':
    case 'errNameLong': return 'name'
    case 'errThousands': return !isVa && GROUPED.test(form.watts.trim()) ? 'watts' : 'surge'
    case 'errVa': return form.volts.trim() === '' || !(Number(form.volts) > 0) ? 'volts' : 'amps'
    case 'errWatts': return 'watts'
    case 'errSurge': return 'surge'
    case 'errDuty': return 'duty'
  }
}

interface FieldProps {
  id: string
  label: string
  error: ReactNode
  /** The whole row at any width. */
  isWide?: boolean
  /** The whole row while the form is narrow: its placeholder is a sentence. */
  isLong?: boolean
  children: ReactNode
}

/** A label over its input, and under it what is wrong with it. */
function Field({ id, label, error, isWide = false, isLong = false, children }: FieldProps) {
  return (
    <div className={`field${isWide ? ' field--grow' : ''}${isLong ? ' field--long' : ''}`}>
      <label className="field__label" htmlFor={id}>{label}</label>
      {children}
      {error}
    </div>
  )
}

export function CustomApplianceForm({ store, commit, onAdded }: { store: Store; commit: (s: Store) => void; onAdded: (name: string) => void }) {
  const { t, locale } = useLocale()
  const [form, setForm] = useState<CustomForm>(EMPTY_FORM)
  const [error, setError] = useState<CustomError | null>(null)
  const nameRef = useRef<HTMLInputElement>(null)
  const formRef = useRef<HTMLFormElement>(null)
  const id = useId()
  const errorId = `${id}-error`
  // Counts adds, so the focus below runs once each add has rendered.
  const [added, setAdded] = useState(0)
  // The form empties for the next one. Focus waits for the render: the first custom appliance adds a section to the list
  // above, which pushes the form down, under the footer. scrollIntoView keeps clear of it through the page's scroll-padding.
  useEffect(() => {
    if (added === 0) return
    const name = nameRef.current
    name?.focus({ preventScroll: true })
    name?.scrollIntoView({ block: 'nearest' })
  }, [added])
  const set = (patch: Partial<CustomForm>) => { setForm({ ...form, ...patch }); setError(null) }

  const project = currentProject(store)

  function submit() {
    const res = parseCustom(form, takenLoadIds(project))
    if (!res.ok) {
      setError(res.error)
      // The error renders on the next frame; focus on the field it names is what makes a screen reader read it out.
      requestAnimationFrame(() => formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus())
      return
    }
    commit(addCustom(store, res.item))
    setForm(EMPTY_FORM)
    setAdded(added + 1)
    onAdded(res.item.name)
  }

  const isVa = form.mode === 'va'
  const badField = error ? fieldOf(error, form) : null
  /** A field's input: its id for the label, and while it is the one at fault, its link to the error. */
  const input = (field: FieldKey) => ({ id: `${id}-${field}`, className: 'in', ...(field === badField ? { 'aria-invalid': true, 'aria-describedby': errorId } : {}) })
  /** What the label and the error of a field need. The error is outside the label, so it is never part of the field's name. */
  const field = (key: FieldKey, label: string) => ({
    id: `${id}-${key}`,
    label,
    error: error && key === badField && (
      <div id={errorId} className="error" role="alert">{tr(t, error, { max: CUSTOM_NAME_MAX, min: CUSTOM_DUTY_MIN_PCT, maxW: fmtInt(MAX_APPLIANCE_WATTS, locale), maxSurge: fmtInt(MAX_APPLIANCE_SURGE, locale) })}</div>
    ),
  })
  return (
    <form ref={formRef} className={`custom${isVa ? ' custom--va' : ''}`} noValidate aria-label={t.ui.customTitle} onSubmit={(e) => { e.preventDefault(); submit() }}>
      <div className="seg-row" role="group" aria-label={t.ui.powerEntry}>
        <button type="button" className={`chip chip--sm${!isVa ? ' chip--on' : ''}`} aria-pressed={!isVa} onClick={() => set({ mode: 'watts' })}>{t.ui.watts}</button>
        <button type="button" className={`chip chip--sm${isVa ? ' chip--on' : ''}`} aria-pressed={isVa} onClick={() => set({ mode: 'va' })}>{t.ui.voltsAmps}</button>
      </div>
      <div className="custom__row">
        <Field {...field('name', t.ui.name)} isWide><input ref={nameRef} type="text" maxLength={CUSTOM_NAME_MAX} value={form.name} onChange={(e) => set({ name: e.target.value })} {...input('name')} /></Field>
        {isVa ? (
          <>
            <Field {...field('volts', t.ui.volts)}><input type="number" min="0" placeholder="230" value={form.volts} onChange={(e) => set({ volts: e.target.value })} {...input('volts')} /></Field>
            <Field {...field('amps', t.ui.amps)}><input type="number" min="0" step="0.1" placeholder="3.5" value={form.amps} onChange={(e) => set({ amps: e.target.value })} {...input('amps')} /></Field>
          </>
        ) : (
          <Field {...field('watts', t.ui.runningW)}><input type="number" min="0" placeholder="750" value={form.watts} onChange={(e) => set({ watts: e.target.value })} {...input('watts')} /></Field>
        )}
        <Field {...field('duty', t.ui.dutyPctLabel)}><input type="number" min={CUSTOM_DUTY_MIN_PCT} max="100" placeholder="100" value={form.dutyPct} onChange={(e) => set({ dutyPct: e.target.value })} {...input('duty')} /></Field>
        <Field {...field('surge', t.ui.surgeOptional)} isLong><input type="number" min="0" placeholder={t.ui.sameAsRunning} value={form.surge} onChange={(e) => set({ surge: e.target.value })} {...input('surge')} /></Field>
        <button type="submit" className="btn btn--primary custom__submit">{t.ui.addAppliance}</button>
      </div>
    </form>
  )
}
