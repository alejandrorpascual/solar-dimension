import { SOLAR, type SolarPick } from './solar'

/** The map's own size; the drawing scales to whatever room it gets. */
export const MAP = { W: 940, H: 600 } as const
/** One panel as it lies, in metres. */
const PANEL = { W: 1.13, H: 2.28 } as const
const COLUMN_M = 1.15
/** From the top of one row to the next: what is left of a panel's space once its width is taken. */
const rowM = (place: SolarPick['place']) => SOLAR.M2_PER_PANEL[place] / COLUMN_M
export const PITCH = { W: 105, H: 68 } as const
/** How wide the panels lie for their height. A plan is all the map shows, so it takes more of the map's own shape. */
const ASPECT = { plan: 2, site: 2.4 } as const
const LAND_ASPECT = 1.75
const PLAN_MARGIN_M = 0.3
/** Past this many panels each row is drawn as one strip, and never more strips than the screen has lines for. */
const MOST_DRAWN = 5_000
const MOST_STRIPS = 400
/** An array narrower than this on screen gets a ring, or nobody would find it. */
const SPECK_PX = 14
const MOST_SQUARES = 150

/** How close the map looks: all the space, all the panels, or a few of them. */
export const MAP_LEVELS = ['whole', 'panels', 'close'] as const
export type MapLevel = (typeof MAP_LEVELS)[number]

interface Box { x: number; y: number; w: number; h: number }
type SiteInput = Pick<SolarPick, 'place' | 'panels' | 'wiredFit' | 'roofM2'>

/** The space and the panels on it, in metres. A plan shows every place a panel could go; a site is too big for that and shows only the panels. */
export interface Site { isPlan: boolean; slots: number; cols: number; rowM: number; land: Box; array: Box; pitch: Box | null }

export function solarSite(s: SiteInput): Site {
  const isPlan = s.wiredFit <= SOLAR.KIT_MAX_PANELS
  const slots = isPlan ? s.wiredFit : s.panels
  const row = rowM(s.place)
  const rows = Math.max(1, Math.round(Math.sqrt((slots * COLUMN_M) / (ASPECT[isPlan ? 'plan' : 'site'] * row))))
  const cols = Math.max(1, Math.ceil(slots / rows))
  const size = { w: cols * COLUMN_M, h: Math.ceil(slots / cols) * row }
  if (isPlan) {
    const margin = 2 * PLAN_MARGIN_M
    return { isPlan, slots, cols, rowM: row, land: { x: 0, y: 0, w: size.w + margin, h: size.h + margin }, array: { x: PLAN_MARGIN_M, y: PLAN_MARGIN_M, ...size }, pitch: null }
  }
  const w = Math.max(size.w, Math.sqrt(s.roofM2 * LAND_ASPECT))
  const land = { x: 0, y: 0, w, h: Math.max(size.h, s.roofM2 / w) }
  const array = { x: (land.w - size.w) * 0.36, y: (land.h - size.h) * 0.42, ...size }
  const pitch = s.place === 'land' ? { x: array.x + array.w + Math.max(8, array.w * 0.05), y: array.y, w: PITCH.W, h: PITCH.H } : null
  return { isPlan, slots, cols, rowM: row, land, array, pitch }
}

/** Metres to map units: `x * scale + dx`. */
export interface View { scale: number; dx: number; dy: number }

/** Room kept free around the drawing for its labels, the scale bar and the zoom buttons. */
const PAD = { x: 40, top: 56, bottom: 84 } as const

export function mapView({ land, array, pitch }: Site, level: MapLevel): View {
  const box = level === 'whole' ? land
    : level === 'panels' ? { x: array.x, y: array.y, w: pitch ? pitch.x + pitch.w - array.x : array.w, h: Math.max(array.h, pitch?.h ?? 0) }
    : { x: array.x - 1.5, y: array.y - 1.5, w: 22, h: 12 }
  const room = { w: MAP.W - 2 * PAD.x, h: MAP.H - PAD.top - PAD.bottom }
  const scale = Math.min(room.w / box.w, room.h / box.h)
  return { scale, dx: PAD.x + (room.w - box.w * scale) / 2 - box.x * scale, dy: PAD.top + (room.h - box.h * scale) / 2 - box.y * scale }
}

/** A point of the site as shares of the map, 0 to 1, for what is laid over the drawing. */
export const onMap = (v: View, x: number, y: number) => ({ x: (x * v.scale + v.dx) / MAP.W, y: (y * v.scale + v.dy) / MAP.H })

export const isSpeck = (site: Site, v: View): boolean => site.array.w * v.scale < SPECK_PX

const cm = (n: number) => Math.round(n * 100) / 100
const rect = ({ x, y, w, h }: Box) => `M${cm(x)} ${cm(y)}h${cm(w)}v${cm(h)}h${cm(-w)}z`
export const boxPath = rect

/** Where panel `i` lies: rows fill left to right, top to bottom. */
export const slotBox = ({ array, cols, rowM: row }: Site, i: number): Box =>
  ({ x: array.x + (i % cols) * COLUMN_M, y: array.y + Math.floor(i / cols) * row + 0.1, w: PANEL.W, h: PANEL.H })

const boxes = (site: Site, from: number, to: number): string => {
  let path = ''
  for (let i = from; i < to; i++) path += rect(slotBox(site, i))
  return path
}

export function panelsPath(site: Site, panels: number): string {
  if (panels <= MOST_DRAWN) return boxes(site, 0, panels)
  const { array, rowM: row } = site
  const strips = Math.min(MOST_STRIPS, Math.round(array.h / row))
  const pitch = array.h / strips
  return Array.from({ length: strips }, (_, r) => rect({ x: array.x, y: array.y + r * pitch, w: array.w, h: (pitch * PANEL.H) / row })).join('')
}

/** The places still free on a plan. */
export const freePath = (site: Site, panels: number): string => (site.isPlan ? boxes(site, panels, site.slots) : '')

/** The cells of the panels near enough to show them. */
export function cellsPath(site: Site, panels: number, level: MapLevel): string {
  if (!site.isPlan && level !== 'close') return ''
  const [rows, cols] = site.isPlan ? [Infinity, site.cols] : [3, Math.min(site.cols, 24)]
  let path = ''
  for (let i = 0; i < Math.min(panels, rows * site.cols); i++) {
    if (i % site.cols >= cols) continue
    const { x, y, w, h } = slotBox(site, i)
    path += `M${cm(x + w / 2)} ${cm(y)}v${h}` + [1, 2, 3].map((q) => `M${cm(x)} ${cm(y + (q * h) / 4)}h${w}`).join('')
  }
  return path
}

/** A grid over the space in round amounts of the reader's unit: the biggest squares that still number `MOST_SQUARES` or fewer. */
export function landGrid({ land }: Site, unitM2: number): { square: number; path: string } {
  let square = 1
  while ((land.w * land.h) / unitM2 / square > MOST_SQUARES) square *= 10
  const side = Math.sqrt(square * unitM2)
  let path = ''
  for (let x = side; x < land.w; x += side) path += `M${cm(x)} 0v${cm(land.h)}`
  for (let y = side; y < land.h; y += side) path += `M0 ${cm(y)}h${cm(land.w)}`
  return { square, path }
}

const SCALE_BAR_MAX = 170
/** The longest 1, 2 or 5 metres (tens, hundreds…) the scale bar has room for. */
export function scaleBar({ scale }: View): { metres: number; share: number } {
  const room = SCALE_BAR_MAX / scale
  const power = 10 ** Math.floor(Math.log10(room))
  const metres = [5, 2, 1].map((n) => n * power).find((n) => n <= room) ?? power
  return { metres, share: (metres * scale) / MAP.W }
}
