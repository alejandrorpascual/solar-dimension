import { X } from 'lucide-react'
import { Fragment, useEffect, useRef } from 'react'
import { useLocale } from '../hooks/useLocale'
import { applianceName, applianceNote, tr, type Dictionary, type Locale } from '../i18n'
import { fmtW } from '../i18n/format'
import { mayRunOn240V, needsSplitPhase, type CatalogItem } from '../lib/catalog'
import { isWholeHome } from '../lib/home-use'
import type { DutyHint } from '../lib/load-kinds'
import type { SelectedItem } from '../lib/sizing'
import { DutyControl } from './DutyControl'
import { QtyStepper } from './QtyStepper'

interface Props {
  item: CatalogItem; title?: string; qty: number
  onInc: () => void; onSet: (n: number) => void; onRemove?: () => void
  /** How much of each hour it runs; null for an always-on load, which shows nothing extra. */
  duty?: DutyHint | null
  /** The appliance as sized for this project, once added; the duty picker needs it. */
  selected?: SelectedItem
  onDuty?: (duty: number | null) => void
}

/** "150 W", "800 W start-up", "runs 35% of the time". The share is left out where the row's picker already says it. */
function specs(item: CatalogItem, averageDuty: number, duty: DutyHint | null, hasDutyPicker: boolean, t: Dictionary, locale: Locale): string[] {
  const runs = !duty || hasDutyPicker ? '' : isWholeHome(item) ? tr(t, 'averageDraw', { w: fmtW(item.watts * averageDuty, locale) })
    : duty.kind === 'cycling' ? tr(t, 'specRuns', { pct: duty.pct }) : tr(t, 'specBursts', { min: duty.minutesPerHour })
  return [fmtW(item.watts, locale), item.surge > item.watts ? tr(t, 'specStart', { surge: fmtW(item.surge, locale) }) : '', runs].filter(Boolean)
}

/** One appliance: what it draws, and either Add or how many are on the list. */
export function ApplianceCard({ item, title, qty, onInc, onSet, onRemove, duty = null, selected, onDuty }: Props) {
  const { t, locale } = useLocale()
  const on = qty > 0
  const name = applianceName(t, item)
  const addRef = useRef<HTMLButtonElement>(null)
  const plusRef = useRef<HTMLButtonElement>(null)
  // Add and the quantity buttons replace each other, and a button that unmounts drops focus to the page.
  const isSwapping = useRef(false)
  useEffect(() => {
    if (!isSwapping.current) return
    isSwapping.current = false
    const isFocusLost = !document.activeElement || document.activeElement === document.body
    if (isFocusLost) (on ? plusRef : addRef).current?.focus()
  }, [on])
  const change = (run: () => void, swaps: boolean) => {
    isSwapping.current = swaps
    run()
  }
  /** Removing a custom appliance takes its row away: focus goes to the next row, or the search when none is left. */
  const remove = (from: HTMLElement) => {
    const card = from.closest('.card')
    const neighbour = card?.nextElementSibling ?? card?.previousElementSibling
    const next = neighbour?.querySelector('button') ?? document.querySelector<HTMLElement>('.find input')
    next?.focus()
    onRemove?.()
  }
  const picker = duty?.kind === 'cycling' && !isWholeHome(item) && selected && onDuty ? <DutyControl item={selected} name={name} onDuty={onDuty} /> : null
  return (
    <li className={`card${on ? ' card--on' : ''}`}>
      <div className="card__body">
        <span className="card__name">{title ?? name}</span>
        <span className="card__spec">
          {specs(item, selected?.effectiveDuty ?? item.duty, duty, picker !== null, t, locale).map((s, i) => <Fragment key={s}>{i > 0 && ' · '}<span>{s}</span></Fragment>)}
        </span>
        {needsSplitPhase(item) && <span className="card__note">{t.ui.splitPhase}</span>}
        {mayRunOn240V(item) && <span className="card__note">{t.ui.checkNameplate240}</span>}
        {item.isCustom && <span className="hint">{applianceNote(t, item)}</span>}
      </div>
      {picker}
      {onRemove && (
        <button type="button" className="x" aria-label={tr(t, 'remove', { name })} onClick={(e) => remove(e.currentTarget)}><X size={16} aria-hidden="true" /></button>
      )}
      {isWholeHome(item) ? null : on ? (
        <QtyStepper name={name} qty={qty} hasBinAtOne={false} plusRef={plusRef} onSet={(n) => change(() => onSet(n), n === 0)} />
      ) : (
        <button ref={addRef} type="button" className="btn btn--tone add" aria-label={tr(t, 'addOne', { name })} onClick={() => change(onInc, true)}>{t.ui.add}</button>
      )}
    </li>
  )
}
