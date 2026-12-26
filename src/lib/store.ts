import { DEFAULT_LOCALE, getDictionary, LOCALES, tr, type Dictionary } from '../i18n'
import { SIZING } from './catalog'
import { isCustomLoadId } from './custom'
import { isWholeHome } from './home-use'
import { DEFAULT_ELECTRICAL, HOURS_MAX, HOURS_MIN, PROJECT_NAME_MAX, type CustomLoad, type Electrical, type Project, type Solar, type Store } from './schema'
import { MOST_PANELS, SOLAR } from './solar'
import { newestById } from './sync'

/** A typical home. Every first project started with this list once, so copies of it are still saved in browsers and accounts. */
export const EXAMPLE_QTY: Record<string, number> = { fridge: 1, lights: 1, router: 1, tv: 1, phone: 2, laptop: 1 }
const DEFAULT_HOURS = 10
const DEFAULT_ROOF_M2 = 40
/** The smallest duty a typed value can store; the engine applies its own floor too. */
const DUTY_FLOOR = 0.01
const ID_PREFIX = 'p'
const SEED_ID = `${ID_PREFIX}1`
/** The language a project is named in when the caller names none: the app's default. */
const DEFAULT_NAMES = getDictionary(DEFAULT_LOCALE)
/** The first project's name in every language, so one nobody has renamed can be told from one a person named. */
const FIRST_NAMES = LOCALES.map((locale) => getDictionary(locale).ui.firstProject)

function nextId(projects: readonly Project[]): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') return crypto.randomUUID()
  const max = projects.reduce((m, p) => Math.max(m, Number(p.id.slice(ID_PREFIX.length)) || 0), 0)
  return `${ID_PREFIX}${max + 1}`
}

const now = (): number => Date.now()

type Blank = Omit<Project, 'id' | 'name' | 'requester' | 'updatedAt'>

/** What a project holds before anyone has chosen anything: no appliances, and the app's starting battery settings. */
const blank = (): Blank => ({
  qty: {}, custom: [], hours: DEFAULT_HOURS, volts: 48, chemistry: 'lifepo4', batteryUnit: null, solar: null,
  dutyOverrides: {}, electrical: { ...DEFAULT_ELECTRICAL },
})

function newProject(projects: readonly Project[], name: string, id: string = nextId(projects), updatedAt: number = now()): Project {
  return { id, name, ...blank(), requester: null, updatedAt }
}

/**
 * The seed project, named in `t`'s language. It is stamped 0 so server and client render the same first store, and so
 * any saved copy outranks it.
 */
export function initialStore(t: Dictionary = DEFAULT_NAMES): Store {
  const p = newProject([], t.ui.firstProject, SEED_ID, 0)
  return { version: 1, projects: [p], currentId: p.id }
}

/**
 * The store with a first project nobody has edited as a first visit shows it now: named in `t`'s language, and without
 * the example list such a project once started with. It is still stamped 0 and still has the first project's name in
 * some language, so it is still the one a page made up. One that was edited, or one saved unstamped under a name a
 * person chose, stays as it is.
 */
export function freshenFirstProject(store: Store, t: Dictionary): Store {
  const freshen = (p: Project): Project => {
    if (p.updatedAt !== 0 || !FIRST_NAMES.includes(p.name)) return p
    const isUntouchedExample = isSampleList(p) && isBlank({ ...p, qty: {} })
    if (p.name === t.ui.firstProject && !isUntouchedExample) return p
    return { ...p, name: t.ui.firstProject, qty: isUntouchedExample ? {} : p.qty }
  }
  const projects = store.projects.map(freshen)
  return projects.every((p, i) => p === store.projects[i]) ? store : { ...store, projects }
}

/**
 * A copy that is not an account's, on its way into one: work done signed out, or the first project a browser shows
 * while the account's list is read. Every browser's first project has the same id, so under that id an edit to it
 * would be saved over the account's own first project, and removing it would remove the account's. It takes an id of
 * its own and is added beside it. One that was never edited keeps its stamp of 0, by which an import leaves it out of
 * an account that has projects.
 */
export function rekeySeed(store: Store): Store {
  const seed = store.projects.find((p) => p.id === SEED_ID)
  if (!seed) return store
  const id = nextId(store.projects)
  return {
    ...store,
    projects: store.projects.map((p) => (p === seed ? { ...p, id } : p)),
    currentId: store.currentId === SEED_ID ? id : store.currentId,
  }
}

/**
 * `store` with the projects that were set aside for its account, the newer copy of each. `isOwn` says whether `store`
 * is that account's own copy. When it is not, a first project nobody edited is left out: the account's projects are in
 * what was set aside, and it would only add an empty one beside them.
 */
export function withSetAside(store: Store, setAside: readonly Project[], isOwn: boolean): Store {
  if (setAside.length === 0) return store
  const here = isOwn ? store.projects : store.projects.filter((p) => p.updatedAt > 0)
  const projects = newestById([...setAside, ...here])
  const currentId = projects.some((p) => p.id === store.currentId) ? store.currentId : projects[0]!.id
  return { ...store, projects, currentId }
}

/** Whether a project's list is the example's: the same appliances at the same quantities and duties. Custom appliances it has but does not count do not matter. */
export function isSampleList(p: Project): boolean {
  const added = Object.entries(p.qty).filter(([, n]) => n > 0)
  return Object.keys(p.dutyOverrides).length === 0
    && added.length === Object.keys(EXAMPLE_QTY).length
    && added.every(([id, n]) => EXAMPLE_QTY[id] === n)
}

/** A project's custom appliances, without the meter reading: a reading is only kept while it counts. */
const withoutReading = (p: Project): CustomLoad[] => p.custom.filter((c) => !isWholeHome(c))

/** Whether nothing has been chosen in a project yet: starting over would change nothing. Its name and its client do not count. */
export function isBlank(p: Project): boolean {
  const start = blank()
  const electrical = Object.keys(start.electrical) as (keyof Electrical)[]
  return hasSameLoads(p, { ...p, ...start })
    && p.volts === start.volts && p.chemistry === start.chemistry && p.batteryUnit === null && p.solar === null
    && electrical.every((key) => p.electrical[key] === start.electrical[key])
}

/** The open project with nothing chosen in it. It keeps its name and its client. */
export function startOver(store: Store): Store {
  return patchCurrent(store, blank())
}

/** Undo a list that was replaced, or a project started over: everything `before` had chosen, under the name and client the project has now. */
export function takeBack(store: Store, before: Project): Store {
  const { id, name: _name, requester: _requester, updatedAt: _updatedAt, ...chosen } = before
  return patchProject(store, id, chosen)
}

export function currentProject(store: Store): Project {
  return store.projects.find((p) => p.id === store.currentId) ?? store.projects[0]!
}

/** Edit one project by id, open or not. An unknown id leaves the store as it was. */
export function patchProject(store: Store, id: string, patch: Partial<Project>): Store {
  if (!store.projects.some((p) => p.id === id)) return store
  return { ...store, projects: store.projects.map((p) => (p.id === id ? { ...p, updatedAt: now(), ...patch } : p)) }
}

export function patchCurrent(store: Store, patch: Partial<Project>): Store {
  return patchProject(store, currentProject(store).id, patch)
}

/** A new project's default name in `t`'s language: its place in the list once added ("Project 2"). */
export function numberedName(store: Store, t: Dictionary): string {
  return tr(t, 'projectNumbered', { n: store.projects.length + 1 })
}

/** A project of one's own, opened: it starts with no appliances. */
export function addProject(store: Store, name: string = numberedName(store, DEFAULT_NAMES)): Store {
  const p = newProject(store.projects, name)
  return { ...store, projects: [...store.projects, p], currentId: p.id }
}

/**
 * A duplicate's name: the original plus `suffix` (" copy"), so its card can be told apart from the original's. A long
 * original is shortened, never the suffix, so the name stays within PROJECT_NAME_MAX; a longer one would make the whole
 * saved store fail its schema on the next load.
 */
function copyName(name: string, suffix: string): string {
  return `${name.slice(0, PROJECT_NAME_MAX - suffix.length).trimEnd()}${suffix}`
}

/** A copy of the open project, its name ending in `t`'s language. */
export function duplicateProject(store: Store, t: Dictionary = DEFAULT_NAMES): Store {
  const src = currentProject(store)
  const copy: Project = {
    ...src, id: nextId(store.projects), name: copyName(src.name, t.ui.copySuffix), qty: { ...src.qty }, custom: [...src.custom],
    dutyOverrides: { ...src.dutyOverrides }, electrical: { ...src.electrical }, updatedAt: now(),
  }
  return { ...store, projects: [...store.projects, copy], currentId: copy.id }
}

export function deleteProject(store: Store): Store {
  if (store.projects.length <= 1) return store
  const id = currentProject(store).id
  const rest = store.projects.filter((p) => p.id !== id)
  return { ...store, projects: rest, currentId: rest[0]!.id }
}

/** Rename one project: trimmed, cut to PROJECT_NAME_MAX, the fallback when blank. No change returns the same store. */
export function renameProject(store: Store, id: string, raw: string, fallback: string): Store {
  const name = (raw.trim() || fallback).slice(0, PROJECT_NAME_MAX)
  const p = store.projects.find((x) => x.id === id)
  return !p || p.name === name ? store : patchProject(store, id, { name })
}

export function selectProject(store: Store, id: string): Store {
  return store.projects.some((p) => p.id === id) ? { ...store, currentId: id } : store
}

/** A quantity as stored: a whole number from 0 to SIZING.MAX_QTY. */
export function clampQty(n: number): number {
  return Math.max(0, Math.min(SIZING.MAX_QTY, Math.trunc(n)))
}

/** A typed quantity: whole digits only, otherwise null so the field can put the previous value back. */
export function parseQty(text: string): number | null {
  const s = text.trim()
  return /^\d+$/.test(s) ? Number(s) : null
}

/** A backup window as stored: whole hours from HOURS_MIN to HOURS_MAX. */
export function clampHours(n: number): number {
  if (!Number.isFinite(n)) return HOURS_MIN
  return Math.max(HOURS_MIN, Math.min(HOURS_MAX, Math.trunc(n)))
}

export function setQtyIn(store: Store, id: string, itemId: string, n: number): Store {
  const p = store.projects.find((x) => x.id === id)
  if (!p) return store
  return patchProject(store, id, { qty: { ...p.qty, [itemId]: clampQty(n) } })
}

export function setQty(store: Store, itemId: string, n: number): Store {
  return setQtyIn(store, currentProject(store).id, itemId, n)
}

export function setHoursIn(store: Store, id: string, hours: number): Store {
  return patchProject(store, id, { hours: clampHours(hours) })
}

/** A duty as stored: a finite share of each hour, above 0 and at most 1. */
export function clampDuty(n: number): number {
  if (!Number.isFinite(n) || n <= 0) return DUTY_FLOOR
  return Math.min(1, n)
}

/** Set an appliance's duty for one project; null puts the catalog value back. */
export function setDutyIn(store: Store, id: string, itemId: string, duty: number | null): Store {
  const p = store.projects.find((x) => x.id === id)
  if (!p) return store
  const { [itemId]: _dropped, ...rest } = p.dutyOverrides
  return patchProject(store, id, { dutyOverrides: duty === null ? rest : { ...rest, [itemId]: clampDuty(duty) } })
}

export function setElectricalIn(store: Store, id: string, patch: Partial<Electrical>): Store {
  const p = store.projects.find((x) => x.id === id)
  if (!p) return store
  return patchProject(store, id, { electrical: { ...p.electrical, ...patch } })
}

const activeQty = (qty: Record<string, number>) =>
  Object.entries(qty).filter(([, n]) => n > 0).sort(([a], [b]) => a.localeCompare(b))
const sortedEntries = (o: Record<string, number>) => Object.entries(o).sort(([a], [b]) => a.localeCompare(b))

/** What sizes a custom load: a meter reading can change its figures under the same id. */
const loadKey = (c: CustomLoad) => [c.id, c.watts, c.surge, c.duty ?? 1, c.reading?.amps.length ?? 0, c.use?.hourlyWatts ?? []]

/** Whether two versions of a project size the same kit: same window, same non-zero quantities, custom loads and duties. */
export function hasSameLoads(a: Project, b: Project): boolean {
  return a.hours === b.hours
    && JSON.stringify(activeQty(a.qty)) === JSON.stringify(activeQty(b.qty))
    && JSON.stringify(a.custom.map(loadKey)) === JSON.stringify(b.custom.map(loadKey))
    && JSON.stringify(sortedEntries(a.dutyOverrides)) === JSON.stringify(sortedEntries(b.dutyOverrides))
}

/** Undo quick edits: bring back a snapshot's loads, duties and window, keeping anything else changed since (a rename). */
export function restoreProject(store: Store, snapshot: Project): Store {
  return patchProject(store, snapshot.id, {
    qty: { ...snapshot.qty }, custom: [...snapshot.custom], hours: snapshot.hours, dutyOverrides: { ...snapshot.dutyOverrides },
  })
}

export function addCustom(store: Store, item: CustomLoad): Store {
  const p = currentProject(store)
  return patchCurrent(store, { custom: [...p.custom, item], qty: { ...p.qty, [item.id]: 1 } })
}

/** The meter reading the project is sized from, if it has one. */
export const readingOf = (p: Project): CustomLoad | undefined => p.custom.find((c) => c.reading)

/**
 * The open project sized from a whole-home load, read at a meter or logged, in place of an earlier one. A reading of the whole home already has in it
 * what was running, so the appliance list goes unless `keepsList` says those loads were not in it.
 */
export function setReading(store: Store, item: CustomLoad, keepsList: boolean): Store {
  const p = currentProject(store)
  return patchCurrent(store, {
    custom: [...withoutReading(p), item],
    qty: { ...(keepsList ? p.qty : {}), [item.id]: 1 },
    dutyOverrides: keepsList ? p.dutyOverrides : {},
  })
}

export function removeCustom(store: Store, itemId: string): Store {
  const p = currentProject(store)
  const { [itemId]: _dropped, ...qty } = p.qty
  const { [itemId]: _duty, ...dutyOverrides } = p.dutyOverrides
  return patchCurrent(store, { custom: p.custom.filter((c) => c.id !== itemId), qty, dutyOverrides })
}

/**
 * Every id a new custom appliance must stay clear of: the project's custom appliances, and any id its quantities or
 * duties still hold. A saved appliance that could not be read back leaves those behind, and a new one given the same
 * id would take over its count and its duty.
 */
export const takenLoadIds = (p: Project): string[] =>
  [...new Set([...p.custom.map((c) => c.id), ...Object.keys(p.qty), ...Object.keys(p.dutyOverrides)])]

/** Ids the custom form made that the project still counts or times with no appliance behind them. */
function unreadCustomIds(p: Project): string[] {
  const held = new Set(p.custom.map((c) => c.id))
  return takenLoadIds(p).filter((id) => isCustomLoadId(id) && !held.has(id))
}

/** How many custom appliances the kit leaves out because their saved details could not be read back. */
export const unreadCustomCount = (p: Project): number => unreadCustomIds(p).filter((id) => (p.qty[id] ?? 0) > 0).length

/** Forget the custom appliances that could not be read back: their counts and duties go, as when one is removed by hand. */
export function removeUnreadCustom(store: Store): Store {
  const p = currentProject(store)
  const gone = new Set(unreadCustomIds(p))
  if (gone.size === 0) return store
  const kept = <T>(byId: Record<string, T>): Record<string, T> => Object.fromEntries(Object.entries(byId).filter(([id]) => !gone.has(id)))
  return patchCurrent(store, { qty: kept(p.qty), dutyOverrides: kept(p.dutyOverrides) })
}

const DEFAULT_SOLAR: Solar = { roofM2: DEFAULT_ROOF_M2, panels: null, sunHours: SOLAR.DEFAULT_SUN_HOURS, place: 'roof', unit: 'm2', aim: 'battery', budget: null, pricePerW: null }

const snap = (n: number, step: number, lo: number, hi: number) => {
  if (!Number.isFinite(n)) return lo
  return Math.max(lo, Math.min(hi, Math.round(n / step) * step))
}

/** Turns panels on (keeping an earlier choice, else the defaults) or off. */
export function setSolarIn(store: Store, id: string, on: boolean): Store {
  const p = store.projects.find((x) => x.id === id)
  if (!p) return store
  return patchProject(store, id, { solar: on ? (p.solar ?? DEFAULT_SOLAR) : null })
}

function patchSolar(store: Store, id: string, patch: Partial<Solar>): Store {
  const p = store.projects.find((x) => x.id === id)
  if (!p?.solar) return store
  return patchProject(store, id, { solar: { ...p.solar, ...patch } })
}

/** Fine enough that a space typed in square feet reads back as typed. */
const SPACE_STEP_M2 = 0.0001

export function withSolarSpace(store: Store, id: string, m2: number): Store {
  const [lo, hi] = SOLAR.SPACE_RANGE
  return Number.isFinite(m2) ? patchSolar(store, id, { roofM2: Math.max(lo, Math.min(hi, Math.round(m2 / SPACE_STEP_M2) * SPACE_STEP_M2)) }) : store
}

/** Where the panels go, the unit their space is typed in, and the budget: stored as picked. */
export function withSolarDetails(store: Store, id: string, patch: Partial<Pick<Solar, 'place' | 'unit' | 'budget' | 'pricePerW'>>): Store {
  return patchSolar(store, id, patch)
}

/** Lets an aim set the count again, dropping one that was tapped or typed. */
export function withSolarAim(store: Store, id: string, aim: Solar['aim']): Store {
  return patchSolar(store, id, { aim, panels: null })
}

export function withSolarSun(store: Store, id: string, sunHours: number): Store {
  return patchSolar(store, id, { sunHours: snap(sunHours, SOLAR.SUN_STEP, SOLAR.SUN_RANGE[0], SOLAR.SUN_RANGE[1]) })
}

/** A tapped count, or null to go back to the recommended one. The engine clamps it to the space. */
export function withSolarPanels(store: Store, id: string, panels: number | null): Store {
  return patchSolar(store, id, { panels: panels === null ? null : Math.max(0, Math.min(MOST_PANELS, Math.trunc(panels))) })
}
