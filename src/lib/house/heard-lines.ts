import { applianceName, hoursText, tr, trh, type Dictionary, type Locale } from '../../i18n'
import { fmtKwh, fmtNumberUpTo, fmtW } from '../../i18n/format'
import type { CatalogItem } from '../catalog'
import { partOfDay, saidWatts, type TypicalLoad } from './apply-turn'
import type { HouseTurn, LabelledLoad } from './turn'

/** One thing a photo or table was read to say, with the figure to check it by. */
export interface HeardLine { name: string; figure: string }

const BTU_PER_TON = 12_000
export function acSizeText(t: Dictionary, tons: number, locale: Locale): string {
  return tons === 1 ? t.house.acOneTon : trh(t, 'acTons', { tons: fmtNumberUpTo(tons, 1, locale) })
}
export const acBtu = (tons: number): number => tons * BTU_PER_TON

const times = (qty: number) => (qty === 1 ? '' : `× ${qty}`)
const joined = (...parts: (string | false)[]) => parts.filter(Boolean).join(' · ')

/** "500 W, 1 hour a day", or only the watts for one that runs nonstop. */
export function typicalText(t: Dictionary, { watts, hoursPerDay }: Omit<TypicalLoad, 'name'>, locale: Locale): string {
  return [fmtW(watts, locale), hoursPerDay !== null && hoursADay(t, hoursPerDay, locale)].filter(Boolean).join(', ')
}
const hoursADay = (t: Dictionary, hours: number, locale: Locale): string =>
  hours === 1 ? t.house.oneHourADay : trh(t, 'hoursADay', { h: fmtNumberUpTo(hours, 1, locale) })

function labelledFigure(l: LabelledLoad, t: Dictionary, locale: Locale): string {
  const num = (n: number) => fmtNumberUpTo(n, 1, locale)
  const watts = l.watts !== null ? fmtW(l.watts, locale)
    : saidWatts(l) !== null ? `${num(l.volts!)} V × ${num(l.amps!)} A`
      : l.typicalWatts !== null ? trh(t, 'usually', { w: fmtW(l.typicalWatts, locale) }) : t.house.noFigure
  const hours = partOfDay(l)
  return joined(watts, hours !== null && hoursADay(t, hours, locale))
}

/** Everything in a turn that will change the house, so nothing read off a file is applied unseen. */
export function heardLines(turn: HouseTurn, items: readonly CatalogItem[], t: Dictionary, locale: Locale): HeardLine[] {
  const nameOf = (id: string | null, name: string) => {
    const item = items.find((i) => i.id === id)
    return item ? applianceName(t, item) : name
  }
  const num = (n: number) => fmtNumberUpTo(n, 1, locale)
  const line = (name: string, figure: string, qty = 1): HeardLine =>
    qty <= 0 ? { name: trh(t, 'removed', { name }), figure: '' } : { name, figure: joined(figure, times(qty)) }
  const amps = turn.homeAmps
  const use = turn.homeUse
  const kwh = (n: number) => trh(t, 'perHour', { kwh: fmtKwh(n * 1000, locale) })
  const clock = (h: number) => `${String(h).padStart(2, '0')}:00`
  return [
    ...turn.appliances.map((a) => line(nameOf(a.id, a.id), '', a.qty)),
    ...turn.airConditioners.map((a) => line(t.house.pillAc, joined(
      a.tons !== null && acSizeText(t, a.tons, locale), a.compressor !== null && t.house[a.compressor === 'inverter' ? 'acInverter' : 'acConventional'],
    ), a.qty)),
    ...(turn.lightBulbs === null ? [] : [line(trh(t, 'lightsCount', { n: turn.lightBulbs }), '')]),
    ...turn.measured.map((m) => line(nameOf(m.id, m.name), joined(
      m.averageWatts !== null && trh(t, 'average', { w: fmtW(m.averageWatts, locale) }),
      m.averageWatts === null && m.kwh !== null && m.days !== null && trh(t, 'usedOver', { kwh: fmtKwh(m.kwh * 1000, locale), days: num(m.days) }),
      m.peakWatts !== null && trh(t, 'peak', { w: fmtW(m.peakWatts, locale) }),
    ) || t.house.noFigure)),
    ...turn.labelled.map((l) => line(l.name, labelledFigure(l, t, locale), l.qty)),
    ...(amps ? [line(t.house.pillMeter, joined(
      amps.volts !== null && `${num(amps.volts)} V`, [amps.amps1, amps.amps2].filter((a) => a !== null).map((a) => `${num(a)} A`).join(' + '),
      amps.startAmps !== null && trh(t, 'startsAt', { a: `${num(amps.startAmps)} A` }),
    ))] : []),
    ...(use ? [
      ...(use.averageKwh === null ? [] : [line(t.house.useAverage, kwh(use.averageKwh))]),
      ...(use.dayKwh === null ? [] : [line(t.house.useDay, fmtKwh(use.dayKwh * 1000, locale))]),
      ...use.byHour.map((b) => line(`${clock(b.from)}–${clock(b.to)}`, kwh(b.kwh))),
      ...(use.busiestKwh === null ? [] : [line(t.house.useBusiest, kwh(use.busiestKwh))]),
      ...(use.outageKwh === null ? [] : [line(t.house.useOutage, kwh(use.outageKwh))]),
      ...(use.peakAmps === null ? [] : [line(t.house.usePeak, joined(`${num(use.peakAmps)} A`, use.peakVolts !== null && `${num(use.peakVolts)} V`))]),
      ...(use.peakKw === null ? [] : [line(t.house.usePeak, fmtW(use.peakKw * 1000, locale))]),
    ] : []),
    ...(turn.hours === null ? [] : [line(t.ui.windowLabel, hoursText(t, turn.hours))]),
    ...(turn.solar === null ? [] : [line(turn.solar === 'none' ? t.house.noPanels : t.parts.solarPanels, turn.solar === 'roof' ? t.house.onRoof : turn.solar === 'land' ? t.house.onGround : '')]),
    ...(turn.solarSpaceM2 === null ? [] : [line(t.house.solarSpace, `${num(turn.solarSpaceM2)} m²`)]),
  ]
}
