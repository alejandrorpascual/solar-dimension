import { MAX_APPLIANCE_WATTS, SIZING, type CatalogItem, type CompressorType } from '../catalog'
import { CUSTOM_NAME_MAX, nextId } from '../custom'
import { EMPTY_READING, readingLoad, USUAL_VOLTS, type Wires } from '../home-reading'
import { ampsAsPeak, assumedPeakVolts, joinTurns, knowsUse, homeLoad, homeQuestion } from './home-use'
import type { CustomLoad, Project } from '../schema'
import { clampDuty, clampHours, clampQty, currentProject, isSampleList, removeCustom, setReading, setSolarIn, takenLoadIds, withSolarDetails, withSolarSpace } from '../store'
import { BULBS_PER_ITEM, LIGHTS_ID, type HeardAc, type HeardUse, type HouseQuestion, type HouseTurn, type LabelledLoad, type MeasuredLoad } from './turn'

/** An air conditioner heard about but not yet known well enough to size. */
export interface PendingAc { tons: number | null; compressor: CompressorType | null; qty: number }
export interface Pending {
  /** A message with the whole home's use in it, kept back until what that leaves open is answered. The list stays as it was. */
  held: HouseTurn | null
  /** The first is the one being asked about. */
  acs: PendingAc[]
  needsHours: boolean
  needsSolar: boolean
  /** The list is still the example every project starts with, which is nobody's house: the first load named replaces it. */
  isExample: boolean
}
export const NOTHING_PENDING: Pending = { held: null, acs: [], needsHours: false, needsSolar: false, isExample: false }

/** `hoursPerDay` is null for what runs nonstop. */
export interface TypicalLoad { name: string; watts: number; hoursPerDay: number | null }

export interface Applied {
  project: Project
  pending: Pending
  /** Things named with no running watts to size them by. */
  unsized: string[]
  /** Things counted at a usual figure, for the person to correct. */
  typical: TypicalLoad[]
  /** The whole home was spoken of, with too little to size it by. */
  needsUse: boolean
  /** The largest AC sold, when one named was larger and was sized as this. */
  cappedTons: number | null
  /** The voltage taken for amps read with none given. */
  assumedVolts: number | null
}

/** A house whose list is still the example, or empty: the first message replaces it, and the app asks what it leaves out. */
export const isFreshHouse = (p: Project): boolean => isSampleList(p) || !Object.values(p.qty).some((n) => n > 0)

export function startingPending(p: Project): Pending {
  return isFreshHouse(p) ? { held: null, acs: [], needsHours: true, needsSolar: p.solar === null, isExample: isSampleList(p) } : NOTHING_PENDING
}

/** Whether anything of theirs is on in the house. */
export const hasOwnLoads = (p: Project, { isExample }: Pending): boolean => !(isExample && isSampleList(p)) && Object.values(p.qty).some((n) => n > 0)

export function nextQuestion({ held, acs: [ac], needsHours, needsSolar }: Pending): HouseQuestion | null {
  if (held?.homeUse) return homeQuestion(held.homeUse)
  if (ac?.tons === null) return 'acSize'
  if (ac?.compressor === null) return 'acType'
  if (needsHours) return 'hours'
  return needsSolar ? 'solar' : null
}

/** One project edited through the store's own functions, so the assistant changes it exactly as the steps do. */
type StoreEdit = Parameters<typeof currentProject>[0]
const inStore = (p: Project, edit: (s: StoreEdit) => StoreEdit): Project =>
  currentProject(edit({ version: 1, projects: [p], currentId: p.id }))

const withQty = (p: Project, id: string, qty: number): Project => ({ ...p, qty: { ...p.qty, [id]: clampQty(qty) } })
const sameName = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase()

/** The smallest size sold that is no smaller than the one named, or the largest sold. */
export function soldTons(items: readonly CatalogItem[], tons: number): number {
  const sizes = [...new Set(items.flatMap((i) => (i.acType && i.tons ? [i.tons] : [])))].sort((a, b) => a - b)
  return sizes.find((s) => s >= tons) ?? sizes[sizes.length - 1] ?? tons
}

const acItem = (items: readonly CatalogItem[], tons: number, type: CompressorType) => {
  const size = soldTons(items, tons)
  return items.find((i) => i.tons === size && i.acType === type && !i.retired)
}

/** Takes off every air conditioner that fits what was said: "leave out the AC" names no size and means all of them. */
function withoutAcs(p: Project, items: readonly CatalogItem[], ac: HeardAc): Project {
  const size = ac.tons === null ? null : soldTons(items, ac.tons)
  const gone = items.filter((i) => i.acType && (size === null || i.tons === size) && (ac.compressor === null || i.acType === ac.compressor))
  return gone.reduce((q, i) => ((q.qty[i.id] ?? 0) > 0 ? withQty(q, i.id, 0) : q), p)
}

function onlyAc(p: Project, items: readonly CatalogItem[]): CatalogItem | null {
  const acs = items.filter((i) => i.acType && (p.qty[i.id] ?? 0) > 0)
  return acs.length === 1 ? acs[0]! : null
}

/** The AC on the list that a message with no compressor is about: the one of the size it names, or the only one there is. */
function listedAc(p: Project, items: readonly CatalogItem[], tons: number | null, justCounted: ReadonlySet<string>): CatalogItem | null {
  if (tons === null) return onlyAc(p, items)
  const ofSize = items.filter((i) => i.tons === soldTons(items, tons) && (p.qty[i.id] ?? 0) > 0 && !justCounted.has(i.id))
  return ofSize.length === 1 ? ofSize[0]! : null
}

/** One more to ask about; two of a kind named apart are one question for both. */
function withPending(acs: readonly PendingAc[], ac: PendingAc): PendingAc[] {
  const same = acs.find((a) => a.tons === ac.tons && a.compressor === ac.compressor)
  return same ? acs.map((a) => (a === same ? { ...a, qty: a.qty + ac.qty } : a)) : [...acs, ac]
}

function applyAcs(p: Project, items: readonly CatalogItem[], heard: readonly HeardAc[], waiting: readonly PendingAc[]): { project: Project; acs: PendingAc[] } {
  const fits = (a: PendingAc, tons: number | null) => a.tons === null || tons === null || soldTons(items, a.tons) === soldTons(items, tons)
  let project = p
  // Those a question is open about, each answered by at most one thing in this message; then what this message leaves open.
  let open = [...waiting]
  let left: PendingAc[] = []
  const counted = new Set<string>()
  for (const next of heard) {
    if (next.qty <= 0) {
      project = withoutAcs(project, items, next)
      open = open.filter((a) => !fits(a, next.tons))
      left = left.filter((a) => !fits(a, next.tons))
      continue
    }
    const asked = open.find((a) => fits(a, next.tons)) ?? null
    const held = !asked && left.length === 0 && (next.tons === null || next.compressor === null) ? listedAc(project, items, next.tons, counted) : null
    const known = asked ?? (held && { tons: held.tons ?? null, compressor: held.acType ?? null, qty: project.qty[held.id] ?? 1 })
    // "It is a conventional one" says nothing of how many; "only one AC" says nothing else.
    const isCount = next.compressor === null && (held !== null || next.tons === null)
    const merged: PendingAc = {
      tons: next.tons ?? known?.tons ?? null, compressor: next.compressor ?? known?.compressor ?? null,
      qty: isCount || next.qty > 1 ? next.qty : (known?.qty ?? next.qty),
    }
    open = open.filter((a) => a !== asked)
    const item = merged.tons !== null && merged.compressor ? acItem(items, merged.tons, merged.compressor) : undefined
    if (!item) {
      left = withPending(left, merged)
      continue
    }
    if (held && held.id !== item.id) project = withQty(project, held.id, 0)
    // One that was asked about is another than those on the list, and so is a second of the same kind in one message.
    const isAnother = asked !== null || counted.has(item.id)
    project = withQty(project, item.id, merged.qty + (isAnother ? (project.qty[item.id] ?? 0) : 0))
    counted.add(item.id)
  }
  return { project, acs: [...left, ...open] }
}

/** A custom load under its name: a second message about the pump corrects the pump. */
function withCustom(p: Project, name: string, load: Omit<CustomLoad, 'id' | 'name'>, qty: number): Project {
  const label = name.trim().slice(0, CUSTOM_NAME_MAX)
  const held = p.custom.find((c) => sameName(c.name, label))
  const id = held?.id ?? nextId(takenLoadIds(p))
  const item: CustomLoad = { id, name: held?.name ?? label, ...load }
  return withQty({ ...p, custom: [...p.custom.filter((c) => c.id !== id), item] }, id, qty)
}

const isSizable = (watts: number | null): watts is number => watts !== null && watts >= 1 && watts <= MAX_APPLIANCE_WATTS

const HOURS_PER_DAY = 24
/** The watts a label or the person gives, before any usual figure. */
export const saidWatts = (l: LabelledLoad): number | null => l.watts ?? (l.volts !== null && l.amps !== null ? l.volts * l.amps : null)
/** The hours a day a load runs when it is less than all of them; null for one that runs nonstop, or that nobody spoke of. */
export const partOfDay = (l: LabelledLoad): number | null =>
  l.hoursPerDay !== null && l.hoursPerDay > 0 && l.hoursPerDay < HOURS_PER_DAY ? l.hoursPerDay : null

function applyLabelled(p: Project, load: LabelledLoad): { project: Project; typical: TypicalLoad | null } | null {
  const held = p.custom.find((c) => sameName(c.name, load.name))
  if (load.qty <= 0) return { project: held ? inStore(p, (s) => removeCustom(s, held.id)) : p, typical: null }
  const said = saidWatts(load)
  const watts = said ?? held?.watts ?? load.typicalWatts
  if (!isSizable(watts) || !load.name.trim()) return null
  const whole = Math.round(watts)
  const hoursPerDay = partOfDay(load)
  // Hours not spoken of leave a load already on the list as it was; 24 of them make it nonstop again.
  const duty = hoursPerDay !== null ? Math.max(SIZING.DUTY_MIN, hoursPerDay / HOURS_PER_DAY) : load.hoursPerDay === null ? held?.duty : undefined
  const surge = said === null && held ? held.surge : whole
  const project = withCustom(p, load.name, { watts: whole, surge, note: said === null && held ? held.note : '', ...(duty !== undefined ? { duty } : {}) }, load.qty)
  const isTypical = !held && (said === null || hoursPerDay !== null)
  return { project, typical: isTypical ? { name: load.name.trim(), watts: whole, hoursPerDay } : null }
}

/** The watts a load averages: as read, or from the energy it used over a number of days. */
export function averageWattsOf(m: Pick<MeasuredLoad, 'averageWatts' | 'kwh' | 'days'>): number | null {
  if (m.averageWatts !== null) return m.averageWatts > 0 ? m.averageWatts : null
  if (m.kwh === null || m.days === null || m.kwh <= 0 || m.days <= 0) return null
  return (m.kwh * 1000) / (m.days * HOURS_PER_DAY)
}

/**
 * A measured average sets how much of each hour an appliance runs, never its running watts: a pump that averages 60 W
 * may draw 800 W while it is on, and the inverter must carry those. One the catalog has not got is sized only when its
 * highest reading is known too.
 */
function applyMeasured(p: Project, items: readonly CatalogItem[], m: MeasuredLoad): Project | null {
  const average = averageWattsOf(m)
  if (average === null) return null
  const item = m.id === null ? undefined : items.find((i) => i.id === m.id)
  if (item) {
    const qty = Math.max(1, p.qty[item.id] ?? 0)
    const duty = average / (item.watts * qty)
    if (duty <= 1) return { ...withQty(p, item.id, qty), dutyOverrides: { ...p.dutyOverrides, [item.id]: clampDuty(Math.max(SIZING.DUTY_MIN, duty)) } }
  }
  const peak = m.peakWatts
  if (!isSizable(peak) || peak < average || !m.name.trim()) return null
  const watts = Math.round(peak)
  const duty = Math.max(SIZING.DUTY_MIN, Math.min(1, average / watts))
  const base = item ? withQty(p, item.id, 0) : p
  return withCustom(base, m.name, { watts, surge: Math.max(watts, item?.surge ?? 0), note: '', ...(duty < 1 ? { duty } : {}) }, 1)
}

/** The amps read at the panel, held to the same checks as the form on step 1. */
function applyHomeAmps(p: Project, read: NonNullable<HouseTurn['homeAmps']>): Project | null {
  const wires: Wires = read.amps2 === null ? 1 : 2
  const held = p.custom.find((c) => c.reading)
  const result = readingLoad({
    ...EMPTY_READING, wires, volts: String(read.volts ?? USUAL_VOLTS[wires]), amps: [String(read.amps1), String(read.amps2 ?? '')],
    startAmps: read.startAmps === null ? '' : String(read.startAmps),
  }, held?.id ?? nextId(takenLoadIds(p)))
  return result.ok ? inStore(p, (s) => setReading(s, result.item, false)) : null
}

/** The home as logged, in place of the list; or a new highest power for the one already sized. */
function applyHomeUse(p: Project, heard: HeardUse): Project | null {
  const held = p.custom.find((c) => c.use)
  const load = homeLoad(heard, held?.use, held?.id ?? nextId(takenLoadIds(p)), p.hours)
  return load && inStore(p, (s) => setReading(s, load, held !== undefined && !knowsUse(heard)))
}

function applySolar(p: Project, turn: HouseTurn): Project {
  const { solar: place } = turn
  if (place === 'none') return { ...p, solar: null }
  if (place === null && turn.solarSpaceM2 === null) return p
  return inStore(p, (s) => {
    const on = setSolarIn(s, p.id, true)
    const placed = place ? withSolarDetails(on, p.id, { place }) : on
    return turn.solarSpaceM2 !== null && turn.solarSpaceM2 > 0 ? withSolarSpace(placed, p.id, turn.solarSpaceM2) : placed
  })
}

/** The house after a message. What it leaves open is in `pending`, for the app to ask. */
export function applyTurn(before: Project, items: readonly CatalogItem[], heard: HouseTurn, waiting: Pending): Applied {
  const turn = waiting.held ? joinTurns(waiting.held, ampsAsPeak(heard)) : heard
  if (turn.homeUse && knowsUse(turn.homeUse) && homeQuestion(turn.homeUse)) {
    return { project: before, pending: { ...waiting, held: turn }, unsized: [], typical: [], needsUse: false, cappedTons: null, assumedVolts: null }
  }
  return applyWhole(before, items, turn, { ...waiting, held: null })
}

function applyWhole(before: Project, items: readonly CatalogItem[], turn: HouseTurn, waiting: Pending): Applied {
  const unsized: string[] = []
  const typical: TypicalLoad[] = []
  const orSkip = (next: Project | null, held: Project, name: string): Project => {
    if (!next && name.trim()) unsized.push(name.trim())
    return next ?? held
  }
  const hasLoads = turn.appliances.length + turn.airConditioners.length + turn.measured.length + turn.labelled.length > 0 || turn.lightBulbs !== null || turn.homeAmps !== null || turn.homeUse !== null
  // Asked again of the list itself: a saved one may have loaded since the house was opened on the example.
  const isExample = waiting.isExample && isSampleList(before)
  const start: Project = hasLoads && isExample ? { ...before, qty: {}, dutyOverrides: {} } : before

  // The reading first: it stands in place of the list, and what else was named comes on top of it.
  const logged = turn.homeUse && applyHomeUse(start, turn.homeUse)
  const amps = logged ? null : turn.homeAmps
  const read = logged ?? (amps ? orSkip(applyHomeAmps(start, amps), start, `${amps.amps1} A`) : start)
  const known = new Set(items.map((i) => i.id))
  const listed = turn.appliances.filter((a) => known.has(a.id)).reduce((p, a) => withQty(p, a.id, a.qty), read)
  const lit = turn.lightBulbs === null ? listed : withQty(listed, LIGHTS_ID, Math.ceil(Math.max(0, turn.lightBulbs) / BULBS_PER_ITEM))
  const labelled = turn.labelled.reduce((p, l) => {
    const next = applyLabelled(p, l)
    if (next?.typical) typical.push(next.typical)
    return orSkip(next && next.project, p, l.name)
  }, lit)
  // What one appliance was measured to use is already in what the whole home was.
  const measured = (logged ? [] : turn.measured).reduce((p, m) => orSkip(applyMeasured(p, items, m), p, m.name), labelled)
  const { project: cooled, acs } = applyAcs(measured, items, turn.airConditioners, logged ? [] : waiting.acs)
  const largest = Math.max(...items.map((i) => (i.acType ? i.tons ?? 0 : 0)))
  const hours = turn.hours !== null && turn.hours > 0 ? clampHours(Math.max(1, Math.round(turn.hours))) : cooled.hours
  return {
    project: applySolar({ ...cooled, hours }, turn),
    pending: {
      held: null, acs,
      needsHours: waiting.needsHours && turn.hours === null,
      isExample: isExample && !hasLoads,
      needsSolar: waiting.needsSolar && turn.solar === null && turn.solarSpaceM2 === null,
    },
    unsized,
    typical,
    needsUse: turn.homeUse !== null && !logged,
    cappedTons: turn.airConditioners.some((a) => a.qty > 0 && a.tons !== null && a.tons > largest) ? largest : null,
    assumedVolts: logged ? assumedPeakVolts(turn.homeUse!) : turn.homeAmps && turn.homeAmps.volts === null ? Number(USUAL_VOLTS[turn.homeAmps.amps2 === null ? 1 : 2]) : null,
  }
}
