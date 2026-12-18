import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { expect, test, vi } from 'vitest'
import { CATALOG_SNAPSHOT } from '../lib/catalog-snapshot'
import { compute } from '../lib/sizing'
import type { Step } from '../lib/steps'
import type { StepActionsProps } from './StepActions'
import { WizardFooter } from './WizardFooter'

vi.mock('../hooks/useLocale', async () => {
  const { getDictionary } = await import('../i18n')
  return { useLocale: () => ({ locale: 'en', t: getDictionary('en') }) }
})

const noop = () => {}
const sized = (qty: Record<string, number>, hours = 10) => compute({ qty, hours, volts: 48, chemistry: 'lifepo4' }, CATALOG_SNAPSHOT)
const footerHtml = (step: Step, props: Partial<StepActionsProps> = {}, result = sized({ fridge: 1 })) =>
  renderToStaticMarkup(createElement(WizardFooter, { step, result, isLocked: false, onBack: noop, onNext: noop, onDownload: noop, ...props }))
const text = (html: string) => html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()

/** The class list of the footer button labelled `label`. */
const buttonClass = (html: string, label: string) => new RegExp(`<button type="button" class="([^"]*)"[^>]*>(?:<svg[\\s\\S]*?</svg>)?${label}</button>`).exec(html)?.[1]

test('the bar says how long the kit runs and whether that covers the hours asked for', () => {
  expect(text(footerHtml(2))).toContain('Covers the 10 hours you asked for.')
  expect(text(footerHtml(2, {}, sized({ fridge: 1 }, 1)))).toContain('Covers the hour you asked for.')
})

test('with no appliances the bar shows no runtime and asks for one, and Next is off and says why', () => {
  const locked = footerHtml(1, { isLocked: true }, sized({}))
  expect(text(locked)).toBe('Add at least one appliance first Next: backup hours')
  expect(locked).toMatch(/<button[^>]*disabled=""[^>]*title="Add at least one appliance first"[^>]*>Next: backup hours/)
  expect(footerHtml(1)).not.toMatch(/<button[^>]*disabled/)
})

test('on the kit step Download is the primary button, beside Back', () => {
  const html = footerHtml(4)
  expect(buttonClass(html, 'Download the kit')?.split(' ')).toContain('btn--primary')
  expect(buttonClass(html, 'Back')?.split(' ')).not.toContain('btn--primary')
})

test('an empty kit has nothing to download: its main action adds appliances', () => {
  const html = footerHtml(4, { onAddAppliances: noop }, sized({}))
  expect(buttonClass(html, 'Add appliances')?.split(' ')).toContain('btn--primary')
  expect(html).not.toContain('Download')
})

test('step 1 has nothing to go back to, and opened from the kit it leads back there', () => {
  expect(buttonClass(footerHtml(1), 'Back')).toBeUndefined()
  expect(buttonClass(footerHtml(1, { onBackToKit: noop }), 'Back to your kit')?.split(' ')).toContain('btn--primary')
})
