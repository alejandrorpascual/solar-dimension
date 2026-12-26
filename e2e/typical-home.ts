import { test as base, type Page } from '@playwright/test'
import { EXAMPLE_QTY } from '../src/lib/store'

/**
 * For tests about a kit rather than about filling the list: the browser starts with one saved project that holds a
 * typical home's appliances. A first visit starts with none. Saved once per tab: a browser the test signs out of or
 * empties stays as the app leaves it.
 *
 * It is saved from the first page.goto on, after every init script the test added before it, so a project the test
 * saves itself is the one that stays.
 */
export async function startFromTypicalHome(page: Page): Promise<void> {
  const goto = page.goto.bind(page)
  let isSeeded = false
  page.goto = async (...args) => {
    if (!isSeeded) {
      isSeeded = true
      await page.addInitScript((qty) => {
        const key = 'solar-dimension.projects.v1'
        if (sessionStorage.getItem('typical-home')) return
        sessionStorage.setItem('typical-home', 'saved')
        if (localStorage.getItem(key)) return
        const lang = /(?:^|; )lang=(\w+)/.exec(document.cookie)?.[1] ?? navigator.language
        const name = lang.startsWith('es') ? 'Casa' : 'Home'
        const project = { id: 'p1', name, qty, custom: [], hours: 10, volts: 48, chemistry: 'lifepo4', batteryUnit: null, updatedAt: 1 }
        localStorage.setItem(key, JSON.stringify({ version: 1, projects: [project], currentId: 'p1' }))
      }, EXAMPLE_QTY)
    }
    return goto(...args)
  }
}

export const test = base.extend({
  page: async ({ page }, use) => {
    await startFromTypicalHome(page)
    await use(page)
  },
})
