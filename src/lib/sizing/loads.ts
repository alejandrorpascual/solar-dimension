import { SIZING, type CatalogItem, type LoadKind, type SurgeClass } from '../catalog'
import { averageFrom, isWholeHome, worstStart } from '../home-use'
import { hourlyShares, usePatternOf } from '../use-patterns'
import { mostAtOnce, type UnitRun } from './at-once'
import type { SelectedItem, SimultaneousStarts, SurgeProfile, SurgeStarter } from './types'

const SECONDS_PER_HOUR = 3600
/** A surge this many times the running watts is a compressor against pressure; twice is a plain motor. */
const COMPRESSOR_RATIO = 3
const MOTOR_RATIO = 2
/**
 * About 1/3 HP. A smaller motor (a fan, a fridge, a parking barrier) stays small next to an inverter's surge even at
 * several times its running watts, so its locked-rotor start is not worth a note.
 */
const LOCKED_ROTOR_MIN_W = 250

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n))

/** The load kind the catalog states, or the one its duty implies. */
export function loadKindOf(item: CatalogItem): LoadKind {
  return item.kind ?? (item.duty >= 1 ? 'continuous' : 'cycling')
}

/** How long the start-up lasts: stated, or read from the compressor type and the surge ratio. null without a surge. */
export function surgeClassOf(item: CatalogItem): SurgeClass | null {
  if (item.surge <= item.watts) return null
  if (item.surgeClass) return item.surgeClass
  if (item.acType === 'conventional') return 'compressor'
  if (item.acType === 'inverter') return 'motor'
  const ratio = item.surge / item.watts
  if (item.cat === 'Kitchen' && ratio >= COMPRESSOR_RATIO) return 'compressor'
  return ratio >= MOTOR_RATIO ? 'motor' : 'inrush'
}

/**
 * Whether a motor of 1/3 HP or more has a start-up taken from the rule of thumb for a motor or a conventional
 * compressor: above a plain motor's 2× and at most 3× its running watts. Its nameplate locked-rotor current can be higher.
 */
export function hasRuleOfThumbStart(item: SelectedItem): boolean {
  const ratio = item.surge / item.watts
  return !isWholeHome(item) && item.startClass !== 'inrush' && item.watts >= LOCKED_ROTOR_MIN_W && ratio > MOTOR_RATIO && ratio <= COMPRESSOR_RATIO
}

/** The share of each hour the appliance runs: the user's override, the momentary burst math, or the catalog duty. */
export function effectiveDuty(item: CatalogItem, overrides: Record<string, number>): { duty: number; overridden: boolean } {
  const kind = loadKindOf(item)
  const override = overrides[item.id]
  // Only a cycling load takes an override: a saved one must not keep shrinking an appliance the catalog now calls continuous.
  if (kind === 'cycling' && typeof override === 'number' && Number.isFinite(override)) {
    return { duty: clamp(override, SIZING.DUTY_MIN, 1), overridden: true }
  }
  if (kind === 'momentary' && item.burstSeconds && item.cyclesPerHour) {
    // Bursts can add up to well under the override floor: a barrier lifting 4 s thirty times an hour runs 3% of it.
    return { duty: Math.min(1, (item.burstSeconds * item.cyclesPerHour) / SECONDS_PER_HOUR), overridden: false }
  }
  return { duty: item.duty, overridden: false }
}

/** The whole units counted for an appliance: a fraction rounds down, and a quantity that is not a finite number counts as none. */
export const unitsOf = (qty: number | undefined): number => (typeof qty === 'number' && Number.isFinite(qty) ? Math.trunc(qty) : 0)

const HOURS_IN_DAY = 24
const ALWAYS: readonly number[] = [1]

interface Use { item: CatalogItem; runs: UnitRun[]; typical: UnitRun[]; overridden: boolean }

/** The ids whose first unit stays on for the whole power cut: the largest of each group people keep one of on. */
function keptOnIds(chosen: readonly CatalogItem[]): ReadonlySet<string> {
  const byGroup = new Map<string, CatalogItem>()
  for (const item of chosen) {
    const group = usePatternOf(item.id)?.keptOn
    const held = group && byGroup.get(group)
    if (group && (!held || item.watts > held.watts)) byGroup.set(group, item)
  }
  return new Set([...byGroup.values()].map((i) => i.id))
}

/** How the units of one appliance run through a day, as a home uses them or as the person set them to. */
function useOf(item: CatalogItem, count: number, isKeptOn: boolean, overrides: Record<string, number>): Use {
  const pattern = usePatternOf(item.id)
  const { duty, overridden } = effectiveDuty(pattern ? { ...item, kind: 'cycling' } : item, overrides)
  // The heat keeps every air conditioner on, whatever share it was given; the rest stay as the person said.
  const mayStayOn = Boolean(item.acType) || (pattern?.keptOn !== undefined && !overridden)
  const run = (n: number, shares: readonly number[]): UnitRun => ({ count: n, watts: item.watts, shares, isCooking: pattern?.isCooking ?? false, mayStayOn })
  if (item.use) {
    const logged = [run(count, item.use.hourlyWatts.map((w) => Math.min(1, w / item.watts)))]
    return { item, runs: logged, typical: logged, overridden: false }
  }
  const typical = !pattern ? [run(count, [effectiveDuty(item, {}).duty])]
    : isKeptOn ? [run(1, ALWAYS), run(count - 1, hourlyShares(pattern))].filter((r) => r.count > 0)
      : [run(count, hourlyShares(pattern))]
  return { item, runs: overridden ? [run(count, [duty])] : typical, typical, overridden }
}

/** The watts each hour of the day takes on average. */
export const hourlyWattsOf = (runs: readonly UnitRun[]): number[] =>
  Array.from({ length: HOURS_IN_DAY }, (_, h) => runs.reduce((sum, r) => sum + r.count * r.watts * r.shares[h % r.shares.length]!, 0))

/** The share of the time the units run, together, in the hours of the power cut. */
const dutyFrom = (runs: readonly UnitRun[], start: number, hours: number): number =>
  runs.reduce((sum, r) => sum + r.count * averageFrom(r.shares, start, hours), 0) / runs.reduce((sum, r) => sum + r.count, 0)

/**
 * The appliances counted, each with what it takes in a power cut of `hours` that starts when the whole home uses the
 * most: every appliance is read over the same hours, not over its own worst ones.
 */
export function selectItems(items: readonly CatalogItem[], qty: Record<string, number>, hours: number, overrides: Record<string, number>): SelectedItem[] {
  const chosen = items.filter((a) => unitsOf(qty[a.id]) > 0)
  const kept = keptOnIds(chosen)
  const uses = chosen.map((a) => useOf(a, unitsOf(qty[a.id]), kept.has(a.id), overrides))
  const start = worstStart(hourlyWattsOf(uses.flatMap((u) => u.runs)), hours)
  return uses
    .map(({ item: a, runs, typical, overridden }) => {
      const n = unitsOf(qty[a.id])
      const duty = dutyFrom(runs, start, hours)
      const typicalDuty = dutyFrom(typical, start, hours)
      const startClass = surgeClassOf(a)
      const pattern = usePatternOf(a.id)
      return {
        ...a, qty: n, totalWatts: a.watts * n, wh: Math.round(a.watts * duty * hours * n),
        kind: pattern ? 'cycling' as const : loadKindOf(a), effectiveDuty: duty, typicalDuty, overridden, runs,
        mayStayOn: runs.some((r) => r.mayStayOn),
        startClass, surgeSeconds: startClass ? SIZING.SURGE_SECONDS[startClass] : 0, surgeDelta: a.surge - a.watts,
      }
    })
}

interface StartUnit extends SurgeStarter { momentary: boolean }

/** Every unit that surges, one entry per unit of quantity, largest surge first. */
function startUnits(items: readonly SelectedItem[]): StartUnit[] {
  return items
    .filter((i) => i.surgeDelta > 0)
    .flatMap((i) => Array.from({ length: i.qty }, () => ({
      itemId: i.id, itemName: i.name, delta: i.surgeDelta, seconds: i.surgeSeconds, momentary: i.kind === 'momentary',
    })))
    .sort((a, b) => b.delta - a.delta || b.seconds - a.seconds || a.itemId.localeCompare(b.itemId))
}

/** The most likely on at once while these units are on for sure: they start, whatever the odds of the rest. */
function runningWith(items: readonly SelectedItem[], starters: readonly SurgeStarter[], runningW: number): number {
  const others = items.flatMap((item) => {
    const starting = starters.filter((s) => s.itemId === item.id).length
    return item.runs.reduceRight<{ left: number; runs: UnitRun[] }>(({ left, runs }, run) => {
      const taken = Math.min(left, run.count)
      return { left: left - taken, runs: [...runs, { ...run, count: run.count - taken }] }
    }, { left: starting, runs: [] }).runs
  })
  const startersW = starters.reduce((sum, s) => sum + (items.find((i) => i.id === s.itemId)?.watts ?? 0), 0)
  return Math.max(runningW, mostAtOnce(others) + startersW)
}

/**
 * The start-up peak: the load running while the units assumed to start together do so, plus their surge. The largest
 * always counts, so one starter gives today's single-motor figure. Momentary loads (a gate) are not assumed to start
 * with the rest unless every motor is.
 */
export function surgeProfile(items: readonly SelectedItem[], runningW: number, starts: SimultaneousStarts): SurgeProfile {
  const all = startUnits(items)
  const first = all[0]
  if (!first) return { surgeW: runningW, runningW, seconds: 0, starters: [] }
  const pool = starts === 'all' ? all.slice(1) : all.slice(1).filter((u) => !u.momentary)
  const rest = starts === 'all' ? pool : pool.slice(0, Math.max(0, Math.trunc(starts) - 1))
  const starters = [first, ...rest].map(({ momentary: _m, ...s }) => s)
  const withStarters = runningWith(items, starters, runningW)
  return {
    runningW: withStarters,
    surgeW: withStarters + starters.reduce((sum, s) => sum + s.delta, 0),
    seconds: Math.max(...starters.map((s) => s.seconds)),
    starters,
  }
}
