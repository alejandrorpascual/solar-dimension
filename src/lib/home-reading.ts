import { z } from 'zod'
import type { UiKey } from '../i18n/types'
import { MAX_APPLIANCE_SURGE, MAX_APPLIANCE_WATTS, type ApplianceLabels, type CatalogItem } from './catalog'
import type { CustomLoad } from './schema'

const Volts = z.number().positive()
const Amps = z.number().nonnegative()

/**
 * What a meter showed at the home's panel: the volts, the amps on its one live wire or on each of its two, and the
 * highest amps on either while something started, when that was read.
 */
export const HomeReadingSchema = z.object({ volts: Volts, amps: z.union([z.tuple([Amps]), z.tuple([Amps, Amps])]), startAmps: Amps.optional() })
export type HomeReading = z.infer<typeof HomeReadingSchema>

/** The volts a reading may have, by live wires: across both wires of a split-phase home, or from the only one. */
export const VOLT_RANGE = { 1: [100, 260], 2: [200, 260] } as const
export const USUAL_VOLTS = { 1: '120', 2: '240' } as const
export type Wires = keyof typeof VOLT_RANGE

export interface ReadingForm {
  wires: Wires
  volts: string
  /** One box per wire; the second is ignored with one wire. */
  amps: readonly [string, string]
  /** The share of the reading the home uses on average, 0 to 1. */
  share: string
  /** The highest amps on either wire while something started; empty when not read. */
  startAmps: string
}
export const EMPTY_READING: ReadingForm = { wires: 2, volts: USUAL_VOLTS[2], amps: ['', ''], share: '1', startAmps: '' }

export type ReadingField = 'volts' | 'amps1' | 'amps2' | 'startAmps'
export type ReadingError = Extract<UiKey, 'errReadVolts' | 'errReadAmps' | 'errReadBig' | 'errReadStart'>
export type ReadingResult = { ok: true; item: CustomLoad } | { ok: false; error: ReadingError; field: ReadingField }

/**
 * Two wires this many volts apart or fewer are two legs of a three-phase 120/208 V supply: each is at the volts over √3
 * (120 V), not half of them. A home at 220 V may be either, and is read as the split-phase one.
 */
const THREE_PHASE_MAX_V = 215

/** The volts each wire carries its amps at. */
function wireVolts({ volts, amps }: HomeReading): number {
  if (amps.length === 1) return volts
  return volts <= THREE_PHASE_MAX_V ? volts / Math.sqrt(3) : volts / 2
}
const wireWatts = (r: HomeReading, a: number): number => wireVolts(r) * a
const readingWatts = (r: HomeReading): number => r.amps.reduce((sum, a) => sum + wireWatts(r, a), 0)
export const heavierWireWatts = (r: HomeReading): number => Math.round(wireWatts(r, Math.max(...r.amps)))

/** NaN for an empty box, which Number() would read as 0: a wire nobody measured is not a wire with nothing on it. */
const num = (text: string): number => (text.trim() === '' ? NaN : Number(text))
const fail = (error: ReadingError, field: ReadingField): ReadingResult => ({ ok: false, error, field })

/** The form as a load the project can save under `id`, or the first box that is wrong. */
export function readingLoad(form: ReadingForm, id: string): ReadingResult {
  const volts = num(form.volts)
  const [first, second] = form.amps.map(num) as [number, number]
  const [min, max] = VOLT_RANGE[form.wires]
  if (!(volts >= min && volts <= max)) return fail('errReadVolts', 'volts')
  if (!(first >= 0)) return fail('errReadAmps', 'amps1')
  if (form.wires === 2 && !(second >= 0)) return fail('errReadAmps', 'amps2')
  const start = form.startAmps.trim() === '' ? null : num(form.startAmps)
  const reading: HomeReading = { volts, amps: form.wires === 2 ? [first, second] : [first], ...(start === null ? {} : { startAmps: start }) }
  const watts = Math.round(readingWatts(reading))
  if (watts < 1) return fail('errReadAmps', 'amps1')
  if (watts > MAX_APPLIANCE_WATTS) return fail('errReadBig', 'amps1')
  // A motor on both wires raises both, so the start-up amps count on each: the most they can mean.
  const surge = start === null ? watts : Math.round(wireWatts(reading, start) * reading.amps.length)
  if (start !== null && !(start >= Math.max(...reading.amps) && surge <= MAX_APPLIANCE_SURGE)) return fail('errReadStart', 'startAmps')
  const duty = Number(form.share)
  return { ok: true, item: { id, name: readingLabels(reading).en.name, watts, surge, note: '', ...(duty < 1 ? { duty } : {}), reading } }
}

/** A saved reading as the form shows it, to correct it. */
export function formOf(load: CustomLoad): ReadingForm {
  const { reading, duty = 1 } = load
  if (!reading) return EMPTY_READING
  const { volts, startAmps, amps: [first, second] } = reading
  return {
    wires: second === undefined ? 1 : 2, volts: String(volts), amps: [String(first), second === undefined ? '' : String(second)],
    share: String(duty), startAmps: startAmps === undefined ? '' : String(startAmps),
  }
}

/** The reading's name in each language. It carries the figures, so every list, sheet and file that names a load shows them. */
function readingLabels({ volts, amps }: HomeReading): ApplianceLabels {
  const read = amps.map((a) => `${a} A`).join(' + ')
  return {
    en: { name: `Measured home load: ${read} at ${volts} V`, note: '' },
    es: { name: `Consumo medido en casa: ${read} a ${volts} V`, note: '' },
  }
}

/** A saved reading as the engine sizes it: one load, whose start-up is taken to last as long as a compressor's. */
export const readingItem = (load: { id: string; name: string; watts: number; surge: number; duty?: number }, reading: HomeReading): CatalogItem => ({
  id: load.id, name: load.name, cat: 'Custom', watts: load.watts, surge: load.surge, duty: load.duty ?? 1, note: '',
  surgeClass: 'compressor', reading, labels: readingLabels(reading),
})
