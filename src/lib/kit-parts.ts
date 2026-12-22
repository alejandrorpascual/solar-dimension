import { panelCount, tr, type Dictionary, type Locale, type UiKey } from '../i18n'
import { fmtInt, fmtKw, fmtKwh, fmtW } from '../i18n/format'
import { needsSplitPhase } from './catalog'
import { hasPanels, type BatteryPick, type CablePick, type ConductorKind, type InverterPick, type SizingResult } from './sizing'
import { headroomPct } from './sizing/inverter'
import { SOLAR } from './solar'

export interface Part { id: string; name: string; spec: string; note: string; qty: string; group?: 'solar' }

const KA = 1000
const CM_PER_M = 100
const joinNotes = (notes: readonly string[]) => notes.filter(Boolean).join(' · ')

/** Each controller's cable and fuse to the battery: what fuse, on what gauge, and how it joins the bank. */
function controllerBatteryPart(r: SizingResult, t: Dictionary, locale: Locale): Part[] {
  const f = r.controllerFeed
  if (!f) return []
  return [{
    id: 'controllerBattery', group: 'solar', name: t.parts.controllerBattery,
    spec: tr(t, 'controllerBatterySpec', { fuse: f.fuse.a, class: f.fuse.class, gauge: f.gauge, mm2: f.mm2 }),
    note: tr(t, 'controllerBatteryNote', { amps: f.controllerA, ampacity: fmtInt(f.ampacity, locale) }), qty: String(f.fuse.count),
  }]
}

/** Panels, controller and its feed to the battery, PV cable, disconnect and mounting, tagged so the table can mark them; nothing for a battery-only kit, or for an array only an engineer can design. */
function solarParts(r: SizingResult, t: Dictionary, locale: Locale): Part[] {
  if (!hasPanels(r) || r.solar.isBeyondKit) return []
  const s = r.solar
  const strings = s.strings === 1 ? tr(t, 'stringsOne', { n: s.perString }) : tr(t, 'stringsMany', { strings: s.strings, n: s.perString })
  const panelW = `${SOLAR.PANEL_W} W`
  return [
    { id: 'solarPanels', group: 'solar', name: t.parts.solarPanels, spec: tr(t, 'solarPanelsSpec', { w: panelW, size: SOLAR.PANEL_SIZE }), note: tr(t, 'solarPanelsNote', { strings, kw: fmtKw(s.arrayW, locale), m2: fmtInt(s.roofUsedM2, locale) }), qty: String(s.panels) },
    { id: 'chargeController', group: 'solar', name: t.parts.chargeController, spec: tr(t, 'chargeControllerSpec', { amps: s.controllerA, voc: SOLAR.CONTROLLER_MAX_VOC, volts: r.volts }), note: tr(t, 'chargeControllerNote', { chargeA: fmtInt(s.chargeA, locale), stringVoc: s.stringVoc }), qty: String(s.controllers) },
    ...controllerBatteryPart(r, t, locale),
    { id: 'pvCable', group: 'solar', name: t.parts.pvCable, spec: tr(t, 'pvCableSpec', { mm2: SOLAR.PV_CABLE.mm2, awg: SOLAR.PV_CABLE.awg, length: s.pvRunM }), note: t.ui.pvCableNote, qty: String(s.pvCablePairs) },
    { id: 'pvDisconnect', group: 'solar', name: t.parts.pvDisconnect, spec: tr(t, 'pvDisconnectSpec', { amps: s.breakerA }), note: t.ui.pvDisconnectNote, qty: String(s.controllers) },
    { id: 'mounting', group: 'solar', name: t.parts.mounting, spec: tr(t, 'mountingSpec', { panels: panelCount(t, s.panels) }), note: t.ui.mountingNote, qty: '1' },
  ]
}

/**
 * Which wording the inverter row takes. It says "covers" of the running load only when the rating has its headroom on
 * top, and of the peak only when the surge rating for a start-up of that length holds it. Under the running load that
 * is all the row says: an inverter that cannot run the load is not asked about its start-up.
 */
function inverterNoteKey(inv: InverterPick): UiKey {
  if (!inv.runningOk) return 'inverterNoteUnder'
  if (!inv.headroomOk) return inv.surgeOk ? 'inverterNoteTight' : 'inverterNoteTightPeak'
  return inv.surgeOk ? 'inverterNote' : 'inverterNotePeak'
}

/**
 * The inverter row's note. Units in parallel first say what they give together and draw from the bus bars, and end
 * with what the install needs of them.
 */
function inverterNote(r: SizingResult, t: Dictionary, locale: Locale): string {
  const inv = r.inverter
  const w = (n: number) => fmtW(n, locale)
  // Just past the rating, kilowatts to one decimal would call a 12.0 kW inverter smaller than a "12.0 kW" load; whole watts show the gap.
  const running = inv.runningOk ? w(r.runningW) : `${fmtInt(r.runningW, locale)} W`
  // The row's size is one unit's, so a set's surge says it is all of them together.
  const surge = tr(t, inv.count > 1 ? 'inverterSurgeSet' : 'inverterSurge', { surge: w(inv.surge) })
  return joinNotes([
    inv.count > 1 ? tr(t, 'inverterParallelNote', { count: inv.count, total: w(inv.w), amps: fmtInt(inv.continuousA, locale) }) : '',
    tr(t, inverterNoteKey(inv), { surge, running, peak: w(r.surgeW), pct: headroomPct(inv.w, r.runningW) }),
    ...r.inverterNotes.map((n) => t.inverterNotes[n]),
  ])
}

/** What one main cable and its fuse serve when the current is split: a whole inverter, or a run, with how many runs each inverter gets. */
export function shareLabel(r: SizingResult, t: Dictionary): string {
  const { runs } = r.cable
  const { count } = r.inverter
  if (runs === 1) return ''
  if (runs === count) return t.ui.perInverter
  return count > 1 ? tr(t, 'perRunOfInverter', { n: runs / count }) : t.ui.perRun
}

/**
 * Series links and, for parallel strings, the lead pair from each string to the bus bars. Each row prints the gauge,
 * design current and ampacity the engine put on `links` and `string`; in a one-string bank that is the main cable's
 * gauge, one jumper per main run.
 */
function bankWiringParts(c: CablePick, t: Dictionary, locale: Locale): Part[] {
  const a = (n: number) => fmtInt(n, locale)
  const cm = (m: number) => Math.round(m * CM_PER_M)
  const { links, string } = c
  return [
    ...(links
      ? [{
        id: 'interconnects' satisfies ConductorKind, name: t.parts.interconnects, spec: tr(t, 'interconnectsSpec', { gauge: links.gauge, cm: cm(links.lengthM) }),
        note: tr(t, links.perPosition > 1 ? 'seriesLinksSharedNote' : 'seriesLinksNote', { each: links.perPosition, amps: a(links.designA), ampacity: a(links.ampacity) }),
        qty: String(links.count),
      }]
      : []),
    ...(string
      ? [{
        id: 'stringLeads' satisfies ConductorKind, name: t.parts.stringLeads, spec: tr(t, 'stringLeadsSpec', { gauge: string.gauge, mm2: string.mm2, cm: cm(string.lengthM) }),
        note: tr(t, 'stringLeadsNote', { amps: a(string.designA), ampacity: a(string.ampacity) }), qty: String(string.leads),
      }]
      : []),
  ]
}

/** What each limit other than the energy says when it set how many strings are in parallel, in the order a tie is named. */
const PARALLEL_LIMIT_NOTES = [
  ['continuous', 'batteriesForContinuous'], ['peak', 'batteriesForPeak'], ['lead', 'batteriesForLead'],
] as const satisfies readonly (readonly [keyof BatteryPick['parallelFor'], UiKey])[]

/** The batteries row's note on what set the parallel count: the continuous, peak or lead current; empty when the energy did. */
function parallelLimitNote(b: BatteryPick, t: Dictionary): string {
  if (b.parallel <= b.parallelFor.energy) return ''
  const named = PARALLEL_LIMIT_NOTES.find(([limit]) => b.parallelFor[limit] === b.parallel)
  return named ? tr(t, named[1], { parallel: b.parallel, energy: b.parallelFor.energy }) : ''
}

/** The parts list the screen, the sheet, the image and the CSV all share. Rows with nothing to buy are left out; solar rows come last. */
export function buildParts(r: SizingResult, t: Dictionary, locale: Locale): Part[] {
  const b = r.battery
  if (r.empty || !b) return []
  const c = r.cable
  const perRun = shareLabel(r, t)
  const batteriesNote = joinNotes([
    tr(t, 'batteriesNote', { series: b.series, parallel: b.parallel, config: b.config, bank: fmtKwh(b.bankWh, locale), usable: fmtKwh(b.usableWh, locale) }),
    parallelLimitNote(b, t),
    tr(t, 'batteriesCurrentNote', { cont: fmtInt(b.bankContinuousA, locale), peak: fmtInt(b.bankPeakA, locale) }),
    ...r.parallelNotes.map((n) => t.parallelNotes[n]),
  ])
  const w = (n: number) => fmtW(n, locale)
  // A 240 V appliance needs a 120/240 V split-phase output, so a supplier reading the row quotes that kind of inverter.
  const output = r.items.some(needsSplitPhase) ? t.ui.splitPhaseOutput : ''
  const base: Part[] = [
    { id: 'inverter', name: t.parts.inverter, spec: tr(t, 'inverterSpec', { w: w(r.inverter.unitW), volts: r.volts, output }), note: inverterNote(r, t, locale), qty: String(r.inverter.count) },
    { id: 'batteries', name: t.parts.batteries, spec: b.unitLabel, note: batteriesNote, qty: String(b.count) },
    {
      id: 'mainCable' satisfies ConductorKind, name: t.parts.mainCable, spec: tr(t, 'mainCableSpec', { gauge: c.gauge, mm2: c.mm2, length: c.mainLengthM }),
      note: joinNotes([
        tr(t, 'mainCableNote', { amps: fmtInt(c.designPerRunA, locale), perRun, ampacity: fmtInt(c.ampacity, locale), runDrop: c.dropPct, drop: c.startupDropPct }),
        // More than one run to an inverter: conductors in parallel, which share the current only when alike.
        c.runs > r.inverter.count ? t.ui.mainCableParallelNote : '',
      ]),
      qty: String(c.mainCount),
    },
    ...bankWiringParts(c, t, locale),
    {
      id: 'fuse', name: t.parts.fuse, spec: tr(t, 'fuseSpec', { amps: r.fuse.a, class: r.fuse.class, perRun }),
      note: joinNotes([t.ui.fuseNote, tr(t, 'fuseAicNote', { aic: r.fuse.aicA / KA })]), qty: String(r.fuse.count),
    },
    ...(c.string
      ? [{
        id: 'stringFuses', name: t.parts.stringFuses, spec: tr(t, 'stringFuseSpec', { amps: c.string.fuse.a, class: c.string.fuse.class }),
        note: t.ui.stringFuseNote, qty: String(c.string.fuse.count),
      }]
      : []),
  ]
  return [...base, ...solarParts(r, t, locale)]
}
