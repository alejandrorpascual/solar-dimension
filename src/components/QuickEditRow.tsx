import { useLocale } from '../hooks/useLocale'
import { tr } from '../i18n'
import { fmtW } from '../i18n/format'
import { isWholeHome } from '../lib/home-use'
import { averageWatts } from '../lib/load-kinds'
import type { SelectedItem } from '../lib/sizing'
import { DutyControl } from './DutyControl'
import { keepUnits } from './keep-units'
import { QtyStepper } from './QtyStepper'

interface Props {
  item: SelectedItem
  name: string
  onQty: (n: number) => void
  onDuty: (duty: number | null) => void
}

/** One selected appliance in the quick-edit panel: its name, watts and average, its duty when it cycles, and the count. */
export function QuickEditRow({ item, name, onQty, onDuty }: Props) {
  const { t, locale } = useLocale()
  const isMany = item.qty > 1
  // One unit's watts, as step 1 prints them, times how many there are; the average is then of all of them, and says so.
  const watts = isMany ? tr(t, 'wattsEach', { qty: item.qty, w: fmtW(item.watts, locale) }) : fmtW(item.watts, locale)
  const average = item.kind === 'continuous' ? '' : ` · ${tr(t, isMany ? 'averageDrawAll' : 'averageDraw', { w: fmtW(averageWatts(item), locale) })}`
  return (
    <li className="qedit__row" data-item-id={item.id} tabIndex={isWholeHome(item) ? -1 : undefined}>
      <div className="qedit__name">
        <span className="qedit__title">{name}</span>
        <span className="num qedit__watts">{keepUnits(`${watts}${average}`)}</span>
      </div>
      {/* A sibling of the name: on a phone the duty line then gets the row's width, not what the buttons leave of it. */}
      {item.kind === 'cycling' && !isWholeHome(item) && <DutyControl item={item} name={name} onDuty={onDuty} />}
      {!isWholeHome(item) && <QtyStepper name={name} qty={item.qty} onSet={onQty} />}
    </li>
  )
}
