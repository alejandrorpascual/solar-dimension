import { expect, test as firstVisit } from '@playwright/test'
import { PHONE } from './phone'
import { acceptNewProjectName, addAppliance, hideProjects, openCustomForm, pickRoom, RETRY_AFTER_MS, showDownload, startNewProject } from './projects'
import { test } from './typical-home'

const WIDE = { width: 1440, height: 900 }
const PHONE_SCREEN = { width: 390, height: 844 }
/** The most the quick edit may sit away from the buttons that open it. */
const PANEL_GAP_MAX_PX = 40

const KEPT_NOTE = 'Kept in this browser. Come back any time.'

firstVisit('a first visit starts with an empty list, and what is picked is there on the next one', PHONE, async ({ page }) => {
  await page.goto('/')
  await expect(page.locator('.list__empty')).toHaveText('Nothing on your list yet')
  await expect(page.locator('.card')).toHaveCount(0)
  await expect(page.locator('.hentry--calls')).toBeVisible()
  // Nothing chosen: nothing to start over, and nowhere to go on to.
  await expect(page.getByRole('button', { name: 'Start over' })).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Next: backup hours' })).toBeDisabled()
  await addAppliance(page, 'Chest freezer')
  await expect(page.locator('.hentry--calls')).toHaveCount(0)
  await expect(page.getByText(KEPT_NOTE)).toBeVisible()
  await page.reload()
  await expect(page.getByLabel('Quantity of Chest freezer')).toHaveValue('1')
})

test('Start over empties the whole project, not only its list, and Undo brings all of it back', PHONE, async ({ page }) => {
  await page.goto('/?step=2')
  const day = page.getByRole('button', { name: '24 h', exact: true })
  await expect(async () => {
    await day.click({ timeout: RETRY_AFTER_MS })
    await expect(day).toHaveAttribute('aria-pressed', 'true', { timeout: RETRY_AFTER_MS })
  }).toPass()
  const saved = () => page.evaluate(() => {
    const { qty, hours } = JSON.parse(localStorage.getItem('solar-dimension.projects.v1') ?? '{}').projects[0]
    return { appliances: Object.keys(qty).length, hours }
  })
  await expect.poll(saved).toEqual({ appliances: 6, hours: 24 })
  await page.goto('/')
  const startOver = page.getByRole('button', { name: 'Start over' })
  const undo = page.getByRole('button', { name: 'Undo' })
  await expect(async () => {
    await startOver.click({ timeout: RETRY_AFTER_MS })
    await expect(undo).toBeVisible({ timeout: RETRY_AFTER_MS })
  }).toPass()
  await expect(page.locator('.list__empty')).toBeVisible()
  await expect.poll(saved).toEqual({ appliances: 0, hours: 10 })
  // The button turns itself off and keeps the focus a disabled one would drop.
  await expect(startOver).toHaveAttribute('aria-disabled', 'true')
  await expect(startOver).toBeFocused()
  await undo.click()
  await expect.poll(saved).toEqual({ appliances: 6, hours: 24 })
  await expect(startOver).toBeFocused()
})

/** What iPhone Safari leaves of a 390 x 844 screen with its bars showing. */
const SAFARI_SCREEN = { width: 390, height: 664 }
for (const lang of ['en', 'es']) {
  test(`step 1 opens on a phone with the list's heading and its first appliance whole above the bar, in ${lang}`, async ({ page, context, baseURL }) => {
    await page.setViewportSize(SAFARI_SCREEN)
    await context.addCookies([{ name: 'lang', value: lang, url: baseURL! }])
    await page.goto('/')
    await page.evaluate(() => document.fonts.ready)
    const bar = (await page.locator('footer.footer').boundingBox())!
    await expect(page.locator('.list__title')).toBeInViewport()
    const row = (await page.locator('.card').first().boundingBox())!
    expect(row.y + row.height).toBeLessThanOrEqual(bar.y)
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(SAFARI_SCREEN.width)
  })
}

for (const { width, hasRooms } of [{ width: 768, hasRooms: true }, { width: 1024, hasRooms: false }]) {
  test(`at ${width} px step 1 keeps the note and Start over on one line, and the rooms start level with the search`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    await page.goto('/')
    const [note, clear] = [(await page.getByText(KEPT_NOTE).boundingBox())!, (await page.getByRole('button', { name: 'Start over' }).boundingBox())!]
    expect(note.y).toBeGreaterThanOrEqual(clear.y)
    // Close to, not equal: a browser can report the same height as 44 and as 44.00003.
    expect((await page.locator('.listnote').boundingBox())!.height).toBeCloseTo(clear.height, 1)
    const search = (await page.getByRole('searchbox').first().boundingBox())!
    const room = page.locator('.rooms .room').first()
    if (hasRooms) expect((await room.boundingBox())!.y).toBeCloseTo(search.y, 1)
    else await expect(room).toBeHidden()
  })
}

test('searching air finds the air conditioners and not the hair dryer', async ({ page }) => {
  await page.goto('/')
  const search = page.getByLabel('Search appliances')
  await expect(async () => {
    await search.fill('air')
    await expect(page.getByText('2 ton AC · conventional')).toBeVisible({ timeout: RETRY_AFTER_MS })
  }).toPass()
  await expect(page.getByText('Hair dryer')).toHaveCount(0)
  await search.fill('air conditioner')
  await expect(page.getByText('2 ton AC · conventional')).toBeVisible()
})

test('step 1 opens on your list, and a row taken off stays until another room is opened', PHONE, async ({ page }) => {
  await page.goto('/')
  await expect(page.locator('.card--on')).toHaveCount(6)
  await expect(async () => {
    await page.getByRole('button', { name: 'Remove one Refrigerator' }).click({ timeout: RETRY_AFTER_MS })
    await expect(page.getByRole('button', { name: 'Add Refrigerator' })).toBeVisible({ timeout: RETRY_AFTER_MS })
  }).toPass()
  await expect(page.locator('.card')).toHaveCount(6)
  await expect(page.locator('.card--on')).toHaveCount(5)
  await pickRoom(page, 'Kitchen')
  await pickRoom(page, 'Your list')
  await expect(page.locator('.card')).toHaveCount(5)
})

test('a saved list opens with its own rows and none of the example\'s, and a row taken off stays until another room opens', async ({ page }) => {
  await page.addInitScript(() => {
    const key = 'solar-dimension.projects.v1'
    if (localStorage.getItem(key)) return
    const project = { id: 'p1', name: 'Garita', qty: { router: 1, well: 1 }, custom: [], hours: 8, volts: 48, chemistry: 'lifepo4', batteryUnit: null, updatedAt: 1 }
    localStorage.setItem(key, JSON.stringify({ version: 1, projects: [project], currentId: 'p1' }))
  })
  await page.goto('/')
  await expect(page.getByRole('button', { name: 'Garita. Projects · 1' })).toBeVisible()
  await expect(page.locator('.card')).toHaveCount(2)
  await page.getByRole('button', { name: /^Remove (one )?Wi-Fi router/ }).click()
  await expect(page.getByRole('button', { name: 'Add Wi-Fi router + modem' })).toBeVisible()
  await expect(page.locator('.card')).toHaveCount(2)
  await pickRoom(page, 'Kitchen')
  await pickRoom(page, 'Your list')
  await expect(page.locator('.card')).toHaveCount(1)
})

test('a new project opens on the appliances step with no appliances, and Next says why it is off', PHONE, async ({ page }) => {
  await page.goto('/?step=4')
  const field = await startNewProject(page)
  await expect(field).toBeFocused()
  await field.fill('Cabin')
  await acceptNewProjectName(page)
  await expect(page).toHaveURL(/step=1/)
  await hideProjects(page)
  await expect(page.getByRole('heading', { name: 'Which things need to stay on?' })).toBeVisible()
  await expect(page.locator('.list__empty')).toHaveText('Nothing on your list yet')
  await expect(page.locator('.card--on')).toHaveCount(0)
  const next = page.getByRole('button', { name: 'Next: backup hours' })
  await expect(next).toBeDisabled()
  await expect(next).toHaveAttribute('title', 'Add at least one appliance first')
  await expect(page.getByText('No load yet').filter({ visible: true })).toBeVisible()
})

test('All appliances from the kit comes back with the list still open', PHONE, async ({ page }) => {
  await page.goto('/?step=4')
  await expect(async () => {
    await page.getByRole('button', { name: 'Change appliances' }).click()
    await page.getByRole('button', { name: 'All appliances' }).click({ timeout: RETRY_AFTER_MS })
  }).toPass()
  await page.getByRole('button', { name: 'Back to your kit' }).click()
  await expect(page.getByRole('heading', { name: 'Here is what it takes' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'All appliances' })).toBeVisible()
})

test('advice to change the voltage opens it on step 2, in view and focused, and the main action goes back to the kit', PHONE, async ({ page }) => {
  // A 240 V water heater on a 12 V bank: the checks and notes say to raise the voltage.
  await page.addInitScript(() => {
    const key = 'solar-dimension.projects.v1'
    if (localStorage.getItem(key)) return
    const project = { id: 'p1', name: 'Garita', qty: { fridge: 1, wheater: 1 }, custom: [], hours: 8, volts: 12, chemistry: 'lifepo4', batteryUnit: null, updatedAt: 1 }
    localStorage.setItem(key, JSON.stringify({ version: 1, projects: [project], currentId: 'p1' }))
  })
  await page.goto('/?step=4')
  const change = page.getByRole('button', { name: 'Change the battery voltage' })
  // It closes the checks that ask for it, before the notes.
  expect((await change.boundingBox())!.y).toBeLessThan((await page.getByRole('heading', { name: 'Notes', exact: true }).boundingBox())!.y)
  const picked = page.getByRole('group', { name: 'Battery voltage' }).getByRole('button', { name: /^12 V/ })
  await expect(async () => {
    if (await change.isVisible()) await change.click({ timeout: RETRY_AFTER_MS })
    await expect(picked).toBeFocused({ timeout: RETRY_AFTER_MS })
  }).toPass()
  await expect(picked).toBeInViewport({ ratio: 1 })
  await page.getByRole('group', { name: 'Battery voltage' }).getByRole('button', { name: /^48 V/ }).click()
  await page.getByRole('button', { name: 'Back to your kit' }).click()
  await expect(page.getByRole('heading', { name: 'Here is what it takes' })).toBeVisible()
  // At the highest voltage nothing is left to raise, so the way there goes with the advice.
  await expect(change).toHaveCount(0)
})

test('an empty kit says so once, and its main action adds appliances instead of Download', PHONE, async ({ page }) => {
  await page.addInitScript(() => {
    const key = 'solar-dimension.projects.v1'
    if (localStorage.getItem(key)) return
    const project = { id: 'p1', name: 'Garita', qty: {}, custom: [], hours: 8, volts: 48, chemistry: 'lifepo4', batteryUnit: null, updatedAt: 1 }
    localStorage.setItem(key, JSON.stringify({ version: 1, projects: [project], currentId: 'p1' }))
  })
  await page.goto('/?step=4')
  const actions = page.locator('.actions').filter({ visible: true })
  await expect(page.getByText('Garita has nothing selected yet.')).toBeVisible()
  await expect(actions.getByRole('button', { name: 'Download the kit' })).toHaveCount(0)
  await expect(async () => {
    await actions.getByRole('button', { name: 'Add appliances' }).click({ timeout: RETRY_AFTER_MS })
    await expect(page.getByRole('heading', { name: 'Which things need to stay on?' })).toBeVisible({ timeout: RETRY_AFTER_MS })
  }).toPass()
})

test('on a phone at least one whole added card shows above the footer on the first screen', PHONE, async ({ page }) => {
  await page.setViewportSize(PHONE_SCREEN)
  await page.goto('/')
  const card = await page.locator('.card--on').first().boundingBox()
  const footer = await page.locator('footer.footer').boundingBox()
  expect(card!.y + card!.height).toBeLessThanOrEqual(footer!.y)
})

for (const viewport of [WIDE, { width: 1100, height: 800 }]) {
  test(`at ${viewport.width} px Next stays on screen from the top of a long step`, async ({ page }) => {
    await page.setViewportSize(viewport)
    await page.goto('/')
    await expect(page.getByRole('button', { name: 'Next: backup hours' })).toBeInViewport({ ratio: 1 })
  })
}

test('Add moves focus to the card\'s +, and taking the last one off moves it back to Add', async ({ page }) => {
  await page.goto('/')
  await pickRoom(page, 'Kitchen')
  const add = page.getByRole('button', { name: 'Add Chest freezer' })
  await expect(async () => {
    await add.click({ timeout: RETRY_AFTER_MS })
    await expect(page.getByRole('button', { name: 'Remove one Chest freezer' })).toBeVisible({ timeout: RETRY_AFTER_MS })
  }).toPass()
  await expect(add).toBeFocused()
  await page.getByRole('button', { name: 'Remove one Chest freezer' }).click()
  await expect(add).toBeFocused()
  await expect(add).toHaveText('Add')
})

for (const viewport of [WIDE, { width: 1100, height: 800 }]) {
  test(`at ${viewport.width} px a second click where Add was adds a second one`, async ({ page }) => {
    await page.setViewportSize(viewport)
    await page.goto('/')
    await pickRoom(page, 'Kitchen')
    const add = page.locator('.card', { hasText: 'Chest freezer' }).getByRole('button', { name: 'Add Chest freezer' })
    await add.scrollIntoViewIfNeeded()
    const box = await add.boundingBox()
    if (!box) throw new Error('the Chest freezer card has no Add button on screen')
    const [x, y] = [box.x + box.width / 2, box.y + box.height / 2]
    const count = page.getByLabel('Quantity of Chest freezer')
    await expect(async () => {
      await page.mouse.click(x, y)
      await expect(count).toBeVisible({ timeout: RETRY_AFTER_MS })
    }).toPass()
    await page.mouse.click(x, y)
    await expect(count).toHaveValue('2')
  })
}

test('the kit\'s appliance search names one already on the list and takes focus to its count', async ({ page }) => {
  await page.goto('/?step=4')
  await expect(async () => {
    await page.getByRole('button', { name: 'Change appliances' }).click({ timeout: RETRY_AFTER_MS })
    await expect(page.locator('.qedit__panel')).toBeVisible({ timeout: RETRY_AFTER_MS })
  }).toPass()
  const search = page.getByLabel('Add an appliance')
  await search.fill('refrigerator')
  await expect(page.getByText('Nothing matches.', { exact: false })).toHaveCount(0)
  await page.getByRole('button', { name: 'Refrigerator is already on your list' }).click()
  await expect(page.locator('.qedit__panel').getByLabel('Quantity of Refrigerator')).toBeFocused()
  await search.fill('zzzz')
  await expect(page.getByText('Nothing matches. Find it under All appliances, or add your own there.')).toBeVisible()
})

test('after a custom appliance is added, focus lands on the emptied Name field above the bar', async ({ page }) => {
  await page.setViewportSize(PHONE_SCREEN)
  await page.goto('/')
  await openCustomForm(page)
  const form = page.locator('.custom')
  const name = form.getByLabel('Name')
  await name.fill('Pond pump')
  await form.getByLabel('Running W').fill('400')
  await expect(async () => {
    await form.getByRole('button', { name: 'Add appliance' }).click({ timeout: RETRY_AFTER_MS })
    await expect(page.locator('.card', { hasText: 'Pond pump' })).toBeVisible({ timeout: RETRY_AFTER_MS })
  }).toPass()
  await expect(name).toBeFocused()
  await expect(name).toHaveValue('')
  await expect.poll(async () => {
    const [field, footer] = [await name.boundingBox(), await page.locator('footer.footer').boundingBox()]
    return field && footer ? footer.y - (field.y + field.height) : -1
  }).toBeGreaterThanOrEqual(0)
})

for (const viewport of [WIDE, PHONE_SCREEN]) {
  test(`at ${viewport.width} px the quick edit opens right under its button, and + changes a runtime that is on screen`, async ({ page }) => {
    await page.setViewportSize(viewport)
    await page.goto('/?step=4')
    // The rail's meter beside the page, or the bar at the foot of a narrower screen.
    const runtime = page.locator(viewport === WIDE ? '.krail--side .rtf__n' : 'footer.footer .rtf__n').first()
    const before = await runtime.innerText()
    await expect(async () => {
      await page.getByRole('button', { name: 'Change appliances' }).click({ timeout: RETRY_AFTER_MS })
      await expect(page.locator('.qedit__panel')).toBeVisible({ timeout: RETRY_AFTER_MS })
    }).toPass()
    const toggle = await page.getByRole('button', { name: 'Change appliances' }).boundingBox()
    const bar = await page.locator('.qedit__bar').boundingBox()
    const panel = await page.locator('.qedit__panel').boundingBox()
    expect(toggle!.y).toBeLessThan(panel!.y)
    expect(panel!.y - (bar!.y + bar!.height)).toBeLessThanOrEqual(PANEL_GAP_MAX_PX)
    await page.locator('.qedit__panel').getByRole('button', { name: 'Add Refrigerator' }).click()
    await expect(runtime).not.toHaveText(before)
    await expect(runtime).toBeInViewport()
  })
}

for (const lang of ['en', 'es'] as const) {
  test(`the first quick edit shows Undo without moving anything, so a second press in the same place counts (${lang})`, PHONE, async ({ page, context, baseURL }) => {
    await context.addCookies([{ name: 'lang', value: lang, url: baseURL! }])
    await page.goto('/?step=4')
    const undo = page.getByRole('button', { name: lang === 'en' ? 'Undo' : 'Deshacer' })
    const panel = page.locator('.qedit__panel')
    await expect(async () => {
      await page.locator('.qedit__toggle').click({ timeout: RETRY_AFTER_MS })
      await expect(panel).toBeVisible({ timeout: RETRY_AFTER_MS })
    }).toPass()
    const row = panel.locator('.qedit__row').first()
    const plus = row.locator('.qstep .st').last()
    await plus.scrollIntoViewIfNeeded()
    // The panel scrolls itself into view when it opens: wait until it rests.
    let last = -1
    await expect.poll(async () => { const { y } = (await plus.boundingBox())!; const isStill = y === last; last = y; return isStill }).toBe(true)
    const box = (await plus.boundingBox())!
    const count = row.locator('.stepper-qty__n')
    const before = Number(await count.inputValue())
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2)
    await expect(undo).toBeVisible()
    expect((await plus.boundingBox())!.y).toBe(box.y)
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2)
    await expect(count).toHaveValue(String(before + 2))
    // With the list closed the kit's figures are what follows the bar.
    await undo.click()
    await page.locator('.qedit__toggle').click()
    await expect(panel).toBeHidden()
    const rail = page.locator('.krail').filter({ visible: true })
    const railTop = (await rail.boundingBox())!.y
    await page.locator('.qedit__hour').last().click()
    await expect(undo).toBeVisible()
    expect((await rail.boundingBox())!.y).toBe(railTop)
  })
}

test('the download action shows on arrival, and Include opens to its boxes', PHONE, async ({ page }) => {
  await page.goto('/?step=4')
  await showDownload(page)
  await expect(page.getByRole('button', { name: 'Download PDF' }).filter({ visible: true })).toBeInViewport({ ratio: 1 })
  const include = page.locator('.dl__include').filter({ visible: true })
  await expect(include.getByRole('checkbox', { name: 'Parts list' })).toBeHidden()
  await expect(include.locator('summary')).toContainText('6 of 6')
  await include.locator('summary').click()
  await include.getByRole('checkbox', { name: 'Parts list' }).uncheck()
  await expect(include.locator('summary')).toContainText('5 of 6')
})

test('step 2 asks for the hours first, with the battery settings a press away and their values on the line', async ({ page }) => {
  await page.goto('/?step=2')
  const settings = page.locator('summary', { hasText: 'Battery and motors' })
  await expect(settings).toContainText('48 V · LiFePO₄ lithium')
  await expect(page.getByRole('button', { name: /^12 V/ })).toBeHidden()
  await settings.click()
  await expect(page.getByRole('button', { name: /^12 V/ })).toBeVisible()
})
