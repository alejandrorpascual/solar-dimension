import { expect, test } from '@playwright/test'

const SUPPORT_EMAIL = 'alexandros2707@gmail.com'

const LANGUAGES = [
  {
    name: 'English', locale: 'en-US',
    toSignUp: 'No account yet? Create one', toSignIn: 'Already have an account? Sign in',
    title: 'Sign in · Solar Dimension', recovery: 'Forgot your password?', quotes: 'Uploading quotes needs a Google account.',
  },
  {
    name: 'Spanish', locale: 'es-VE',
    toSignUp: '¿No tienes cuenta? Crea una', toSignIn: '¿Ya tienes cuenta? Inicia sesión',
    title: 'Iniciar sesión · Solar Dimension', recovery: '¿Olvidaste tu contraseña?', quotes: 'Subir cotizaciones requiere una cuenta de Google.',
  },
]

for (const lang of LANGUAGES) {
  test.describe(`the sign-in page in ${lang.name}`, () => {
    test.use({ locale: lang.locale })

    test('sign-in says how to recover access, with the support address as a link, and holds back the quotes note', async ({ page }) => {
      await page.goto('/login')
      await expect(page.getByText(lang.recovery)).toBeVisible()
      await expect(page.getByRole('link', { name: SUPPORT_EMAIL })).toHaveAttribute('href', `mailto:${SUPPORT_EMAIL}`)
      await expect(page.getByText(lang.quotes)).toHaveCount(0)
    })

    test('the browser tab names the page', async ({ page }) => {
      await page.goto('/login')
      await expect(page).toHaveTitle(lang.title)
    })

    test('sign-up says quotes need a Google account, and holds back the recovery line', async ({ page }) => {
      await page.goto('/login')
      // A click that lands before the page hydrates does nothing; click until the sign-up form shows, never twice.
      const toSignIn = page.getByRole('button', { name: lang.toSignIn })
      await expect(async () => {
        if (!(await toSignIn.isVisible())) await page.getByRole('button', { name: lang.toSignUp }).click()
        await expect(toSignIn).toBeVisible({ timeout: 1000 })
      }).toPass()
      await expect(page.getByText(lang.quotes)).toBeVisible()
      await expect(page.getByText(lang.recovery)).toHaveCount(0)
      await expect(page.getByRole('link', { name: SUPPORT_EMAIL })).toHaveCount(0)
    })
  })
}

/** What the server answers, or null for a request that never gets an answer, and what the page then says. */
const FAILED_SIGN_INS = [
  { what: 'a wrong password', answer: { status: 401, code: 'INVALID_EMAIL_OR_PASSWORD' }, says: 'That did not work. Check the email and password.' },
  { what: 'a server that is down', answer: { status: 500, code: 'INTERNAL_SERVER_ERROR' }, says: 'That did not go through. Check your connection and try again.' },
  { what: 'no connection', answer: null, says: 'That did not go through. Check your connection and try again.' },
]

for (const { what, answer, says } of FAILED_SIGN_INS) {
  test(`a sign-in that fails on ${what} says so, keeps the focus and can be sent again`, async ({ page }) => {
    await page.route('**/api/auth/sign-in/email', (route) => answer
      ? route.fulfill({ status: answer.status, contentType: 'application/json', body: JSON.stringify({ code: answer.code }) })
      : route.abort())
    await page.goto('/login')
    const submit = page.locator('form').getByRole('button', { name: 'Sign in', exact: true })
    const alert = page.getByRole('alert')
    // A submit before the page hydrates does nothing; try until the page answers.
    await expect(async () => {
      await page.getByLabel('Email').fill('someone@example.com')
      await page.getByLabel('Password').fill('not-the-password')
      await submit.click()
      await expect(alert).toHaveText(says, { timeout: 1000 })
    }).toPass()
    await expect(submit).toBeFocused()
    await expect(submit).toHaveAttribute('aria-disabled', 'false')
    // The message was about signing in, so it goes when the form becomes the other one.
    await page.getByRole('button', { name: 'No account yet? Create one' }).click()
    await expect(alert).toHaveCount(0)
  })
}

test('creating an account with an email that has one says to sign in', async ({ page }) => {
  await page.route('**/api/auth/sign-up/email', (route) => route.fulfill({ status: 422, contentType: 'application/json', body: JSON.stringify({ code: 'USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL' }) }))
  await page.goto('/login')
  const create = page.getByRole('button', { name: 'Create account', exact: true })
  await expect(async () => {
    if (!(await create.isVisible())) await page.getByRole('button', { name: 'No account yet? Create one' }).click()
    await expect(create).toBeVisible({ timeout: 1000 })
  }).toPass()
  await page.getByLabel('Email').fill('someone@example.com')
  await page.getByLabel('Password').fill('any-password')
  await create.click()
  await expect(page.getByRole('alert')).toHaveText('This email already has an account. Sign in instead.')
})
