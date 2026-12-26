import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { expect, test, vi } from 'vitest'
import type { Locale } from '../i18n'
import { CATALOG_SNAPSHOT } from '../lib/catalog-snapshot'
import { computeProject } from '../lib/project-summary'
import { currentProject, EXAMPLE_QTY, initialStore, patchCurrent, setElectricalIn } from '../lib/store'
import type { Store } from '../lib/schema'
import { BackupWindow } from './BackupWindow'
import { RangeInput } from './RangeInput'

/** The language step 2 renders in: the root route's data is not there outside the app, so the hook is stood in for. */
const view = vi.hoisted(() => ({ locale: 'en' as Locale }))
vi.mock('../hooks/useLocale', async () => {
  const { getDictionary } = await import('../i18n')
  return { useLocale: () => ({ locale: view.locale, t: getDictionary(view.locale) }) }
})

function stepTwo(locale: Locale, setup: (store: Store) => Store = (store) => store): string {
  view.locale = locale
  const store = setup(patchCurrent(initialStore(), { qty: EXAMPLE_QTY }))
  const result = computeProject(currentProject(store), CATALOG_SNAPSHOT)
  return renderToStaticMarkup(createElement(BackupWindow, { store, commit: () => {}, result }))
}

/** The sentence beside the energy the battery has to hold, tags out. */
function windowSummary(locale: Locale): string {
  return /<p class="muted">([^<]*)<\/p>/.exec(stepTwo(locale))?.[1] ?? ''
}

test('step 2 counts a typical home as 6 appliances and names its 7 units, in English and Spanish', () => {
  expect(windowSummary('en')).toMatch(/^Your 6 appliances \(7 units\) draw /)
  expect(windowSummary('es')).toMatch(/^Tus 6 aparatos \(7 unidades\) consumen /)
})

test('a 60 h project sets the hours slider to 60 within a range that reaches it', () => {
  const html = stepTwo('en', (store) => patchCurrent(store, { hours: 60 }))
  const slider = /<input id="hours"[^>]*>/.exec(html)?.[0] ?? ''
  expect(slider).toContain('value="60"')
  expect(slider).toContain('min="1"')
  expect(slider).toContain('max="72"')
})

/** Step 2 for a 48 V kit of `qty`: the line under the "share a conduit" box, tags out, or '' when the box shows none. */
function bundlingHelp(locale: Locale, qty: Record<string, number>, bundled = true): string {
  const html = stepTwo(locale, (store) => setElectricalIn(patchCurrent(store, { qty, volts: 48 }), store.currentId, { bundled }))
  return /<span class="hint tick__help">([^<]*)<\/span>/.exec(html)?.[1] ?? ''
}

test('the bundling help gives the factor the engine applied to this kit\'s main cable, not a fixed 80%', () => {
  // The NEC table: up to three conductors share a conduit at full ampacity, four to six at 80%, seven to nine at 70%.
  // One water heater at 48 V is one run (two conductors); two need two runs (four conductors); three need four (eight).
  const factors = [[{ ac3i: 1 }, 100], [{ wheater: 2 }, 80], [{ wheater: 3 }, 70]] as const
  for (const [qty, percent] of factors) {
    expect(bundlingHelp('en', qty)).toBe(`Bundling factor on the main cable: ${percent}%`)
    expect(bundlingHelp('es', qty)).toBe(`Factor de agrupamiento del cable principal: ${percent}%`)
  }
})

test('with the box unticked there is no bundling factor to show, in either language', () => {
  // An unbundled run always gets factor 1: printing it would read 100% on a kit that drops to 80% once ticked.
  for (const locale of ['en', 'es'] as const) expect(bundlingHelp(locale, { wheater: 2 }, false)).toBe('')
})

test('the Cable run summary shows a chevron, so it reads as something that opens', () => {
  const summaries = [...stepTwo('en').matchAll(/<summary class="fold__line">([\s\S]*?)<\/summary>/g)].map((m) => m[1] ?? '')
  const summary = summaries.find((s) => s.includes('Cable run')) ?? ''
  expect(summary).toMatch(/<svg[^>]*class="[^"]*lucide-chevron-down/)
})

test('voltage, chemistry and motors fold under one line, named by its title, that still states their values, in English and Spanish', () => {
  // The title names the box (aria-labelledby): a heading inside <summary> is flattened by its button role in VoiceOver and Safari.
  expect(stepTwo('en')).toMatch(/<details class="fold" aria-labelledby="([^"]+)"><summary[^>]*><span class="fold__text"><span class="fold__title" id="\1">Battery and motors<\/span><span[^>]*>48 V · LiFePO₄ lithium · One at a time<\/span>/)
  expect(stepTwo('es')).toContain('Batería y motores')
})

test('the 36 V note shows outside the closed box', () => {
  const html = stepTwo('en', (store) => patchCurrent(store, { volts: 36 }))
  expect(html.indexOf('Few inverters')).toBeGreaterThan(html.indexOf('</details>'))
})

test('the hours slider is filled as far as its thumb stands, from nothing at 1 h to the whole track at 72 h', () => {
  const filled = (hours: number) => Number(/--at:([\d.]+)/.exec(renderToStaticMarkup(createElement(RangeInput, { id: 'h', min: 1, max: 72, step: 1, value: hours, onValue: () => {} })))?.[1])
  expect([1, 36.5, 72, 100].map(filled)).toEqual([0, 0.5, 1, 1])
})

test('the hours slider says its value in words, so a screen reader hears "10 hours", not a bare number, in English and Spanish', () => {
  expect(stepTwo('en')).toMatch(/<input id="hours" type="range"[^>]*aria-valuetext="10 hours"/)
  expect(stepTwo('es')).toMatch(/<input id="hours" type="range"[^>]*aria-valuetext="10 horas"/)
})

test('opened from the kit to change the voltage, the battery fold is already open; opened any other way it is closed', () => {
  view.locale = 'en'
  const store = initialStore()
  const result = computeProject(currentProject(store), CATALOG_SNAPSHOT)
  const firstFold = (startsAtVoltage?: boolean) => /<details[^>]*>/.exec(renderToStaticMarkup(createElement(BackupWindow, { store, commit: () => {}, result, startsAtVoltage })))?.[0] ?? ''
  expect(firstFold(true)).toMatch(/ open=""/)
  expect(firstFold()).not.toMatch(/ open/)
})
