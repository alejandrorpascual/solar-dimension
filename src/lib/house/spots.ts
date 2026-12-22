import type { Dictionary, HouseKey, Locale } from '../../i18n'
import { applianceName, trh } from '../../i18n'
import { fmtW } from '../../i18n/format'
import { isWholeHome } from '../home-use'
import type { SelectedItem } from '../sizing'
import { BULBS_PER_ITEM, LIGHTS_ID } from './turn'

/** The places in the drawn house an appliance can light up. What has none is counted under "+N more". */
export type SpotId = 'ac' | 'screen' | 'cold' | 'lights' | 'meter'
export interface Spot { id: SpotId; label: string; watts: string; itemIds: string[] }
export interface HouseSpots { spots: Spot[]; others: SelectedItem[] }

const NAMES: Partial<Record<string, HouseKey>> = { tv: 'pillTv', router: 'pillWifi', fridge: 'pillFridge', freezer: 'pillFreezer' }
const SCREEN = ['tv', 'router']
/** One cold box is drawn: the fridge, or the freezer when there is none. */
const COLD = ['fridge', 'freezer']

/** The watts a pill shows: running, or the average for one whose hours were measured or set. */
const shownWatts = (i: SelectedItem) => (i.overridden ? i.totalWatts * i.effectiveDuty : i.totalWatts)
const counted = (name: string, qty: number) => (qty > 1 ? `${qty} × ${name}` : name)

export function houseSpots(items: readonly SelectedItem[], t: Dictionary, locale: Locale): HouseSpots {
  const spot = (id: SpotId, members: SelectedItem[], label: string): Spot[] =>
    members.length === 0 ? [] : [{ id, label, itemIds: members.map((m) => m.id), watts: fmtW(members.reduce((n, m) => n + shownWatts(m), 0), locale) }]
  const named = (i: SelectedItem) => counted(NAMES[i.id] ? t.house[NAMES[i.id]!] : applianceName(t, i), i.qty)
  const acs = items.filter((i) => i.acType)
  const screens = SCREEN.flatMap((id) => items.find((i) => i.id === id) ?? [])
  const cold = COLD.flatMap((id) => items.find((i) => i.id === id) ?? []).slice(0, 1)
  const lights = items.filter((i) => i.id === LIGHTS_ID)
  const meter = items.filter(isWholeHome)
  const spots = [
    ...spot('ac', acs, counted(t.house.pillAc, acs.reduce((n, i) => n + i.qty, 0))),
    ...spot('screen', screens, screens.map(named).join(', ')),
    ...spot('cold', cold, cold.map(named).join('')),
    ...spot('lights', lights, trh(t, 'lightsCount', { n: (lights[0]?.qty ?? 0) * BULBS_PER_ITEM })),
    ...spot('meter', meter, t.house.pillMeter),
  ]
  const placed = new Set(spots.flatMap((s) => s.itemIds))
  return { spots, others: items.filter((i) => !placed.has(i.id)) }
}
