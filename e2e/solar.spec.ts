import { expect, test } from '@playwright/test'
import { switchLanguage } from './header'

test('a fresh project is battery-only and the step can be skipped', async ({ page }) => {
  await page.goto('/?step=3')
  await expect(page.getByRole('heading', { name: 'Do you have roof space for panels?' })).toBeVisible()
  await expect(page.getByRole('button', { name: /^No, battery only/ })).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByRole('group', { name: /^Your roof/ })).toHaveCount(0)
  await page.getByRole('button', { name: 'Build my kit' }).click()
  await expect(page.getByRole('heading', { name: 'Here is what it takes' })).toBeVisible()
  await expect(page.getByRole('rowheader', { name: /Solar panels/ })).toHaveCount(0)
})

test('the roof area fills the planner with the recommended panels, taps override it, and it survives a reload', async ({ page }) => {
  await page.goto('/?step=3')
  await page.getByRole('button', { name: /^Yes, add panels/ }).click()
  const planner = page.getByRole('group', { name: /^Your roof/ })
  // Home: 48 V 200 Ah = 9.6 kWh bank, 8.9 kWh to refill its usable energy at 4.5 h → 5 panels; 40 m² holds 13, and 12 wire on as few controllers as 13 need: the roof line names the 12.
  await expect(planner.getByRole('button')).toHaveCount(12)
  await expect(page.getByText('Fits 12 panels with walkways.')).toBeVisible()
  await expect(planner.getByRole('button', { pressed: true })).toHaveCount(5)
  await expect(page.getByText('Recommended · refills the battery in a day')).toBeVisible()
  await expect(page.getByText(/^5 panels · 2\.8 kW$/)).toBeVisible()

  await planner.getByRole('button', { name: 'Use 8 panels' }).last().click()
  await expect(planner.getByRole('button', { pressed: true })).toHaveCount(8)
  await expect(page.getByRole('button', { name: 'Back to recommended · 5' })).toBeVisible()
  await planner.getByRole('button', { name: 'Use 2 panels' }).click()
  await expect(planner.getByRole('button', { pressed: true })).toHaveCount(2)

  // Grow the tapped count back above what a small roof fits, then shrink the roof to exercise the clamp.
  await planner.getByRole('button', { name: 'Use 8 panels' }).last().click()
  await expect(planner.getByRole('button', { pressed: true })).toHaveCount(8)
  const less = page.getByRole('button', { name: 'Five square metres less' })
  const more = page.getByRole('button', { name: 'Five square metres more' })
  for (let i = 0; i < 6; i++) await less.click()
  await expect(page.getByText('10 m²')).toBeVisible()
  await expect(planner.getByRole('button')).toHaveCount(3)
  await expect(planner.getByRole('button', { pressed: true })).toHaveCount(3)
  await expect(page.getByText('Recommended · as many as the roof fits')).toBeVisible()
  await expect(page.getByRole('button', { name: /^Back to recommended/ })).toHaveCount(0)
  for (let i = 0; i < 4; i++) await more.click()
  await expect(planner.getByRole('button')).toHaveCount(10)
  // The clamp is display-only: the tapped 8 is kept and returns once the roof fits it again.
  await expect(planner.getByRole('button', { pressed: true })).toHaveCount(8)
  await expect(page.getByRole('button', { name: 'Back to recommended · 5' })).toBeVisible()
  await page.getByRole('button', { name: 'Back to recommended · 5' }).click()
  await expect(planner.getByRole('button', { pressed: true })).toHaveCount(5)

  await page.reload()
  await expect(planner.getByRole('button', { pressed: true })).toHaveCount(5)
  await expect(page.getByText('30 m²')).toBeVisible()
})

for (const { width, isBeside } of [{ width: 390, isBeside: false }, { width: 768, isBeside: true }, { width: 1024, isBeside: false }, { width: 1100, isBeside: true }, { width: 1180, isBeside: true }]) {
  test(`at ${width} px the clear day ${isBeside ? 'stands beside the roof' : 'follows the roof'}`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    await page.goto('/?step=3')
    await page.getByRole('button', { name: /^Yes, add panels/ }).click()
    const roof = (await page.getByRole('group', { name: /^Your roof/ }).boundingBox())!
    const day = (await page.locator('.clear').boundingBox())!
    if (isBeside) {
      expect(day.x).toBeGreaterThan(roof.x + roof.width)
      expect(day.y).toBeLessThan(roof.y)
    } else expect(day.y).toBeGreaterThan(roof.y + roof.height)
  })
}

test('a small roof shows fewer tiles and the kit warns about it', async ({ page }) => {
  await page.goto('/?step=3')
  await page.getByRole('button', { name: /^Yes, add panels/ }).click()
  const less = page.getByRole('button', { name: 'Five square metres less' })
  for (let i = 0; i < 6; i++) await less.click()
  await expect(page.getByText('10 m²')).toBeVisible()
  await expect(page.getByRole('group', { name: /^Your roof/ }).getByRole('button')).toHaveCount(3)
  await page.getByRole('button', { name: 'Build my kit' }).click()
  await expect(page.getByRole('status').filter({ hasText: 'Your roof holds' })).toContainText('Your roof holds 3 panels')
})

test('sun hours change the recommendation and the clear day figures', async ({ page }) => {
  await page.goto('/?step=3')
  await page.getByRole('button', { name: /^Yes, add panels/ }).click()
  const planner = page.getByRole('group', { name: /^Your roof/ })
  await planner.getByRole('button', { name: 'Use 6 panels' }).click()
  await expect(planner.getByRole('button', { pressed: true })).toHaveCount(6)
  await page.getByLabel('Hours of full sun a day').fill('3')
  await expect(planner.getByRole('button', { pressed: true })).toHaveCount(6)
  await expect(page.getByRole('button', { name: 'Back to recommended · 8' })).toBeVisible()
  await page.getByRole('button', { name: 'Back to recommended · 8' }).click()
  await expect(planner.getByRole('button', { pressed: true })).toHaveCount(8)
  await expect(page.getByText(/^8 panels · 4\.4 kW$/)).toBeVisible()
  await expect(page.getByText('Recommended · refills the battery in a day')).toBeVisible()
})

test('the kit lists the solar parts', async ({ page }) => {
  await page.goto('/?step=3')
  await page.getByRole('button', { name: /^Yes, add panels/ }).click()
  await page.getByRole('button', { name: 'Build my kit' }).click()
  await expect(page.getByRole('rowgroup').filter({ hasText: 'Solar side' })).toBeVisible()
  await expect(page.getByRole('row').filter({ has: page.getByRole('rowheader', { name: /Solar panels/ }) })).toContainText('× 5')
  await expect(page.getByRole('rowheader', { name: /Charge controller/ })).toBeVisible()
  await expect(page.getByText(/5 panels on the roof refill it on sunny days/)).toBeVisible()
})

test('the step reads in Spanish', async ({ page }) => {
  await page.goto('/?step=3')
  await switchLanguage(page, 'Español')
  await expect(page.getByRole('heading', { name: '¿Tienes espacio en el techo para paneles?' })).toBeVisible()
  await page.getByRole('button', { name: /^Sí, agregar paneles/ }).click()
  await expect(page.getByText('Recomendado · recarga la batería en un día')).toBeVisible()
  await switchLanguage(page, 'English')
})
