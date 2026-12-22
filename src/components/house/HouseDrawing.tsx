import type { SpotId } from '../../lib/house/spots'

const COLUMN = 43.5
/** What fits along the drawn roof: a bigger array still shows as a full roof. */
const PANELS_SHOWN = 8
const LAMPS = [[158, 96], [338, 96], [158, 234], [338, 234]] as const
const STARS = [[40, 30, 1.5], [104, 14, 1], [168, 40, 1.5], [236, 18, 1], [300, 44, 1.5], [362, 20, 1]] as const

export interface HouseLights {
  on: ReadonlySet<SpotId>
  /** An air conditioner was named, and its size or kind is being asked. */
  isAskingAc: boolean
  hasOthers: boolean
  /** The kit stands in the house, with this many panels on it. */
  kit: { panels: number } | null
}

const cls = (base: string, isOn: boolean) => `${base}${isOn ? ` ${base}--on` : ''}`

function Panels({ count }: { count: number }) {
  return (
    <g className="hdraw__panels">
      {Array.from({ length: Math.min(PANELS_SHOWN, count) }, (_, i) => 24 + i * COLUMN).map((x) => (
        <g key={x}>
          <path className="hdraw__panel" d={`M${x} 80l9-24h30l-9 24z`} />
          <path className="hdraw__cells" d={`M${x + 4.5} 68h30M${x + 15} 80l9-24`} />
        </g>
      ))}
    </g>
  )
}

function KitInRoom() {
  return (
    <g className="hdraw__kit">
      <path d="M262 340h43v-14" className="hdraw__cable" />
      <rect x="212" y="286" width="52" height="76" rx="4" />
      <rect x="284" y="286" width="44" height="42" rx="4" />
      <path className="hdraw__display" d="M218 293h40v14h-40zM291 293h30v15h-30z" />
      <path className="hdraw__glow" d="M223 300h5M241 300h4M248 300h5" strokeWidth="4" />
      <path className="hdraw__glow" d="M294 301q4-7 8 0t8 0 8 0" />
      <path className="hdraw__vents" d="M222 340h20M222 346h20M222 352h20M294 316v6M300 316v6M306 316v6M312 316v6M318 316v6" />
    </g>
  )
}

/** The house with the power out. A room is lit when something in it is on; its words are the pills over it. */
export function HouseDrawing({ on, isAskingAc, hasOthers, kit }: HouseLights) {
  const isWholeLit = on.has('lights') || on.has('meter')
  const isBedLit = isWholeLit || on.has('ac') || isAskingAc
  const isLivingLit = isWholeLit || on.has('screen')
  const isKitchenLit = isWholeLit || on.has('cold') || hasOthers
  const rooms = [[26, 96, 162, 124, isBedLit], [200, 96, 164, 124, isLivingLit], [26, 234, 162, 130, isKitchenLit], [200, 234, 164, 130, isWholeLit]] as const
  const lit = [isBedLit, isLivingLit, isKitchenLit, isWholeLit || kit !== null]
  return (
    <svg className="hdraw" aria-hidden="true" viewBox="0 0 390 400" strokeLinejoin="round" strokeLinecap="round">
      {STARS.map(([x, y, r]) => <circle key={x} className="hdraw__star" cx={x} cy={y} r={r} />)}
      <rect className="hdraw__ground" y="372" width="390" height="28" />
      <path className="hdraw__walls" d="M14 82h362v290H14z" />
      {rooms.map(([x, y, width, height, isLit]) => <rect key={`${x} ${y}`} className={cls('hdraw__room', isLit)} x={x} y={y} width={width} height={height} />)}
      {kit && <rect className="hdraw__kitroom" x="200" y="234" width="164" height="130" />}
      {LAMPS.map(([x, y], i) => (
        <g key={`${x} ${y}`} className={cls('hdraw__thing', on.has('lights'))} data-lit={lit[i] || undefined}>
          <path d={`M${x} ${y}v14M${x - 11} ${y + 24}a11 11 0 0 1 22 0z`} />
          {on.has('lights') && <circle cx={x} cy={y + 26} r="4" />}
        </g>
      ))}
      <g className={`${cls('hdraw__thing', on.has('ac'))}${isAskingAc ? ' hdraw__thing--ask' : ''}`} data-lit={isBedLit || undefined}>
        <rect x="40" y="108" width="76" height="24" rx="5" />
        <path d="M48 125h60" />
      </g>
      <path className="hdraw__thing" data-lit={isBedLit || undefined} d="M36 204h138v15H36zM38 204v-6q0-6 8-6h28q8 0 8 6v6zM36 219v-34" />
      <g className={cls('hdraw__thing', on.has('screen'))} data-lit={isLivingLit || undefined}>
        <rect className={cls('hdraw__screen', on.has('screen'))} x="222" y="112" width="84" height="48" rx="4" />
        <path d="M212 219v-14h134v14zM331 205v-8h14v8zM334 197v-11M342 197v-11" />
      </g>
      <g className={cls('hdraw__thing', on.has('cold'))} data-lit={isKitchenLit || undefined}>
        <rect x="34" y="258" width="48" height="106" rx="5" />
        <path d="M34 294h48M42 270v14M42 304v20" />
      </g>
      <path className={cls('hdraw__thing', hasOthers)} data-lit={isKitchenLit || undefined} d="M100 364v-42h80v42zM100 332h80M140 332v32" />
      {kit && kit.panels > 0 && <Panels count={kit.panels} />}
      {kit && <KitInRoom />}
    </svg>
  )
}
