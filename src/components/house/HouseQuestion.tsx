import { useCatalog } from '../../hooks/useCatalog'
import type { House } from '../../hooks/useHouse'
import { useLocale } from '../../hooks/useLocale'
import { hoursText, trh, type Dictionary, type Locale } from '../../i18n'
import { fmtInt, fmtKwh, fmtW } from '../../i18n/format'
import type { CatalogItem } from '../../lib/catalog'
import type { Pending } from '../../lib/house/apply-turn'
import { acBtu, acSizeText } from '../../lib/house/heard-lines'
import { busiestKwh, usualKwh } from '../../lib/house/home-use'
import { EMPTY_USE, type HeardUse, type HouseQuestion as Question, type HouseTurn } from '../../lib/house/turn'

interface Option { key: string; title: string; hint?: string; turn: Partial<HouseTurn> }
interface Asked { title: string; hint?: string; options: Option[] }

const HOUR_CHOICES = [[5, 'hoursHint5'], [10, 'hoursHint10'], [24, 'hoursHint24']] as const
const acAnswer = (part: Partial<HouseTurn['airConditioners'][number]>): Partial<HouseTurn> =>
  ({ airConditioners: [{ tons: null, compressor: null, qty: 1, ...part }] })

const homeAnswer = (part: Partial<HeardUse>): Partial<HouseTurn> => ({ homeUse: { ...EMPTY_USE, ...part } })
const WATTS_PER_KW = 1000

/** Each question with its answers as the turn they stand for, so a press is applied the way a sentence is. */
export function askedOf(question: Question, pending: Pending, items: readonly CatalogItem[], t: Dictionary, locale: Locale): Asked {
  const { house } = t
  const use = pending.held?.homeUse
  if (question === 'homeScope') {
    const perHour = (kwh: number | null | undefined) => trh(t, 'perHour', { kwh: fmtKwh((kwh ?? 0) * WATTS_PER_KW, locale) })
    return {
      title: house.scopeTitle,
      options: [
        { key: 'outage', title: house.scopeOutage, hint: perHour(use?.outageKwh), turn: homeAnswer({ runs: 'outage' }) },
        { key: 'whole', title: house.scopeWhole, hint: perHour(use && usualKwh(use)), turn: homeAnswer({ runs: 'whole' }) },
      ],
    }
  }
  if (question === 'homePeak') {
    const busiest = use ? busiestKwh(use) : null
    return {
      title: house.peakTitle, hint: house.peakHint,
      options: busiest === null ? [] : [{ key: 'busiest', title: trh(t, 'peakBusiest', { w: fmtW(busiest * WATTS_PER_KW, locale) }), hint: house.peakBusiestHint, turn: homeAnswer({ peakUnknown: true }) }],
    }
  }
  if (question === 'acSize') {
    const sizes = [...new Set(items.flatMap((i) => (i.acType && i.tons && !i.retired ? [i.tons] : [])))].sort((a, b) => a - b)
    return {
      title: house.acSizeTitle, hint: house.acSizeHint,
      options: sizes.map((tons) => ({ key: String(tons), title: acSizeText(t, tons, locale), hint: trh(t, 'acBtu', { btu: fmtInt(acBtu(tons), locale) }), turn: acAnswer({ tons }) })),
    }
  }
  if (question === 'acType') {
    return {
      title: trh(t, 'acTypeTitle', { size: acSizeText(t, pending.acs[0]?.tons ?? 1, locale) }),
      options: [
        { key: 'inverter', title: house.acInverter, hint: house.acInverterHint, turn: acAnswer({ compressor: 'inverter' }) },
        { key: 'conventional', title: house.acConventional, hint: house.acConventionalHint, turn: acAnswer({ compressor: 'conventional' }) },
      ],
    }
  }
  if (question === 'hours') {
    return { title: house.hoursTitle, options: HOUR_CHOICES.map(([hours, hint]) => ({ key: String(hours), title: hoursText(t, hours), hint: house[hint], turn: { hours } })) }
  }
  return {
    title: house.solarTitle,
    options: [
      { key: 'roof', title: house.solarRoof, hint: house.solarRoofHint, turn: { solar: 'roof' } },
      { key: 'land', title: house.solarLand, turn: { solar: 'land' } },
      { key: 'none', title: house.solarNone, hint: house.solarNoneHint, turn: { solar: 'none' } },
    ],
  }
}

export function useAsked(question: Question | null, pending: Pending): Asked | null {
  const { t, locale } = useLocale()
  const items = useCatalog()
  return question && askedOf(question, pending, items, t, locale)
}

export function HouseOptions({ options, house }: { options: Option[]; house: House }) {
  return (
    <div className={`hopts${options.length > 3 ? ' hopts--pairs' : ''}`}>
      {options.map((o) => (
        <button key={o.key} type="button" className="hopt" disabled={house.isThinking} onClick={() => house.answer(o.turn)}>
          <span className="hopt__t">{o.title}</span>
          {o.hint && <span className="hopt__h">{o.hint}</span>}
        </button>
      ))}
    </div>
  )
}
