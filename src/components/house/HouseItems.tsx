import { useState } from 'react'
import { useCatalog } from '../../hooks/useCatalog'
import { useLocale } from '../../hooks/useLocale'
import { applianceName } from '../../i18n'
import { fmtW } from '../../i18n/format'
import type { SelectedItem } from '../../lib/sizing'
import { QtyStepper } from '../QtyStepper'

interface Props {
  items: readonly SelectedItem[]
  /** The ones pressed in the house: they stand first. */
  first: readonly string[]
  onQty: (id: string, n: number) => void
}

/** Everything on in the house, each with its count. One at none leaves the list; Undo brings it back. */
export function HouseItems({ items, first, onQty }: Props) {
  const { t, locale } = useLocale()
  const catalog = useCatalog()
  // The order it opened in: a row must not move under a finger that is pressing it.
  const [order] = useState(() => [...first, ...items.map((i) => i.id).filter((id) => !first.includes(id))])
  const shown = [...items].sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id))
  return (
    <ul className="hitems">
      {shown.map((i) => {
        const name = applianceName(t, catalog.find((c) => c.id === i.id) ?? i)
        return (
          <li key={i.id} className="hitems__row">
            <span className="hitems__name">{name}<span className="hitems__w">{fmtW(i.totalWatts, locale)}</span></span>
            <QtyStepper name={name} qty={i.qty} onSet={(n) => onQty(i.id, n)} />
          </li>
        )
      })}
    </ul>
  )
}
