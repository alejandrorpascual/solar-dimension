import { hasPanels, type SizingResult } from './sizing'
import type { BatteryPick } from './sizing/types'

/** What a battery looks like: a floor cabinet, a rack module, or a block with its posts on top. */
export type BatteryForm = 'cabinet' | 'module' | 'block' | 'smallBlock'

/** Batteries drawn as `rows` shelves of `cols`; a bank too big to draw whole shows part of it. */
export interface BankLayout { form: BatteryForm; isAgm: boolean; unitV: number; unitKwh: number; cols: number; rows: number; shown: number; isPart: boolean }
/** Units side by side. */
export interface InverterLayout { unitKw: number; shown: number; isPart: boolean }
export interface PanelLayout { cols: number; rows: number; shown: number; isPart: boolean }
export interface KitScene { inverter: InverterLayout; bank: BankLayout; panels: PanelLayout | null }

const CABINET_FROM_KWH = 4
const MOST_BATTERIES = 20
const MOST_COLS = 8
const MOST_ROWS = 5
/** Cabinets and blocks with no series string stand side by side up to this many. */
const SIDE_BY_SIDE = 6
/** How much of a bank too big to draw whole is drawn. */
const PART_BATTERIES = 16
const PART_COLS = 4
const PART_MODULES = 3
const MOST_INVERTERS = 3
const MOST_PANELS = 12
const PART_PANELS = 8
const ONE_ROW_PANELS = 6

function batteryForm(unitV: number, unitKwh: number, isAgm: boolean): BatteryForm {
  if (isAgm || unitV < 24) return unitV <= 6 ? 'smallBlock' : 'block'
  return unitV >= 48 && unitKwh >= CABINET_FROM_KWH ? 'cabinet' : 'module'
}

/** Each shelf is one series string, so the drawing shows the bank as it is wired. */
export function bankLayout(b: Pick<BatteryPick, 'count' | 'series' | 'parallel' | 'unitV' | 'unitWh'>, isAgm: boolean): BankLayout {
  const unitKwh = b.unitWh / 1000
  const form = batteryForm(b.unitV, unitKwh, isAgm)
  const isLoose = b.series === 1 && form !== 'module'
  const cols = isLoose ? Math.min(b.count, SIDE_BY_SIDE) : b.series
  const rows = isLoose ? Math.ceil(b.count / cols) : b.parallel
  const kind = { form, isAgm, unitV: b.unitV, unitKwh }
  if (b.count <= MOST_BATTERIES && cols <= MOST_COLS && rows <= MOST_ROWS) return { ...kind, cols, rows, shown: b.count, isPart: false }
  const partCols = isLoose ? PART_COLS : Math.min(b.series, MOST_COLS)
  const partRows = isLoose ? 1 : Math.min(b.parallel, Math.floor(PART_BATTERIES / partCols), partCols === 1 ? PART_MODULES : PART_COLS)
  return { ...kind, cols: partCols, rows: partRows, shown: partCols * partRows, isPart: true }
}

export function panelLayout(panels: number): PanelLayout {
  const isPart = panels > MOST_PANELS
  const shown = isPart ? PART_PANELS : panels
  const rows = shown > ONE_ROW_PANELS && shown % 2 === 0 ? 2 : 1
  return { cols: shown / rows, rows, shown, isPart }
}

/** The kit as things to look at, or null while there is no load to size one for. Panels past a kit are not among its parts. */
export function kitScene(r: SizingResult): KitScene | null {
  if (r.empty || !r.battery) return null
  const shown = Math.min(r.inverter.count, MOST_INVERTERS)
  return {
    inverter: { unitKw: r.inverter.unitW / 1000, shown, isPart: shown < r.inverter.count },
    bank: bankLayout(r.battery, r.chemistry === 'agm'),
    panels: hasPanels(r) && !r.solar.isBeyondKit ? panelLayout(r.solar.panels) : null,
  }
}
