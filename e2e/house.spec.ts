import { expect, test, type Page } from '@playwright/test'
import { switchLanguage } from './header'
import { PHONE } from './phone'
import { signUp } from './quotes'

const field = (page: Page) => page.getByRole('textbox', { name: 'What to keep on' })
const heading = (page: Page, name: string | RegExp) => page.getByRole('heading', { level: 1, name })

/** A microphone that hears each sentence of `window.__say`, a piece at a time, as Chrome's does. */
async function fakeMicrophone(page: Page): Promise<void> {
  await page.addInitScript(() => {
    class FakeRecognition {
      onresult: ((e: unknown) => void) | null = null
      onend: (() => void) | null = null
      start() { (window as unknown as { __mic: FakeRecognition }).__mic = this }
      abort() { this.onend?.() }
      say(...pieces: string[]) { this.onresult?.({ results: pieces.map((transcript) => ({ 0: { transcript } })) }) }
    }
    Object.assign(window, { SpeechRecognition: FakeRecognition, webkitSpeechRecognition: FakeRecognition })
  })
}
const hear = (page: Page, ...pieces: string[]) =>
  page.evaluate((said) => (window as unknown as { __mic: { say: (...p: string[]) => void } }).__mic.say(...said), pieces)

/** The browser ends the session by itself, as phones do after a pause. */
const cutOff = (page: Page) => page.evaluate(() => (window as unknown as { __mic: { onend: (() => void) | null } }).__mic.onend?.())

/** With no microphone in the browser the field is there from the start. */
async function noMicrophone(page: Page): Promise<void> {
  await page.addInitScript(() => { Object.assign(window, { SpeechRecognition: undefined, webkitSpeechRecognition: undefined }) })
}
async function sayTyped(page: Page, text: string): Promise<void> {
  await field(page).fill(text)
  await page.getByRole('button', { name: 'Send', exact: true }).click()
}
const sideways = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - innerWidth)

test('speaking lights the house up, the app asks what is missing, and the kit goes in and is drawn', PHONE, async ({ page }) => {
  await fakeMicrophone(page)
  await signUp(page)
  await page.goto('/')
  await expect(async () => {
    await page.getByRole('button', { name: /^(Talk to your house|Just say it)$/ }).click()
    await expect(heading(page, 'The power is out. What do you turn on?')).toBeVisible({ timeout: 1000 })
  }).toPass()

  await page.getByRole('button', { name: 'Talk', exact: true }).click()
  await hear(page, 'the fridge, 10 lights, the TV,', 'the wifi and the bedroom AC')
  await expect(page.getByText('the fridge, 10 lights, the TV, the wifi and the bedroom AC')).toBeVisible()
  await page.getByRole('button', { name: 'Send', exact: true }).click()

  await expect(heading(page, 'Which kind of 1 ton AC is it?')).toBeFocused()
  await expect(page.getByText('Which AC?')).toBeVisible()
  await expect(page.getByRole('button', { name: /^10 lights, / })).toBeVisible()
  await page.getByRole('button', { name: /^Inverter/ }).click()
  await page.getByRole('button', { name: /^10 hours/ }).click()
  await page.getByRole('button', { name: /^Yes, on the roof/ }).click()

  await expect(heading(page, 'Your kit is in')).toBeVisible()
  await expect(page.getByRole('button', { name: /^AC, / })).toBeVisible()
  await page.getByRole('button', { name: 'Show me the kit' }).click()
  await expect(page.getByRole('list', { name: 'Your kit, drawn' }).getByRole('listitem')).toHaveCount(3)
  await expect(heading(page, /Covers the 10 hours you asked for/)).toBeVisible()
  expect(await sideways(page)).toBe(0)

  await page.getByRole('button', { name: 'Make it 12 hours' }).click()
  await expect(heading(page, /12 hours you asked for/)).toBeVisible()
  await page.getByRole('button', { name: 'Leave out: AC' }).click()
  await expect(page.getByRole('button', { name: /^Leave out: Refrigerator/ })).toBeVisible()
  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(page.getByRole('button', { name: 'Leave out: AC' })).toBeVisible()

  await page.getByRole('button', { name: 'See the full kit' }).click()
  await expect(page).toHaveURL(/step=4/)
  await expect(page.getByRole('list', { name: 'Your kit, drawn' })).toBeVisible()
  await page.getByRole('button', { name: 'Change it in your house' }).click()
  await expect(heading(page, /12 hours you asked for/)).toBeVisible()
  await page.goBack()
  await expect(page.getByRole('heading', { name: 'Parts list' })).toBeVisible()
  await expect(page.getByRole('heading', { level: 1, name: 'Here is what it takes' })).toBeFocused()
})

test('figures from a photo wait for a yes, and a table is read in the browser first', async ({ page }) => {
  await noMicrophone(page)
  await signUp(page)
  await page.goto('/?step=1&house=ask')
  const attach = page.locator('input[type=file]')
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64')
  await expect(async () => {
    await field(page).fill('for 10 hours')
    await attach.setInputFiles({ name: 'label.png', mimeType: 'image/png', buffer: png })
    await expect(heading(page, 'Is this what it says?')).toBeVisible({ timeout: 3000 })
  }).toPass()
  await expect(page.getByText('Water pump')).toBeVisible()
  await expect(page.getByText(/750\sW/)).toBeVisible()
  await page.getByRole('button', { name: 'No, leave it out' }).click()
  await expect(field(page)).toHaveValue('for 10 hours')
  await field(page).fill('')
  await expect(heading(page, 'The power is out. What do you turn on?')).toBeVisible()

  await attach.setInputFiles({ name: 'history.csv', mimeType: 'text/csv', buffer: Buffer.from('entity_id,state,last_changed\nsensor.fridge_power,60,2026-10-01T00:00:00Z\nsensor.fridge_power,64,2026-10-01T12:00:00Z\n') })
  await expect(page.getByText(/62\sW on average/)).toBeVisible()
  await page.getByRole('button', { name: 'Yes, use it' }).click()
  await expect(heading(page, 'How long should it all stay on?')).toBeVisible()
  await expect(page.getByRole('button', { name: /^Fridge, 62\sW/ })).toBeVisible()

  await attach.setInputFiles({ name: 'empty.csv', mimeType: 'text/csv', buffer: Buffer.from(' ') })
  await expect(page.getByText('That table is empty or too long to read.', { exact: false })).toBeVisible()
})

test('a picture of the home history stays in view, and its hours size the kit after two answers', PHONE, async ({ page }) => {
  await noMicrophone(page)
  await signUp(page)
  await page.goto('/?step=1&house=ask')
  const seePhoto = page.getByRole('button', { name: 'See your photo' })
  // Any real picture will do, and CI's test machines have no copy of the app's own.
  const history = await page.screenshot()
  await expect(async () => {
    await field(page).fill('my history, for 10 hours')
    await page.locator('input[type=file]').setInputFiles({ name: 'history.png', mimeType: 'image/png', buffer: history })
    await expect(heading(page, 'Is this what it says?')).toBeVisible({ timeout: 3000 })
  }).toPass()
  await expect(page.getByText('18:00–24:00')).toBeVisible()
  await expect(page.getByText(/5\.9\skWh an hour/)).toBeVisible()
  await seePhoto.click()
  const photo = page.getByRole('dialog', { name: 'Your photo' })
  await expect.poll(() => photo.getByRole('img', { name: 'Your photo' }).evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0)
  await photo.getByRole('button', { name: 'Close the photo' }).click()
  await expect(photo).toBeHidden()
  await expect(seePhoto).toBeFocused()

  await page.getByRole('button', { name: 'Yes, use it' }).click()
  await expect(heading(page, 'What should the kit carry in a power cut?')).toBeFocused()
  await expect(seePhoto).toBeVisible()
  await page.getByRole('button', { name: /^The whole house, as usual/ }).click()
  await expect(heading(page, 'What is the most power your home draws at once?')).toBeVisible()
  expect(await sideways(page)).toBe(0)
  await page.getByRole('button', { name: /^I don’t know\. Use 6,600\sW/ }).click()
  await page.getByRole('button', { name: /^10 hours/ }).click()
  await page.getByRole('button', { name: /^No, only the battery/ }).click()
  await expect(page.getByRole('button', { name: /^Whole home, 6,600\sW/ })).toBeVisible()
  await page.getByRole('button', { name: 'Show me the kit' }).click()
  await expect(heading(page, /10 hours you asked for/)).toBeVisible()
  await expect(seePhoto).toHaveCount(0)
})

test('a message that fails keeps its words, and pressing what is on opens the list to change it', PHONE, async ({ page }) => {
  await noMicrophone(page)
  await signUp(page)
  await page.goto('/?step=1&house=ask')
  await expect(async () => {
    await sayTyped(page, 'boom')
    await expect(page.getByText('That did not go through.', { exact: false })).toBeVisible({ timeout: 3000 })
  }).toPass()
  await expect(field(page)).toHaveValue('boom')

  await sayTyped(page, 'the TV and a laptop for 5 hours')
  await expect(heading(page, 'Do you want solar panels?')).toBeVisible()
  await page.getByRole('button', { name: /^TV, / }).click()
  await page.getByRole('button', { name: /^Add .*TV/ }).click()
  await page.getByRole('button', { name: 'Done' }).click()
  await expect(page.getByRole('button', { name: /^2 × TV, / })).toBeVisible()
  await page.getByRole('button', { name: /^No, only the battery/ }).click()
  await expect(page.getByText('The battery and the inverter are in.', { exact: false })).toBeVisible()
})

test('signed out, the house opens and says how to talk to it, in both languages', PHONE, async ({ page }) => {
  await page.goto('/')
  await switchLanguage(page, 'Español')
  await page.getByRole('button', { name: /^(Hablar con tu casa|Mejor dilo)$/ }).click()
  await expect(heading(page, 'Se fue la luz. ¿Qué enciendes?')).toBeVisible()
  await expect(page.getByRole('link', { name: 'Iniciar sesión' })).toHaveAttribute('href', /\/login\?step=1/)
  await page.getByRole('button', { name: 'Mejor elegir de una lista' }).click()
  await expect(page.getByRole('heading', { name: 'Tu lista' })).toBeVisible()
  expect(await sideways(page)).toBe(0)
})

test('an account that is not verified is told what talking needs, and can still pick from the list', PHONE, async ({ page }) => {
  await signUp(page, { verified: false })
  await page.goto('/?house=ask')
  await expect(page.getByText(/(needs a verified account|Connect Google to talk to your house)/)).toBeVisible()
  await expect(page.getByText(/quotes/i).and(page.locator('.hgate *'))).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Talk', exact: true })).toHaveCount(0)
  await page.getByRole('button', { name: 'Pick from a list instead' }).click()
  await expect(page.getByRole('heading', { name: 'Your list' })).toBeVisible()
})

test('opens on the microphone, on a load and on a press, with no text field shown first', PHONE, async ({ page }) => {
  await fakeMicrophone(page)
  await page.addInitScript(() => {
    new MutationObserver(() => {
      if (document.querySelector('.hbar')) Object.assign(window, { __sawField: true })
    }).observe(document, { childList: true, subtree: true })
  })
  const sawField = () => page.evaluate(() => '__sawField' in window)
  await signUp(page)
  await page.goto('/?house=ask')
  await page.getByRole('button', { name: 'Talk', exact: true }).click()
  await expect(page.getByText('Listening')).toBeVisible()
  expect(await sawField()).toBe(false)

  await page.goto('/')
  await expect(async () => {
    await page.getByRole('button', { name: /^(Talk to your house|Just say it)$/ }).click()
    await expect(page.getByRole('button', { name: 'Talk', exact: true })).toBeVisible({ timeout: 1000 })
  }).toPass()
  expect(await sawField()).toBe(false)
})

test('a browser that stops listening by itself is started again, and when it gives up the app says so', PHONE, async ({ page }) => {
  await fakeMicrophone(page)
  await signUp(page)
  await page.goto('/?house=ask')
  await page.getByRole('button', { name: 'Talk', exact: true }).click()
  await hear(page, 'the fridge')
  await cutOff(page)
  await hear(page, 'and the TV')
  await expect(page.getByText('the fridge and the TV')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Keep talking' })).toHaveCount(0)

  // The session that heard something, then three that hear nothing.
  for (let i = 0; i < 4; i++) await cutOff(page)
  await expect(page.getByText('We stopped listening.', { exact: false })).toBeVisible()
  await expect(page.getByText('the fridge and the TV')).toBeVisible()

  await page.getByRole('button', { name: 'Keep talking' }).click()
  await expect(page.getByText('We stopped listening.', { exact: false })).toHaveCount(0)
  await hear(page, 'and ' + 'ten lights '.repeat(500))
  await expect(page.getByText('That is as much as one message can hold.', { exact: false })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Keep talking' })).toBeVisible()
})

test('answering a question by voice, the bar shows it is listening before and after words come, and can be stopped', PHONE, async ({ page }) => {
  await fakeMicrophone(page)
  await signUp(page)
  await page.goto('/?house=ask')
  await page.getByRole('button', { name: 'Talk', exact: true }).click()
  await hear(page, 'the fridge')
  await page.getByRole('button', { name: 'Send', exact: true }).click()
  await expect(heading(page, 'How long should it all stay on?')).toBeVisible()
  const stop = page.getByRole('button', { name: 'Stop listening' })
  await expect(stop).toHaveCount(0)

  await page.getByRole('button', { name: 'Talk', exact: true }).click()
  await expect(stop).toBeVisible()
  await expect(page.getByRole('status').filter({ hasText: 'Listening…' })).toHaveCount(1)
  await hear(page, 'about')
  await expect(field(page)).toHaveValue('about')
  await expect(stop).toBeVisible()

  await stop.click()
  await expect(stop).toHaveCount(0)
  await expect(field(page)).toHaveValue('about')
  await expect(page.getByRole('button', { name: 'Send', exact: true })).toBeFocused()
})
