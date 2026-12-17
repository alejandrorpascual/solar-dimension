import { expect, test, type Page } from '@playwright/test'
import { PHONE } from './phone'
import { RETRY_AFTER_MS } from './projects'

/** The step's actions, wherever this width shows them: in the rail beside the page, or in the bar at the foot of it. */
const action = (page: Page, name: string) => page.locator('.actions').filter({ visible: true }).getByRole('button', { name, exact: true })
const PRIMARY = /\bbtn--primary\b/
/** Where the rail stands beside the page and the bar goes away (krail.css, shell.css). */
const RAIL_FROM = 1024

test('on the kit step Download is the primary action and Back a secondary one, at this device\'s width', PHONE, async ({ page }) => {
  await page.goto('/?step=4')
  await expect(action(page, 'Download the kit')).toBeVisible()
  await expect(action(page, 'Download the kit')).toHaveClass(PRIMARY)
  await expect(action(page, 'Back')).toBeVisible()
  await expect(action(page, 'Back')).not.toHaveClass(PRIMARY)
})

for (const width of [1440, RAIL_FROM, RAIL_FROM - 1]) test(`at ${width} px the actions show once, and Download opens the panel on its Download tab`, async ({ page }) => {
  await page.setViewportSize({ width, height: 900 })
  await page.goto('/?step=4')
  const download = page.getByRole('button', { name: 'Download the kit' })
  await expect(download).toHaveCount(1)
  if (width < RAIL_FROM) await expect(page.locator('footer.footer')).toBeVisible()
  else await expect(page.locator('footer.footer')).toBeHidden()
  const panel = page.getByRole('dialog', { name: 'Download' })
  // A click before the page hydrates does nothing: click until the panel opens. Once open, it covers the button.
  await expect(async () => {
    if (!(await panel.isVisible())) await download.click()
    await expect(panel).toBeVisible({ timeout: RETRY_AFTER_MS })
  }).toPass()
  await expect(panel.getByRole('tab', { name: 'Download' })).toHaveAttribute('aria-selected', 'true')
  await page.keyboard.press('Escape')
  await expect(panel).toBeHidden()
  await expect(download).toBeFocused()
})

test('the Cable run summary on step 2 shows a chevron', PHONE, async ({ page }) => {
  await page.goto('/?step=2')
  await expect(page.locator('summary', { hasText: 'Cable run' }).locator('svg.fold__chev')).toBeVisible()
})

// Under 1024 px the bar keeps the runtime and what it means to one line each, whole, so step 1's list has the screen.
const LINE_MAX_PX = 48
for (const lang of ['en', 'es']) {
  test(`the step 1 bar says the runtime whole at 375 px in ${lang}`, async ({ page, context }) => {
    await page.setViewportSize({ width: 375, height: 667 })
    await context.addCookies([{ name: 'lang', value: lang, url: 'http://localhost:3000' }])
    await page.goto('/?step=1')
    const line = page.locator('footer.footer .footer__line')
    await expect(line).toContainText(lang === 'en' ? 'Covers the 10 hours you asked for.' : 'Cubre las 10 horas que pediste.')
    expect((await line.boundingBox())!.height).toBeLessThanOrEqual(LINE_MAX_PX)
    const { clipped, sideways } = await line.evaluate((el) => ({
      clipped: el.scrollWidth > el.clientWidth || el.scrollHeight > el.clientHeight,
      sideways: document.documentElement.scrollWidth > document.documentElement.clientWidth,
    }))
    expect(clipped).toBe(false)
    expect(sideways).toBe(false)
    await expect(page.locator('footer.footer').getByRole('button', { name: lang === 'en' ? 'Next: backup hours' : /Siguiente/ })).toBeVisible()
  })
}

// The footer's height follows its summary, so the room the page keeps under it must follow too (--footer-h).
const STORAGE_KEY = 'solar-dimension.projects.v1'
const LONG_NAME = 'N'.repeat(60) // PROJECT_NAME_MAX

for (const { title, lang, step, name, patch } of [
  { title: 'step 4 in es with 2 failing checks', lang: 'es', step: 4, name: 'Garita', patch: { qty: { micro: 1 }, hours: 8, batteryUnit: '12-100' } },
  { title: 'step 1 with a 60-character project name', lang: 'en', step: 1, name: LONG_NAME, patch: { qty: {}, hours: 4, batteryUnit: null } },
]) {
  test(`the end of the page stays clear of a footer that wraps, ${title}, at 375 px`, async ({ page, context }) => {
    await page.setViewportSize({ width: 375, height: 667 })
    await context.addCookies([{ name: 'lang', value: lang, url: 'http://localhost:3000' }])
    await page.addInitScript(({ key, name, patch }) => {
      if (localStorage.getItem(key)) return
      const project = { id: 'p1', name, custom: [], volts: 12, chemistry: 'agm', updatedAt: 1, ...patch }
      localStorage.setItem(key, JSON.stringify({ version: 1, projects: [project], currentId: 'p1' }))
    }, { key: STORAGE_KEY, name, patch })
    await page.goto(`/?step=${step}`)
    const footer = page.locator('footer.footer')
    await expect(footer).toBeVisible()
    // The footer publishes its height once the page hydrates.
    await expect.poll(() => page.evaluate(() => document.documentElement.style.getPropertyValue('--footer-h'))).not.toBe('')
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight))
    const { contentEnd, footerTop } = await page.evaluate(() => {
      const last = document.querySelector('.page .legal')!.getBoundingClientRect()
      return { contentEnd: last.bottom, footerTop: document.querySelector('footer.footer')!.getBoundingClientRect().top }
    })
    expect(contentEnd).toBeLessThanOrEqual(footerTop)
  })
}
