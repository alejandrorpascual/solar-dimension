import { expect, type Page } from '@playwright/test'
import { switchLanguage } from './header'
import { test } from './typical-home'

const plannerOf = (page: Page) => page.getByRole('group', { name: /^Your (roof|land)/ })
const countOf = (page: Page) => page.getByRole('textbox', { name: 'How many panels' })
const spaceOf = (page: Page) => page.getByRole('textbox', { name: 'Space you have' })
const aim = (page: Page, name: RegExp) => page.getByRole('group', { name: 'What sets the number of panels' }).getByRole('button', { name })

async function addPanels(page: Page) {
  await page.goto('/?step=3')
  await expect(async () => {
    await page.getByRole('button', { name: /^Yes, add panels/ }).click()
    await expect(spaceOf(page)).toBeVisible({ timeout: 1000 })
  }).toPass()
}

/** 1,000 acres of open land and a budget of 1,000,000 at 1 a watt. */
async function farm(page: Page) {
  await addPanels(page)
  await page.getByRole('combobox', { name: 'Unit', exact: true }).selectOption('acre')
  await spaceOf(page).fill('1,000')
  await page.getByRole('button', { name: 'Open land' }).click()
  await aim(page, /^Spend a budget/).click()
  await page.getByRole('textbox', { name: 'Budget' }).fill('1,000,000')
  await page.getByRole('textbox', { name: 'Price per watt' }).fill('1')
}

test('a fresh project is battery-only and the step can be skipped', async ({ page }) => {
  await page.goto('/?step=3')
  await expect(page.getByRole('heading', { name: 'Do you have space for panels?' })).toBeVisible()
  await expect(page.getByRole('button', { name: /^No, battery only/ })).toHaveAttribute('aria-pressed', 'true')
  await expect(plannerOf(page)).toHaveCount(0)
  await page.getByRole('button', { name: 'Build my kit' }).click()
  await expect(page.getByRole('heading', { name: 'Here is what it takes' })).toBeVisible()
  await expect(page.getByRole('rowheader', { name: /Solar panels/ })).toHaveCount(0)
})

test('the roof fills with the panels that refill the battery, taps override them, and the count survives a reload', async ({ page }) => {
  await addPanels(page)
  const planner = plannerOf(page)
  // Home: 48 V 200 Ah = 9.6 kWh bank, 8.9 kWh to refill its usable energy at 4.5 h → 5 panels; 40 m² holds 13, and 12 wire on as few controllers as 13 need.
  await expect(planner.getByRole('button')).toHaveCount(12)
  await expect(planner.getByRole('button', { pressed: true })).toHaveCount(5)
  await expect(countOf(page)).toHaveValue('5')
  await expect(aim(page, /^Refill the battery/)).toHaveAttribute('aria-pressed', 'true')

  await planner.getByRole('button', { name: 'Use 8 panels' }).last().click()
  await expect(planner.getByRole('button', { pressed: true })).toHaveCount(8)
  await expect(countOf(page)).toHaveValue('8')
  await expect(aim(page, /^Refill the battery/)).toHaveAttribute('aria-pressed', 'false')

  // The clamp is display-only: the tapped 8 is kept and returns once the roof fits it again.
  await spaceOf(page).fill('10')
  await expect(planner.getByRole('button')).toHaveCount(3)
  await expect(countOf(page)).toHaveValue('3')
  await spaceOf(page).fill('30')
  await expect(planner.getByRole('button')).toHaveCount(10)
  await expect(countOf(page)).toHaveValue('8')

  await aim(page, /^Refill the battery/).click()
  await expect(planner.getByRole('button', { pressed: true })).toHaveCount(5)
  await page.reload()
  await expect(planner.getByRole('button', { pressed: true })).toHaveCount(5)
  await expect(spaceOf(page)).toHaveValue('30')
})

test('the count can be stepped and typed, and only lands on counts that wire', async ({ page }) => {
  await addPanels(page)
  await page.getByRole('button', { name: 'More panels' }).click()
  await expect(countOf(page)).toHaveValue('6')
  await page.getByRole('button', { name: 'Fewer panels' }).click()
  await expect(countOf(page)).toHaveValue('5')
  await countOf(page).fill('500')
  await countOf(page).blur()
  await expect(countOf(page)).toHaveValue('12')
  await expect(page.getByRole('button', { name: 'More panels' })).toBeDisabled()
  await aim(page, /^Cover a day's use/).click()
  await expect(countOf(page)).toHaveValue('6')
})

test('a farm is a map to zoom into, sized by its budget, and the kit says it is past one', async ({ page }) => {
  await farm(page)
  await expect(countOf(page)).toHaveValue('1,815')
  await expect(page.getByText('1,815 panels at that price come to about 998,250.')).toBeVisible()
  await expect(page.getByText(/1,000 acres.*each square is 10 acres/)).toBeVisible()
  await expect(plannerOf(page)).toHaveCount(0)
  const zoom = page.getByRole('group', { name: 'Zoom' })
  await zoom.getByRole('button', { name: 'All panels' }).click()
  await expect(page.getByText('Soccer field, for size')).toBeVisible()
  await zoom.getByRole('button', { name: 'Up close' }).click()
  await expect(page.getByText(/^One panel is/)).toBeVisible()
  await expect(page.getByRole('note')).toContainText('This is bigger than a kit')
  await page.getByRole('button', { name: 'Build my kit' }).click()
  await expect(page.getByRole('status').filter({ hasText: 'This is bigger than a kit' })).toBeVisible()
  await expect(page.getByRole('rowheader', { name: /Solar panels/ })).toHaveCount(0)
})

for (const { width, isBeside } of [{ width: 390, isBeside: false }, { width: 768, isBeside: true }, { width: 1024, isBeside: true }, { width: 1440, isBeside: true }]) {
  test(`at ${width} px the map ${isBeside ? 'stands beside' : 'follows'} its controls, a farm on it stays inside the page, and the zoom covers no label`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    await farm(page)
    const controls = (await page.locator('.space').boundingBox())!
    const map = (await page.locator('.map__stage').boundingBox())!
    if (isBeside) {
      expect(map.x).toBeGreaterThan(controls.x + controls.width)
      expect(map.y).toBeCloseTo(controls.y, 0)
    } else expect(map.y).toBeGreaterThan(controls.y + controls.height)
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
    for (const level of ['All the space', 'All panels', 'Up close']) {
      await page.getByRole('button', { name: level }).click()
      const zoom = (await page.locator('.map__zoom').boundingBox())!
      for (const tag of await page.locator('.map__tag').all()) {
        const box = (await tag.boundingBox())!
        expect(box.x + box.width, level).toBeLessThanOrEqual(map.x + map.width)
        expect(box.x < zoom.x + zoom.width && zoom.x < box.x + box.width && box.y < zoom.y + zoom.height && zoom.y < box.y + box.height, `${level}: a label under the zoom`).toBe(false)
      }
    }
  })
}

test('a small roof shows fewer places and the kit warns about it', async ({ page }) => {
  await addPanels(page)
  await spaceOf(page).fill('10')
  await expect(plannerOf(page).getByRole('button')).toHaveCount(3)
  await page.getByRole('button', { name: 'Build my kit' }).click()
  await expect(page.getByRole('status').filter({ hasText: 'Your space holds' })).toContainText('Your space holds 3 panels')
})

test('sun hours change what refills the battery and leave a tapped count alone', async ({ page }) => {
  await addPanels(page)
  await plannerOf(page).getByRole('button', { name: 'Use 6 panels' }).click()
  await page.getByLabel('Hours of full sun a day').fill('3')
  await expect(countOf(page)).toHaveValue('6')
  await aim(page, /^Refill the battery/).click()
  await expect(countOf(page)).toHaveValue('8')
})

test('the kit lists the solar parts', async ({ page }) => {
  await addPanels(page)
  await page.getByRole('button', { name: 'Build my kit' }).click()
  await expect(page.getByRole('rowgroup').filter({ hasText: 'Solar side' })).toBeVisible()
  await expect(page.getByRole('row').filter({ has: page.getByRole('rowheader', { name: /Solar panels/ }) })).toContainText('× 5')
  await expect(page.getByRole('rowheader', { name: /Charge controller/ })).toBeVisible()
  await expect(page.getByText(/5 panels refill it on sunny days/)).toBeVisible()
})

test('the step reads in Spanish', async ({ page }) => {
  await page.goto('/?step=3')
  await switchLanguage(page, 'Español')
  await expect(page.getByRole('heading', { name: '¿Tienes espacio para paneles?' })).toBeVisible()
  await page.getByRole('button', { name: /^Sí, agregar paneles/ }).click()
  await expect(page.getByRole('button', { name: /^Recargar la batería/ })).toHaveAttribute('aria-pressed', 'true')
  await switchLanguage(page, 'English')
})
