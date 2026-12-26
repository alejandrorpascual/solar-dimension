import { z } from 'zod'
import type { CatalogItem } from '../catalog'
import { HOURS_MAX, HOURS_MIN } from '../schema'

/** The catalog sells its lights ten to an item, so bulbs are counted apart from every other appliance. */
export const LIGHTS_ID = 'lights'
export const BULBS_PER_ITEM = 10

const nullableNumber = z.number().nullable()

const AirConditioner = z.object({ tons: nullableNumber, compressor: z.enum(['inverter', 'conventional']).nullable(), qty: z.number() })
export type HeardAc = z.infer<typeof AirConditioner>

const Labelled = z.object({
  name: z.string(), watts: nullableNumber, volts: nullableNumber, amps: nullableNumber,
  /** The usual watts of such a thing, for when none were given: the one figure the model may supply, and always shown as such. */
  typicalWatts: nullableNumber,
  /** Hours in a day it really runs, as said or as usual for such a thing; 24 for what never stops. */
  hoursPerDay: nullableNumber,
  qty: z.number(),
})
export type LabelledLoad = z.infer<typeof Labelled>

const HomeAmps = z.object({ volts: nullableNumber, amps1: z.number(), amps2: nullableNumber, startAmps: nullableNumber })

const HomeUse = z.object({
  averageKwh: nullableNumber,
  dayKwh: nullableNumber,
  busiestKwh: nullableNumber,
  byHour: z.array(z.object({ from: z.number(), to: z.number(), kwh: z.number() })),
  outageKwh: nullableNumber,
  peakKw: nullableNumber,
  /** The highest power said as amps instead, at the volts said with them. */
  peakAmps: nullableNumber,
  peakVolts: nullableNumber,
  peakUnknown: z.boolean(),
  runs: z.enum(['whole', 'outage']).nullable(),
})
/** What the whole home uses, as logged: kWh in an hour, unless the name says otherwise. */
export type HeardUse = z.infer<typeof HomeUse>
export const EMPTY_USE: HeardUse = { averageKwh: null, dayKwh: null, busiestKwh: null, byHour: [], outageKwh: null, peakKw: null, peakAmps: null, peakVolts: null, peakUnknown: false, runs: null }

/** The appliances the model may name: what the picker offers, less the ones it reports in fields of their own. */
export const nameableAppliances = (items: readonly CatalogItem[]): CatalogItem[] =>
  items.filter((i) => !i.retired && !i.acType && i.id !== LIGHTS_ID)

/**
 * What one message says about the house, as the model may report it. It only ever holds what the person said or a
 * picture shows: every size, start-up figure and kit part is worked out by the app from it. The appliance ids are the
 * catalog's own, so the model cannot name one the app does not have.
 */
export function houseTurnSchema(ids: readonly string[]) {
  const applianceId = z.enum(ids as [string, ...string[]])
  return z.object({
    appliances: z.array(z.object({ id: applianceId, qty: z.number() })),
    airConditioners: z.array(AirConditioner),
    lightBulbs: nullableNumber,
    measured: z.array(z.object({ id: applianceId.nullable(), name: z.string(), averageWatts: nullableNumber, peakWatts: nullableNumber, kwh: nullableNumber, days: nullableNumber })),
    labelled: z.array(Labelled),
    homeAmps: HomeAmps.nullable(),
    homeUse: HomeUse.nullable(),
    hours: nullableNumber,
    solar: z.enum(['roof', 'land', 'none']).nullable(),
    solarSpaceM2: nullableNumber,
    notUsed: z.string().nullable(),
  })
}
export type HouseTurn = z.infer<ReturnType<typeof houseTurnSchema>>
export type MeasuredLoad = HouseTurn['measured'][number]

export const EMPTY_TURN: HouseTurn = {
  appliances: [], airConditioners: [], lightBulbs: null, measured: [], labelled: [], homeAmps: null, homeUse: null, hours: null, solar: null, solarSpaceM2: null, notUsed: null,
}

/** Whether a message changes anything, as opposed to one the model could make nothing of. */
export const saysSomething = (t: HouseTurn): boolean =>
  t.appliances.length + t.airConditioners.length + t.measured.length + t.labelled.length > 0
  || t.lightBulbs !== null || t.homeAmps !== null || t.homeUse !== null || t.hours !== null || t.solar !== null || t.solarSpaceM2 !== null

/** What the app asks for when a message leaves it out, one at a time, in this order. */
export const HOUSE_QUESTIONS = ['homeScope', 'homePeak', 'acSize', 'acType', 'hours', 'solar'] as const
export type HouseQuestion = (typeof HOUSE_QUESTIONS)[number]

export const HOUSE_LIMITS = { textMax: 4000, tableMax: 8000, perDay: 60, perFirstDay: 15, perMinute: 6 } as const
const STATE_ITEMS_MAX = 200
const NAME_MAX = 80

/** What the server is told of the house so far, so "leave out the TV" can be understood. Never the client's details. */
export const HouseStateSchema = z.object({
  qty: z.record(z.string().max(NAME_MAX), z.number().int().min(0)).refine((q) => Object.keys(q).length <= STATE_ITEMS_MAX),
  custom: z.array(z.object({ name: z.string().max(NAME_MAX), watts: z.number(), qty: z.number() })).max(STATE_ITEMS_MAX),
  hours: z.number().int().min(HOURS_MIN).max(HOURS_MAX),
  hasPanels: z.boolean(),
  asked: z.enum(HOUSE_QUESTIONS).nullable(),
  locale: z.enum(['en', 'es']),
})
export type HouseState = z.infer<typeof HouseStateSchema>

export type HouseRefusal = 'unverified' | 'your_limit' | 'too_fast' | 'daily_limit' | 'file' | 'busy'
export type HouseReply = { ok: true; turn: HouseTurn } | { ok: false; reason: HouseRefusal }
