import { MAX_APPLIANCE_WATTS, SIZING } from '../catalog'
import { loggedHomeName, windowWatts, type HomeUse } from '../home-use'
import type { CustomLoad } from '../schema'
import { EMPTY_USE, type HeardUse, type HouseQuestion, type HouseTurn } from './turn'

const HOURS_IN_DAY = 24
const WATTS_PER_KW = 1000
const isAmount = (n: number | null): n is number => n !== null && n > 0
const mean = (list: readonly number[]) => list.reduce((a, b) => a + b, 0) / list.length

/** A figure said again corrects the one before it. */
function joinUse(first: HeardUse | null, then: HeardUse | null): HeardUse | null {
  if (!first || !then) return then ?? first
  const said = Object.fromEntries(Object.entries(then).filter(([, v]) => v !== null && v !== false && !(Array.isArray(v) && v.length === 0)))
  return { ...EMPTY_USE, ...first, ...said }
}

/** Two messages as one, for when the first had to wait for an answer. */
export const joinTurns = (first: HouseTurn, then: HouseTurn): HouseTurn => ({
  appliances: [...first.appliances, ...then.appliances],
  airConditioners: [...first.airConditioners, ...then.airConditioners],
  measured: [...first.measured, ...then.measured],
  labelled: [...first.labelled, ...then.labelled],
  lightBulbs: then.lightBulbs ?? first.lightBulbs,
  homeAmps: then.homeAmps ?? first.homeAmps,
  homeUse: joinUse(first.homeUse, then.homeUse),
  hours: then.hours ?? first.hours,
  solar: then.solar ?? first.solar,
  solarSpaceM2: then.solarSpaceM2 ?? first.solarSpaceM2,
  notUsed: null,
})

/** Each hour of the day a figure is given for. "22 to 6" goes past midnight. */
function givenHours({ byHour }: HeardUse): (number | undefined)[] {
  const isHour = (h: number) => Number.isInteger(h) && h >= 0 && h <= HOURS_IN_DAY
  const spans = byHour.filter((s) => isHour(s.from) && isHour(s.to) && s.kwh >= 0)
  const covers = (from: number, to: number, h: number) => (from < to ? h >= from && h < to : h >= from || h < to)
  return Array.from({ length: HOURS_IN_DAY }, (_, h) => spans.find((s) => covers(s.from, s.to, h))?.kwh)
}

/** The whole home's average kWh in each hour, or one for all of them; null when no such figure was given. */
function wholeKwh(use: HeardUse): number[] | null {
  const given = givenHours(use)
  const known = given.filter((k) => k !== undefined)
  const average = isAmount(use.averageKwh) ? use.averageKwh : isAmount(use.dayKwh) ? use.dayKwh / HOURS_IN_DAY : null
  if (known.length > 0 && known.some((k) => k > 0)) return given.map((k) => k ?? average ?? mean(known))
  return average === null ? null : [average]
}

/** The kWh in an hour of an ordinary day, on average. */
export const usualKwh = (use: HeardUse): number | null => {
  const kwh = wholeKwh(use)
  return kwh && mean(kwh)
}

const isOutage = (use: HeardUse): boolean => isAmount(use.outageKwh) && (use.runs === 'outage' || wholeKwh(use) === null)
export const knowsUse = (use: HeardUse): boolean => wholeKwh(use) !== null || isAmount(use.outageKwh)

/** The use in the heaviest hour there is a figure for; null when all there is are averages of the whole day. */
export function busiestKwh(use: HeardUse): number | null {
  const all = [use.busiestKwh, ...givenHours(use).map((k) => k ?? null)].filter(isAmount)
  return all.length > 0 ? Math.max(...all) : null
}

/** What the whole home's figures leave open, or null once they can be sized or cannot be helped. */
export function homeQuestion(use: HeardUse): Extract<HouseQuestion, 'homeScope' | 'homePeak'> | null {
  if (use.runs === null && isAmount(use.outageKwh) && wholeKwh(use) !== null) return 'homeScope'
  return isAmount(use.peakKw) || use.peakUnknown ? null : 'homePeak'
}

/**
 * The whole home as one load: the battery is sized from its hours, the inverter from its highest power, or from its
 * busiest hour when that is not known. With no hours of its own the message corrects the highest power of `saved`.
 */
export function homeLoad(use: HeardUse, saved: HomeUse | undefined, id: string, hours: number): CustomLoad | null {
  const kwh = isOutage(use) ? [use.outageKwh!] : wholeKwh(use)
  const hourlyWatts = kwh ? kwh.map((k) => Math.round(k * WATTS_PER_KW)) : saved?.hourlyWatts
  const isPeakGuessed = !isAmount(use.peakKw)
  const peak = isAmount(use.peakKw) ? use.peakKw : busiestKwh(use)
  if (!hourlyWatts || peak === null) return null
  const watts = Math.max(Math.round(peak * WATTS_PER_KW), ...hourlyWatts)
  if (watts < 1 || watts > MAX_APPLIANCE_WATTS) return null
  const home: HomeUse = { hourlyWatts, isPeakGuessed }
  return { id, name: loggedHomeName(watts), watts, surge: watts, note: '', duty: Math.min(1, Math.max(SIZING.DUTY_MIN, windowWatts(home, hours) / watts)), use: home }
}
