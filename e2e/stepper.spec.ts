import { expect, type Locator, type Page } from '@playwright/test'
import { EXAMPLE_QTY } from '../src/lib/store'
import { switchLanguage } from './header'
import { PHONE } from './phone'
import { hideProjects, openProjectCard, renameOpenProject, showProjects } from './projects'
import { test } from './typical-home'

type Language = 'English' | 'Español'
interface Box { x: number; y: number; width: number; height: number }

const STEP_NAMES: Record<Language, readonly string[]> = {
  English: ['Step 1: Appliances', 'Step 2: Backup hours', 'Step 3: Solar panels', 'Step 4: Your kit'],
  Español: ['Paso 1: Electrodomésticos', 'Paso 2: Horas de respaldo', 'Paso 3: Paneles solares', 'Paso 4: Tu kit'],
}
/** The stepper's navigation landmark, named in the page language. */
const STEPPER_NAME: Record<Language, string> = { English: 'Steps', Español: 'Pasos' }
const LOCK_TEXT: Record<Language, string> = { English: 'Add at least one appliance first', Español: 'Agrega al menos un aparato primero' }
const LANGUAGES: readonly Language[] = ['English', 'Español']
/** The header is the same on every step; step 2 has nothing wide of its own, so sideways scroll there is the header's. */
const HEADER_PAGE = '/?step=2'
const NARROWEST = 320
const WIDEST = 1920
/**
 * Finer than the 24px gap around the labelled stepper. A step must stick out of the stepper by more than that gap to
 * touch a neighbour, and it sticks out one pixel less for each pixel the header gains, so a sample always lands
 * where it still sticks out.
 */
const SWEEP_STEP = 16
/** Both sides of where the rail stands beside the page. */
const LAYOUT_SWITCHES = [1023, 1024]
/**
 * The tightest fits: the step you are on gets its label at 640px of the screen, every step at 680px of the header's own
 * width in English and 780px in Spanish, and the header turns into one row at 1200px of it (the rules in shell.css); the
 * page keeps 24px clear on each side of it.
 */
const HEADER_SWITCHES = [639, 640, 727, 728, 827, 828, 1247, 1248]
/** The widths the review named. */
const REVIEWED_WIDTHS = [1024, 1280, 1440, 1600, 1700, 1920]
/** Every width the header is measured at, from a small phone to a wide desktop, each once. */
const HEADER_WIDTHS = [...new Set([
  ...Array.from({ length: Math.floor((WIDEST - NARROWEST) / SWEEP_STEP) + 1 }, (_, i) => NARROWEST + i * SWEEP_STEP),
  ...LAYOUT_SWITCHES, ...HEADER_SWITCHES, ...REVIEWED_WIDTHS,
])]
const SWEEP_HEIGHT = 900
/** Boxes come back in fractions of a pixel; less than this is rounding, not overflow. */
const SUBPIXEL = 0.5
/** Narrower than the one-row header: the steps keep a row of their own under the brand. */
const TWO_ROW_WIDTH = 1100
/** As long as a project name can be, so it cannot fit beside the button on a phone. */
const LONG_NAME = 'Grandmother’s beach house, upstairs flat and the garage shed'
/** How many units a first visit's project starts with: the example list's 6 appliances, with two phone chargers among them. */
const STARTING_APPLIANCES = Object.values(EXAMPLE_QTY).reduce((sum, qty) => sum + qty, 0)

/** Web fonts swap in late on a cold browser and change every width in the header; measure after they settle. */
const fontsReady = (page: Page) => page.evaluate(() => document.fonts.ready.then(() => undefined))

const stepButtons = (page: Page, language: Language = 'English'): Locator[] =>
  STEP_NAMES[language].map((name) => page.getByRole('button', { name, exact: true }))

/** Takes every appliance out of a first visit's Home project with the cards' own "Remove one …" buttons, on step 1. */
async function removeEveryAppliance(page: Page): Promise<void> {
  const removeOne = page.getByRole('button', { name: /^Remove one / })
  // The list's own line counts appliances and names the units when they differ: "5 appliances (6 units)", else "6 appliances".
  const unitCount = (units: number) => page.locator('.list__sum').filter({ hasText: new RegExp(`^(?:\\d+ appliances \\(${units} units\\)|${units} appliances) ·`) })
  // A click that lands before the page hydrates does nothing; retry until the first removal shows, and only that one.
  await expect(async () => {
    if (await unitCount(STARTING_APPLIANCES).isVisible()) await removeOne.first().click({ timeout: 1000 })
    await expect(unitCount(STARTING_APPLIANCES - 1)).toBeVisible({ timeout: 1000 })
  }).toPass()
  // Hydrated from here on, so each click takes one unit off: exactly as many clicks as there are units left.
  for (let left = STARTING_APPLIANCES - 1; left > 0; left--) await removeOne.first().click()
  // Empty, the rail or the bar says why Next is off instead of counting zeros.
  await expect(page.getByText(/^Add (an|at least one) appliance first/).filter({ visible: true })).toBeVisible()
  await expect(removeOne).toHaveCount(0)
}

/**
 * Opens the page the header is measured on, in `language`, with its fonts loaded. Until the page hydrates the
 * language button opens no menu and `switchLanguage` would wait on one that never comes, so the button is tried
 * until it answers.
 */
async function openHeaderIn(page: Page, language: Language): Promise<void> {
  await page.goto(HEADER_PAGE)
  const trigger = page.getByRole('button', { name: /^(Language|Idioma): / })
  const menu = page.getByRole('menu')
  await expect(async () => {
    if (!(await menu.isVisible())) await trigger.click({ timeout: 1000 })
    await expect(menu).toBeVisible({ timeout: 1000 })
  }).toPass()
  // A closing menu stays in the page for the length of its exit animation: wait it out before using the button
  // again, and before measuring, where it would count as overflow.
  await page.keyboard.press('Escape')
  await expect(menu).toHaveCount(0)
  await switchLanguage(page, language)
  await expect(stepButtons(page, language)[0]).toBeVisible()
  await expect(menu).toHaveCount(0)
  await fontsReady(page)
}

async function boxOf(target: Locator): Promise<Box> {
  const box = await target.boundingBox()
  if (!box) throw new Error(`not on screen: ${target}`)
  return box
}

const intersects = (a: Box, b: Box) => a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height
const sharesRow = (a: Box, b: Box) => a.y < b.y + b.height && b.y < a.y + a.height

const right = (box: Box) => box.x + box.width
const isInside = (inner: Box, outer: Box) => inner.x >= outer.x - SUBPIXEL && right(inner) <= right(outer) + SUBPIXEL

async function neighbourBoxes(page: Page): Promise<[string, Box][]> {
  const header = page.locator('header')
  const neighbours = {
    brand: header.getByText('Solar Dimension', { exact: true }),
    language: header.getByRole('button', { name: /^(Language|Idioma): / }),
    account: header.getByRole('link', { name: /^(Sign in|Iniciar sesión)$/ }),
    project: header.getByRole('button', { name: /(Projects|Proyectos) · \d+$/ }),
  }
  return Promise.all(Object.entries(neighbours).map(async ([name, target]) => [name, await boxOf(target)]))
}

/**
 * The stepper touches neither the brand, the language button nor the account control, no step sticks out of the
 * stepper's own box (where it would slide under a neighbour while the box itself stays clear), and the page does
 * not scroll sideways.
 */
async function expectHeaderFits(page: Page, language: Language, where: string): Promise<void> {
  // Measure each element once per width. Report all collisions together so a sweep doesn't trace thousands of expects.
  const [stepper, steps, neighbours, overflow] = await Promise.all([
    boxOf(page.getByRole('navigation', { name: STEPPER_NAME[language] })),
    Promise.all(stepButtons(page, language).map(boxOf)),
    neighbourBoxes(page),
    page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth),
  ])
  const problems: string[] = []
  for (const [i, [name, box]] of neighbours.entries()) {
    if ([stepper, ...steps].some((part) => intersects(part, box))) problems.push(`the stepper overlaps the ${name}`)
    for (const [other, otherBox] of neighbours.slice(i + 1)) {
      if (intersects(box, otherBox)) problems.push(`the ${name} overlaps the ${other}`)
    }
  }
  for (const [i, step] of steps.entries()) {
    if (!isInside(step, stepper)) problems.push(`step ${i + 1} sticks out of the stepper`)
  }
  if (overflow > 0) problems.push(`the page scrolls sideways by ${overflow}px`)
  expect(problems, where).toEqual([])
}

test('an empty project locks steps 2 to 4 until an appliance is added', async ({ page }) => {
  await page.goto('/')
  await removeEveryAppliance(page)
  const [first, ...later] = stepButtons(page)
  await expect(first).toBeEnabled()
  for (const step of later) {
    await expect(step).toBeDisabled()
    await expect(step).toHaveAttribute('title', LOCK_TEXT.English)
  }
  await page.getByRole('button', { name: 'Add Refrigerator' }).click()
  for (const step of stepButtons(page)) {
    await expect(step).toBeEnabled()
    await expect(step).not.toHaveAttribute('title')
  }
})

test('the step an empty project is on is drawn as the current one, never as locked', async ({ page }) => {
  await page.goto('/')
  await removeEveryAppliance(page)
  const steps = stepButtons(page)
  // Next agrees with the stepper: off and saying why. An old link can still land on a later step.
  const next = page.getByRole('button', { name: 'Next: backup hours' })
  await expect(next).toBeDisabled()
  await expect(next).toHaveAttribute('title', LOCK_TEXT.English)
  for (const i of [0, 1, 2]) {
    await page.goto(`/?step=${i + 2}`)
    const current = steps[i + 1]
    await expect(current).toHaveAttribute('aria-current', 'step')
    await expect(current).toBeEnabled()
    await expect(current).not.toHaveAttribute('title')
    await expect(current).toHaveClass(/stepper__btn--cur/)
    // The other later steps stay locked and look it, behind the current step as much as ahead of it: no "done" tick.
    for (const other of steps.slice(1).filter((s) => s !== current)) {
      await expect(other).toBeDisabled()
      await expect(other).toHaveAttribute('title', LOCK_TEXT.English)
      await expect(other).not.toHaveClass(/stepper__btn--done/)
    }
    await expect(steps[0]).toBeEnabled()
  }
})

test('the sign-in page shows the steps but none can be clicked, and none reads as locked', async ({ page }) => {
  await page.goto('/login')
  const steps = stepButtons(page)
  await expect(steps[0]).toHaveAttribute('aria-current', 'step')
  for (const step of steps) {
    await expect(step).toBeDisabled()
    await expect(step).not.toHaveAttribute('title')
  }
})

test('the sign-in page marks the step it was opened from, and one link goes back to the kit there', async ({ page }) => {
  await page.goto('/login?step=3')
  await expect(stepButtons(page)[2]).toHaveAttribute('aria-current', 'step')
  await page.getByRole('link', { name: 'Back to your kit', exact: true }).click()
  await expect(page).toHaveURL(/\/\?step=3$/)
})

test('in Spanish the four steps and the lock text are translated', async ({ page }) => {
  await page.goto('/')
  await removeEveryAppliance(page)
  await switchLanguage(page, 'Español')
  const steps = stepButtons(page, 'Español')
  for (const step of steps) await expect(step).toBeVisible()
  await expect(steps[0]).toHaveAttribute('aria-current', 'step')
  await expect(steps[1]).toBeDisabled()
  await expect(steps[1]).toHaveAttribute('title', LOCK_TEXT.Español)
})

for (const language of LANGUAGES) {
  test(`${language}: the stepper fits the header at this device's own width`, PHONE, async ({ page }) => {
    await openHeaderIn(page, language)
    await expectHeaderFits(page, language, `${page.viewportSize()?.width}px`)
  })

  test(`${language}: the stepper fits the header from a small phone to a wide desktop`, async ({ page }) => {
    await openHeaderIn(page, language)
    for (const width of HEADER_WIDTHS) {
      await page.setViewportSize({ width, height: SWEEP_HEIGHT })
      await expectHeaderFits(page, language, `${width}px`)
    }
  })

  test(`${language}: the stepper has its own row on a small laptop and shares the brand's row on a wide screen`, async ({ page }) => {
    await openHeaderIn(page, language)
    const stepper = page.getByRole('navigation', { name: STEPPER_NAME[language] })
    const brand = page.locator('header').getByText('Solar Dimension', { exact: true })
    await page.setViewportSize({ width: TWO_ROW_WIDTH, height: SWEEP_HEIGHT })
    expect(sharesRow(await boxOf(stepper), await boxOf(brand))).toBe(false)
    await page.setViewportSize({ width: WIDEST, height: SWEEP_HEIGHT })
    expect(sharesRow(await boxOf(stepper), await boxOf(brand))).toBe(true)
  })
}

test('every step names the open project on the button that opens the saved ones', PHONE, async ({ page }) => {
  for (const step of [1, 2, 3, 4]) {
    await page.goto(`/?step=${step}`)
    const button = page.getByRole('button', { name: 'Home. Projects · 1' })
    await expect(button).toBeVisible()
    await expect(button).toHaveText('Home')
  }
  await showProjects(page)
  await expect(openProjectCard(page).getByRole('heading')).toHaveText('Home')
})

test('a long project name on its button is cut with an ellipsis instead of widening the page', PHONE, async ({ page }) => {
  await page.goto('/?step=2')
  await renameOpenProject(page, LONG_NAME)
  await expect(openProjectCard(page).getByRole('heading')).toHaveText(LONG_NAME)
  await hideProjects(page)
  await fontsReady(page)
  const name = page.locator('.project-open__name')
  await expect(name).toHaveText(LONG_NAME)
  await expect(name).toHaveCSS('text-overflow', 'ellipsis')
  expect(right(await boxOf(name))).toBeLessThanOrEqual(page.viewportSize()!.width)
  expect(await name.evaluate((el) => el.scrollWidth > el.clientWidth)).toBe(true)
  await expectHeaderFits(page, 'English', 'with a long project name')
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0)
})
