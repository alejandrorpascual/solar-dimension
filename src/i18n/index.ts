import { en } from './en'
import { es } from './es'
import { fmtInt, fmtW } from './format'
import type { Dictionary, GlossaryEntry, HouseKey, Locale, QuoteKey, UiKey } from './types'
import { SIZING, type ApplianceLabels } from '../lib/catalog'
import { customNote } from '../lib/custom'
import { isWholeHome } from '../lib/home-use'

export type { Dictionary, GlossaryEntry, HouseKey, LegalPage, Locale, QuoteKey, RequesterKey, UiKey } from './types'
export const LOCALES: readonly Locale[] = ['en', 'es']
export const DEFAULT_LOCALE: Locale = 'en'
export const LOCALE_COOKIE = 'lang'

const DICTIONARIES: Record<Locale, Dictionary> = { en, es }

export function isLocale(v: unknown): v is Locale {
  return typeof v === 'string' && (LOCALES as readonly string[]).includes(v)
}

export function getDictionary(locale: Locale): Dictionary {
  return DICTIONARIES[locale]
}

function cookieValue(cookie: string | null | undefined, name: string): string | null {
  if (!cookie) return null
  const hit = cookie.split(';').map((c) => c.trim()).find((c) => c.startsWith(`${name}=`))
  return hit ? decodeURIComponent(hit.slice(name.length + 1)) : null
}

/**
 * The best supported locale in an Accept-Language header, which browsers build from the device's language settings,
 * e.g. "pt-BR,pt;q=0.9,es;q=0.8". Entries are ranked by their q weight (default 1, ties keep header order);
 * q=0 means "not acceptable".
 */
function fromAcceptLanguage(header: string | null | undefined): Locale | null {
  const ranked = (header ?? '')
    .split(',')
    .map((part, index) => {
      const [tag = '', ...params] = part.trim().toLowerCase().split(';')
      const q = params.map((p) => p.trim()).find((p) => p.startsWith('q='))
      return { lang: tag.trim().slice(0, 2), q: q ? Number(q.slice(2)) : 1, index }
    })
    .filter((e) => Number.isFinite(e.q) && e.q > 0)
    .sort((a, b) => b.q - a.q || a.index - b.index)
  return ranked.map((e) => e.lang).find(isLocale) ?? null
}

/** A saved choice wins, then the device's language preferences, then English. */
export function resolveLocale(input: { cookie?: string | null; acceptLanguage?: string | null }): Locale {
  const fromCookie = cookieValue(input.cookie, LOCALE_COOKIE)
  if (isLocale(fromCookie)) return fromCookie
  return fromAcceptLanguage(input.acceptLanguage) ?? DEFAULT_LOCALE
}

const fill = (template: string, params: Record<string, string | number>): string =>
  template.replace(/\{(\w+)\}/g, (_, k: string) => String(params[k] ?? ''))

export function tr(t: Dictionary, key: UiKey, params: Record<string, string | number> = {}): string {
  return fill(t.ui[key], params)
}

export function trq(t: Dictionary, key: QuoteKey, params: Record<string, string | number> = {}): string {
  return fill(t.quotes[key], params)
}

export function trh(t: Dictionary, key: HouseKey, params: Record<string, string | number> = {}): string {
  return fill(t.house[key], params)
}

/** "1 battery" / "5 batteries" in the active language. */
export function batteryCount(t: Dictionary, count: number): string {
  return tr(t, count === 1 ? 'batteryCountOne' : 'batteryCountMany', { count })
}

/**
 * What the project card asks before it deletes `name`: how many quotes go with it when there are any, since their files
 * are removed for good too. With none it says nothing about quotes. While the count is not known yet (null) it says any
 * quotes go too: it never claims there are none.
 */
export function deleteProjectText(t: Dictionary, name: string, quoteCount: number | null): string {
  if (quoteCount === null) return tr(t, 'deleteProjectAny', { name })
  if (quoteCount <= 0) return tr(t, 'deleteProject', { name })
  return tr(t, quoteCount === 1 ? 'deleteProjectOne' : 'deleteProjectMany', { name, count: quoteCount })
}

/** "8,000 W inverter" / "2 × 8,000 W inverters" in the active language: one unit's size, and how many work in parallel. */
export function inverterSize(t: Dictionary, inverter: { count: number; unitW: number }, locale: Locale): string {
  return tr(t, inverter.count > 1 ? 'inverterSizeMany' : 'inverterSizeOne', { count: inverter.count, w: fmtW(inverter.unitW, locale) })
}

/**
 * "6 appliances" in the active language, or "6 appliances (7 units)" when some are more than one of their kind: the
 * count of kinds is the one number every screen shows, and the units are named wherever they differ.
 */
export function applianceCount(t: Dictionary, appliances: number, units: number): string {
  const isOne = appliances === 1
  if (units === appliances) return tr(t, isOne ? 'applianceOne' : 'appliancesOnly', { count: appliances })
  return tr(t, isOne ? 'applianceOneAndUnits' : 'appliancesAndUnits', { count: appliances, units })
}

/** What a kit is sized from, in the active language: the count of appliances, a measured home load, or both. */
export function loadCount(t: Dictionary, items: readonly { qty: number; reading?: unknown; use?: unknown }[]): string {
  const rest = items.filter((i) => !isWholeHome(i))
  const appliances = applianceCount(t, rest.length, rest.reduce((n, i) => n + i.qty, 0))
  if (rest.length === items.length) return appliances
  return rest.length === 0 ? t.ui.measuredLoad : tr(t, 'measuredPlus', { appliances })
}

/** "hour" / "hours" in the active language, for a figure that stands beside its unit. */
export function hourWord(t: Dictionary, hours: number): string {
  return hours === 1 ? t.ui.hourWordOne : t.ui.hourWordMany
}

/** "1 hour" / "10 hours" in the active language. */
export function hoursText(t: Dictionary, hours: number): string {
  return hours === 1 ? t.ui.hoursValueTextOne : tr(t, 'hoursValueText', { hours })
}

/** The kit glossary, with the hard and light day figures filled in from the runtime scenarios the engine sizes with. */
export function glossaryEntries(t: Dictionary): GlossaryEntry[] {
  const { optimistic, worst } = SIZING.SCENARIO
  const pct = (share: number) => Math.round(share * 100)
  const figures = { lightDuty: pct(optimistic.duty), lightEff: pct(optimistic.eff), hardDuty: pct(worst.duty), hardAc: pct(worst.acDuty), hardEff: pct(worst.eff) }
  return t.glossary.entries.map((e) => ({ term: e.term, body: fill(e.body, figures) }))
}

/** "1 panel" / "5 panels" in the active language. */
export function panelCount(t: Dictionary, count: number): string {
  return tr(t, count === 1 ? 'panelCountOne' : 'panelCountMany', { count: fmtInt(count, t.locale) })
}

type Labelled = { id: string; name?: string; isCustom?: boolean; labels?: ApplianceLabels }

export function applianceName(t: Dictionary, item: Labelled & { name: string }): string {
  return item.isCustom ? item.name : (item.labels?.[t.locale]?.name ?? item.name)
}

export function applianceNote(t: Dictionary, item: Labelled & { note: string }): string {
  return item.isCustom ? customNote(item.note, t.ui.customTag) : (item.labels?.[t.locale]?.note ?? item.note)
}
