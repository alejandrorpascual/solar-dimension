import { z } from 'zod'
import { MAX_APPLIANCE_WATTS, type ApplianceLabels, type CatalogItem } from './catalog'

const HOURS_IN_DAY = 24
const HourWatts = z.number().nonnegative().max(MAX_APPLIANCE_WATTS)

/** What a home was logged to use: its average watts in each hour of the day, or one figure for every hour. */
export const HomeUseSchema = z.object({
  hourlyWatts: z.union([z.array(HourWatts).length(1), z.array(HourWatts).length(HOURS_IN_DAY)]),
  /** The highest power was not known, so the busiest hour stands in for it. */
  isPeakGuessed: z.boolean(),
})
export type HomeUse = z.infer<typeof HomeUseSchema>

/** Whether a load stands for the whole home, read or logged, and not for one appliance. */
export const isWholeHome = (load: { reading?: unknown; use?: unknown }): boolean => Boolean(load.reading || load.use)

const sum = (list: readonly number[]) => list.reduce((a, b) => a + b, 0)

/**
 * The average watts over a power cut of `hours`, for the cut that starts at the worst time: ten hours through a heavy
 * night take more than ten average ones. Whole days count every hour once.
 */
export function windowWatts({ hourlyWatts }: HomeUse, hours: number): number {
  const length = Math.max(1, Math.ceil(hours))
  const day = Array.from({ length: HOURS_IN_DAY }, (_, h) => hourlyWatts[h % hourlyWatts.length]!)
  const rest = length % HOURS_IN_DAY
  const worst = Math.max(...day.map((_, start) => sum(Array.from({ length: rest }, (_h, i) => day[(start + i) % HOURS_IN_DAY]!))))
  return (Math.floor(length / HOURS_IN_DAY) * sum(day) + worst) / length
}

const WATTS_PER_KW = 1000
function loggedHomeLabels(watts: number): ApplianceLabels {
  const kw = Math.round(watts / (WATTS_PER_KW / 10)) / 10
  return { en: { name: `Whole home, up to ${kw} kW`, note: '' }, es: { name: `Toda la casa, hasta ${kw} kW`, note: '' } }
}
export const loggedHomeName = (watts: number): string => loggedHomeLabels(watts).en.name

/** A logged home as the engine sizes it. `duty` is only what the saved hours made it: the engine works it out again. */
export const loggedHomeItem = (load: { id: string; name: string; watts: number; surge: number; duty?: number }, use: HomeUse): CatalogItem => ({
  id: load.id, name: load.name, cat: 'Custom', watts: load.watts, surge: load.surge, duty: load.duty ?? 1, note: '', use, labels: loggedHomeLabels(load.watts),
})
