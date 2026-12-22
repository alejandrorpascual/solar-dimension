import { useId, type CSSProperties, type ReactNode } from 'react'
import { useLocale } from '../../hooks/useLocale'
import { kitScene } from '../../lib/kit-scene'
import { sceneCaptions, type Caption } from '../../lib/kit-scene-captions'
import type { SizingResult } from '../../lib/sizing'
import { keepUnits } from '../keep-units'
import { batteryArt } from './battery-art'
import { inverterArt } from './inverter-art'
import { Dot, Line, TONE, type Art } from './iso'
import { panelArt } from './panel-art'

/** The room each drawing gets, in drawing units, and the most height it may take. */
const ROOM = {
  withPanels: { panels: [482, 266], battery: [404, 279], inverter: [344, 276] },
  noPanels: { panels: [0, 0], battery: [460, 279], inverter: [380, 276] },
} as const
/** The part of its room a drawing may fill side to side. */
const FILL = 0.865
const HEADROOM = 28
/** The bank stands nearer the reader than the rest. */
const BANK_FORWARD = 44
const LEADER = 14

interface Item { key: string; room: readonly [number, number]; art: Art; forward: number; caption: Caption }

function fit({ art, room }: Item): number {
  return Math.min(art.zoom, (room[0] * FILL) / art.w, room[1] / art.h)
}

function Drawing({ item, floor }: { item: Item; floor: number }) {
  const { art, room: [width], forward } = item
  const k = fit(item)
  const [x, y] = [(width - art.w * k) / 2, floor + forward - art.bottom * k]
  const [u, v] = [x + art.anchor[0] * k, y + art.anchor[1] * k]
  const end = floor + BANK_FORWARD + LEADER
  const layer = (body: ReactNode) => <g transform={`translate(${x} ${y}) scale(${k})`}>{body}</g>
  return (
    <svg className="kscene__art" viewBox={`0 0 ${width} ${end}`} aria-hidden="true" strokeLinejoin="round" strokeLinecap="round">
      {layer(art.ground)}
      {layer(art.body)}
      <g className="kscene__leader"><Line d={`M${u} ${v}V${end}`} stroke={TONE.green} width={1.6} /><Dot x={u} y={v} r={4.5} fill={TONE.green} stroke={TONE.bright} width={2} /></g>
    </svg>
  )
}

/** The kit drawn as it will stand: panels, battery bank and inverter, each with its size under it. */
export function KitScene({ result }: { result: SizingResult }) {
  const { t, locale } = useLocale()
  const id = useId().replace(/\W/g, '')
  const scene = kitScene(result)
  const captions = sceneCaptions(result, t, locale)
  if (!scene || !captions) return null
  const room = scene.panels ? ROOM.withPanels : ROOM.noPanels
  const items: Item[] = [
    ...(scene.panels && captions.panels ? [{ key: 'panels', room: room.panels, art: panelArt(scene.panels, `${id}p`), forward: 0, caption: captions.panels }] : []),
    { key: 'battery', room: room.battery, art: batteryArt(scene.bank, `${id}b`), forward: BANK_FORWARD, caption: captions.battery },
    { key: 'inverter', room: room.inverter, art: inverterArt(scene.inverter, `${id}i`), forward: 0, caption: captions.inverter },
  ]
  const floor = Math.ceil(Math.max(...items.map((item) => item.art.h * fit(item) - item.forward))) + HEADROOM
  // Each column is as wide as its room, so the three drawings keep one scale and one floor.
  const columns = { '--kscene-cols': items.map(({ room: [width] }) => `minmax(0, ${width}fr)`).join(' ') } as CSSProperties
  return (
    <ul className="kscene" aria-label={t.ui.sceneLabel} style={columns}>
      {items.map((item) => (
        <li key={item.key} className="kscene__item">
          <div className="kscene__stage">
            <Drawing item={item} floor={floor} />
            {item.caption.badge && <span className="kscene__badge">{item.caption.badge}</span>}
          </div>
          <div className="kscene__caption">
            <p className="kscene__total">{keepUnits(item.caption.total)}</p>
            <p className="kscene__name">{item.caption.name}</p>
            {item.caption.details.map((line) => <p key={line} className="kscene__detail">{keepUnits(line)}</p>)}
          </div>
        </li>
      ))}
    </ul>
  )
}
