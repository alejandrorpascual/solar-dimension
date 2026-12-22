import { needsSplitPhase, SIZING, VOLTAGES, type Voltage } from '../catalog'
import { heavierWireWatts } from '../home-reading'
import { isWholeHome } from '../home-use'
import { HEADROOM_PCT, headroomPct } from './inverter'
import { hasRuleOfThumbStart } from './loads'
import type { BatteryPick, InverterNote, InverterPick, ParallelNote, SelectedItem, SurgeProfile, Warning, WarningParams } from './types'

export interface WarningContext {
  items: readonly SelectedItem[]
  inverter: InverterPick
  runningW: number
  surgeProfile: SurgeProfile
  /** DC current of the whole inverter set at full output. */
  amps: number
  volts: Voltage
  battery: BatteryPick | null
  loadWh: number
  /** Warnings the cable and fuse sizing already raised, in their own order. */
  protection: readonly Warning[]
  missing: number
  /** DC current at the configured start-up. */
  startupA: number
}

/** The order codes appear in: the original five and the locked-rotor note first, then the engineering checks, then the catalog note. */
export function buildWarnings(ctx: WarningContext): Warning[] {
  const missing: Warning[] = ctx.missing > 0 ? [{ code: 'missingAppliances', params: { count: ctx.missing } }] : []
  if (ctx.items.length === 0) return missing
  const { inverter: inv, battery: b } = ctx
  // The whole set's rating, with its size beside it so the wording can name "3 × 8,000 W" when there is more than one.
  const set = { inverterW: inv.w, inverters: inv.count, unitW: inv.unitW }
  const w: Warning[] = []
  if (!inv.voltsOk) {
    w.push({ code: 'inverterVoltage', params: { unitW: inv.unitW, voltsList: inv.volts.join(' / ') } })
  }
  const nextVolts = VOLTAGES.find((v) => v > ctx.volts) ?? null
  // Below the top bank voltage the whole DC side counts: a higher voltage would carry it on less current. At the top
  // there is none to suggest, so what counts is what one inverter's cables and fuse are asked for.
  const isPerInverter = nextVolts === null
  const amps = isPerInverter ? ctx.amps / inv.count : ctx.amps
  if (amps > SIZING.MAX_PRACTICAL_AMPS) {
    w.push({ code: 'highCurrent', params: { amps: Math.round(amps), volts: ctx.volts, nextVolts, ...(isPerInverter ? { inverters: inv.count } : {}) } })
  }
  if (b?.overMaxParallel) {
    w.push({ code: 'parallelStrings', params: { strings: b.parallel, maxParallel: b.unit.maxParallel, unitLabel: b.unitLabel } })
  }
  // A reading stands for the whole home, so the advice for one appliance, to drop it or check its plate, does not apply.
  const read = ctx.items.find((i) => i.reading)
  if (read?.reading) {
    const wireW = heavierWireWatts(read.reading)
    const isUneven = read.reading.amps.length === 2 && wireW > inv.w / 2
    w.push({ code: 'homeReading', params: { itemId: read.id, itemName: read.name, hasStart: read.reading.startAmps !== undefined, inverterW: inv.w, ...(isUneven ? { wireW } : {}) } })
  }
  const logged = ctx.items.find((i) => i.use)
  if (logged?.use) {
    w.push({ code: 'homeUse', params: { itemId: logged.id, itemName: logged.name, isPeakGuessed: logged.use.isPeakGuessed } })
  }
  const dominant = ctx.items.find((i) => !isWholeHome(i) && ctx.loadWh > 0 && i.wh / ctx.loadWh > SIZING.DOMINANT_SHARE)
  if (dominant) {
    w.push({ code: 'dominantLoad', params: { itemId: dominant.id, itemName: dominant.name, sharePct: Math.round((dominant.wh / ctx.loadWh) * 100) } })
  }
  const heavy = ctx.items.find((i) => !isWholeHome(i) && needsSplitPhase(i))
  if (heavy) {
    w.push({ code: 'splitPhase', params: { itemId: heavy.id, itemName: heavy.name } })
  }
  // One note for every motor whose start-up is only estimated: the inverter has to hold what its nameplate says.
  const estimated = ctx.items.filter(hasRuleOfThumbStart)
  if (estimated.length > 0) {
    w.push({ code: 'lockedRotor', params: { itemIds: estimated.map((i) => i.id) } })
  }
  // Only pickInverter's last resort, the largest set the list can build when none fits, can lack the headroom: say so
  // instead of printing it as if it fitted. A last resort that only misses the start-up is surgeDuration's, below.
  if (!inv.headroomOk) {
    w.push({ code: 'inverterUndersized', params: { ...set, runningW: ctx.runningW, headroomPct: headroomPct(inv.w, ctx.runningW), needPct: HEADROOM_PCT } })
  }
  if (!inv.surgeOk) {
    // Two ways to fail, and the text names the one that applies: the start-up is more than the inverter, or the set,
    // ever holds in a surge, or it is within that rating and only outlasts the window the rating is given for.
    const { surgeW, seconds } = ctx.surgeProfile
    w.push({ code: 'surgeDuration', params: { ...set, surgeW, seconds, ratedW: inv.surgeRatedW, inverterSurgeW: inv.surge, tooLong: inv.surge >= surgeW } })
  }
  if (b && !b.dischargeOk) {
    w.push({ code: 'bankDischarge', params: { unitLabel: b.unitLabel, needA: Math.round(inv.continuousA), maxA: b.bankContinuousA, strings: b.parallel, maxParallel: b.unit.maxParallel, inverters: inv.count } })
  }
  if (b && !b.peakOk) {
    w.push({ code: 'bankPeak', params: { unitLabel: b.unitLabel, needA: Math.round(ctx.startupA), maxA: b.bankPeakA, seconds: ctx.surgeProfile.seconds } })
  }
  return [...w, ...ctx.protection, ...missing]
}

/** What a bank with parallel strings needs on the install sheet. */
export function parallelNotes(battery: BatteryPick | null): ParallelNote[] {
  if (!battery || battery.parallel <= 1) return []
  return ['sameModelAge', 'equalLeadsOrBusbar', 'stringFuses', ...(battery.unit.bmsComms !== 'none' ? ['bmsComms' as const] : [])]
}

/** Whether a warning is about inverters working in parallel, which its wording then names as a set. */
export const isInverterSet = (p: WarningParams): boolean => (p.inverters ?? 1) > 1

/** Whether the bank a warning is about has a BMS to cut out: AGM lead-acid has none. */
export const hasBms = (p: WarningParams): boolean => p.chemistry !== 'agm'

/** What inverters working in parallel need on the install sheet. */
export function inverterNotes(inverter: InverterPick): InverterNote[] {
  return inverter.count > 1 ? ['builtForParallel', 'ownRunAndFuse'] : []
}
