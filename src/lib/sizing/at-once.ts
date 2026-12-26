import { cookingShare } from '../use-patterns'

/** Units of one appliance that run alike: each draws `watts`, and is on for `shares` of each hour of the day (one figure, or 24). */
export interface UnitRun {
  count: number
  watts: number
  shares: readonly number[]
  isCooking: boolean
  /** On a hard day it never goes off, with all the others like it: air conditioners in the heat, lights left on. */
  mayStayOn: boolean
}

const HOURS_IN_DAY = 24
/** The inverter is sized for what is passed in one moment of a thousand, in the busiest hour of the day; its headroom comes on top. */
const RARE = 0.001
const MIN_GRAIN_W = 5
const MAX_STEPS = 2000
/** Units of one appliance go in this many blocks at most, each on or off as one: past it the figure errs high, not the clock. */
const MAX_BLOCKS = 24
/** No home has more blocks than this: such a list counts as if it were all on. */
const MAX_BLOCKS_IN_ALL = 400

interface Chance { watts: number; p: number }

/** The odds of each total, in steps of `grain` watts, once these units are added, each on with its own chance. Watts round up. */
function withUnits(start: Float64Array, units: readonly Chance[], grain: number): Float64Array {
  return units.reduce<Float64Array>((odds, { watts, p }) => {
    const shift = Math.ceil(watts / grain)
    const next = new Float64Array(odds.length + shift)
    for (let i = 0; i < odds.length; i++) {
      next[i]! += odds[i]! * (1 - p)
      next[i + shift]! += odds[i]! * p
    }
    return next
  }, start)
}
const NOTHING_ON = Float64Array.of(1)

/** The appliances used for a meal: together while one is being made, and off otherwise. */
function mealOdds(units: readonly Chance[], hour: number, grain: number): Float64Array {
  if (units.length === 0) return NOTHING_ON
  const making = Math.min(1, Math.max(cookingShare[hour]!, ...units.map((u) => u.p)))
  const odds = withUnits(NOTHING_ON, units.map((u) => ({ ...u, p: u.p / making })), grain)
  return odds.map((p, i) => p * making + (i === 0 ? 1 - making : 0))
}

/** How many units go in each block: as even as they come. */
const blocksOf = (count: number): number[] => {
  const blocks = Math.min(count, MAX_BLOCKS)
  return Array.from({ length: blocks }, (_, i) => Math.floor((count + i) / blocks))
}

function rarelyPassed(odds: Float64Array): number {
  let above = 0
  let step = odds.length - 1
  while (step > 0 && above + odds[step]! <= RARE) {
    above += odds[step]!
    step -= 1
  }
  return step
}

/**
 * The most a home is likely to have on in one moment. What never stops, or may not on a hard day, always counts, and
 * so does the largest of the rest; the others count as far as they are likely to be on together, so a list where that is everything gives the sum.
 */
export function mostAtOnce(runs: readonly UnitRun[]): number {
  const used = runs.filter((r) => r.count > 0 && r.watts > 0)
  const isSteady = (r: UnitRun) => r.mayStayOn || r.shares.every((s) => s >= 1)
  const total = (list: readonly UnitRun[]) => list.reduce((sum, r) => sum + r.watts * r.count, 0)
  const varying = used.filter((r) => !isSteady(r))
  const steadyW = total(used.filter(isSteady))
  const varyingW = total(varying)
  if (varying.length === 0) return steadyW
  if (varying.reduce((n, r) => n + Math.min(r.count, MAX_BLOCKS), 0) > MAX_BLOCKS_IN_ALL) return steadyW + varyingW
  const grain = Math.max(MIN_GRAIN_W, Math.ceil(varyingW / MAX_STEPS))
  const steps = Array.from({ length: varying.some((r) => r.shares.length > 1) ? HOURS_IN_DAY : 1 }, (_, hour) => {
    const chances = (list: readonly UnitRun[]): Chance[] =>
      list.flatMap((r) => blocksOf(r.count).map((units) => ({ watts: r.watts * units, p: r.shares[hour % r.shares.length]! })))
    const meal = mealOdds(chances(varying.filter((r) => r.isCooking)), hour, grain)
    return rarelyPassed(withUnits(meal, chances(varying.filter((r) => !r.isCooking)), grain))
  })
  const likely = Math.max(Math.max(...steps) * grain, ...varying.map((r) => r.watts))
  return steadyW + Math.min(varyingW, likely)
}
