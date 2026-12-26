import { expect } from '@playwright/test'
import { switchLanguage } from './header'
import { test } from './typical-home'

test('the kit is drawn at the end: battery and inverter with their sizes, and the panels once there are some', async ({ page }) => {
  await page.goto('/?step=4')
  const drawn = page.getByRole('list', { name: 'Your kit, drawn' }).getByRole('listitem')
  await expect(drawn).toHaveCount(2)
  await expect(drawn.nth(0)).toContainText(/kWh.*batter.*48\sV · 200\sAh/)
  await expect(drawn.nth(1)).toContainText(/kW.*Inverter/)

  await page.goto('/?step=3')
  await expect(async () => {
    await page.getByRole('button', { name: /^Yes, add panels/ }).click()
    await expect(page.getByRole('textbox', { name: 'How many panels' })).toHaveValue('5', { timeout: 1000 })
  }).toPass()
  await page.getByRole('button', { name: 'Build my kit' }).click()
  await expect(drawn).toHaveCount(3)
  await expect(drawn.nth(0)).toContainText(/Solar panels.*5 × 550\sW/)

  await switchLanguage(page, 'Español')
  await expect(page.getByRole('list', { name: 'Tu kit en dibujo' }).getByRole('listitem').nth(0)).toContainText('Paneles solares')
})

test('on a phone each size stands beside its drawing and nothing runs off the side', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 })
  await page.goto('/?step=4')
  const battery = page.getByRole('list', { name: 'Your kit, drawn' }).getByRole('listitem').first()
  const art = await battery.locator('svg').boundingBox()
  const total = await battery.getByText(/kWh$/).first().boundingBox()
  expect(total!.x).toBeGreaterThanOrEqual(art!.x + art!.width)
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0)
})
