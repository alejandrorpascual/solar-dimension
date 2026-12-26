import type { CatalogItem, LoadKind } from './catalog'
import { isWholeHome } from './home-use'
import { effectiveDuty, loadKindOf } from './sizing/loads'
import { hourlyShares, usePatternOf } from './use-patterns'
import type { SelectedItem } from './sizing'

/** How the schedule labels a load: by how it draws, or as a home reading, which is many loads at once. */
export type ScheduleKind = LoadKind | 'measured'
const scheduleKind = (i: SelectedItem): ScheduleKind => (isWholeHome(i) ? 'measured' : i.kind)

/** The order the schedule lists kinds in: a home reading, then what is always on, what cycles and what runs in bursts. */
export const KIND_ORDER: readonly ScheduleKind[] = ['measured', 'continuous', 'cycling', 'momentary']

export interface KindGroup { kind: ScheduleKind; items: SelectedItem[] }

/** Selected items grouped by schedule kind in KIND_ORDER, keeping each group's catalog order; empty groups are dropped. */
export function groupByKind(items: readonly SelectedItem[]): KindGroup[] {
  return KIND_ORDER
    .map((kind) => ({ kind, items: items.filter((i) => scheduleKind(i) === kind) }))
    .filter((g) => g.items.length > 0)
}

/** The watts an item draws on average over the window: running watts of all its units, scaled by its duty. */
export const averageWatts = (item: SelectedItem): number => Math.round(item.totalWatts * item.effectiveDuty)

export type DutyHint =
  | { kind: 'cycling'; pct: number; typicalPct: number; isOverridden: boolean }
  | { kind: 'momentary'; minutesPerHour: number }

const MINUTES_PER_HOUR = 60
const PERCENT = 100

/** A duty (0 to 1) as the whole percent the app shows for it. */
export const dutyPct = (duty: number): number => Math.round(duty * PERCENT)

/**
 * What an appliance card says about how much of each hour it runs: nothing for an always-on load, the share in effect
 * for one that cycles, whole minutes for one that runs in bursts.
 */
export function dutyHint(item: CatalogItem, overrides: Record<string, number>, selected?: SelectedItem): DutyHint | null {
  const pattern = usePatternOf(item.id)
  if (pattern) {
    if (selected) {
      return { kind: 'cycling', pct: dutyPct(selected.effectiveDuty), typicalPct: dutyPct(selected.typicalDuty), isOverridden: selected.overridden }
    }
    if (pattern.keptOn) return null
    const shares = hourlyShares(pattern)
    const pct = Math.max(1, dutyPct(shares.reduce((a, b) => a + b, 0) / shares.length))
    return { kind: 'cycling', pct, typicalPct: pct, isOverridden: false }
  }
  const kind = loadKindOf(item)
  if (kind === 'continuous') return null
  const { duty, overridden } = effectiveDuty(item, overrides)
  if (kind === 'momentary') return { kind, minutesPerHour: Math.max(1, Math.round(duty * MINUTES_PER_HOUR)) }
  return { kind, pct: dutyPct(duty), typicalPct: dutyPct(item.duty), isOverridden: overridden }
}
