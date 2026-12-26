import type { CSSProperties } from 'react'
import { useLocale } from '../../hooks/useLocale'
import { trh } from '../../i18n'
import type { HouseSpots, SpotId } from '../../lib/house/spots'
import { HouseDrawing } from './HouseDrawing'

/** Where each pill stands, in the drawing's own units, so it stays by its appliance at any size. */
const PLACES: Record<SpotId | 'more', readonly [number, number]> = {
  ac: [34, 132], screen: [203, 158], cold: [84, 268], lights: [204, 230], meter: [26, 24], more: [100, 318],
}
const WIDTH = 390
const HEIGHT = 400
const at = (place: keyof typeof PLACES): CSSProperties => ({ left: `${(PLACES[place][0] / WIDTH) * 100}%`, top: `${(PLACES[place][1] / HEIGHT) * 100}%` })

interface Props {
  spots: HouseSpots
  isAskingAc: boolean
  kit: { panels: number } | null
  /** Opens the list of what is on, with these first. */
  onOpen: (ids: string[]) => void
}

/** The drawn house with what is on in it. Each pill opens what it names, to change or take off. */
export function HouseScene({ spots: { spots, others }, isAskingAc, kit, onOpen }: Props) {
  const { t } = useLocale()
  const on = new Set(spots.map((s) => s.id))
  return (
    <div className="hscene">
      <HouseDrawing on={on} isAskingAc={isAskingAc} hasOthers={others.length > 0} kit={kit} />
      {isAskingAc && <span className="hpill hpill--ask" style={at('ac')}><span className="hpill__face">{t.house.pillAskAc}</span></span>}
      {spots.filter((s) => !(isAskingAc && s.id === 'ac')).map((s) => (
        <button key={s.id} type="button" className="hpill" style={at(s.id)} aria-label={trh(t, 'editSpot', { name: s.label, w: s.watts })} onClick={() => onOpen(s.itemIds)}>
          <span className="hpill__face">{s.label}<span className="hpill__w">{s.watts}</span></span>
        </button>
      ))}
      {others.length > 0 && (
        <button type="button" className="hpill" style={at('more')} aria-label={trh(t, 'editMore', { n: others.length })} onClick={() => onOpen(others.map((i) => i.id))}>
          <span className="hpill__face">{trh(t, 'more', { n: others.length })}</span>
        </button>
      )}
    </div>
  )
}
