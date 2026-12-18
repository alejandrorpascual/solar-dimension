import { createFileRoute, Link, redirect, useNavigate, useRouter } from '@tanstack/react-router'
import { useState } from 'react'
import { authErrorKey, type AuthErrorKey } from '../components/auth-error'
import { GoogleButton } from '../components/GoogleButton'
import { HeaderBar } from '../components/HeaderBar'
import { LegalLinks } from '../components/LegalLinks'
import { withEmailLink } from '../components/LegalPage'
import { useLocale } from '../hooks/useLocale'
import { useRootData } from '../hooks/useRootData'
import { DEFAULT_LOCALE, getDictionary, type Dictionary } from '../i18n'
import { signIn, signUp } from '../lib/auth-client'
import { APP_NAME } from '../lib/brand'
import { toStep, type Step } from '../lib/steps'

/** `step` is the kit step to come back to once signed in (1–4, else step 1). */
interface LoginSearch { error?: string; step?: Step }

export const Route = createFileRoute('/login')({
  // Better Auth sends failed Google sign-ins back here as ?error=<code>.
  validateSearch: (search: Record<string, unknown>): LoginSearch => ({
    error: typeof search.error === 'string' ? search.error : undefined,
    step: toStep(search.step),
  }),
  loaderDeps: ({ search }) => ({ step: search.step ?? 1 }),
  loader: async ({ parentMatchPromise, deps }) => {
    const root = await parentMatchPromise
    if (root.loaderData?.session.status === 'signed-in') throw redirect({ to: '/', search: { step: deps.step } })
    return { locale: root.loaderData?.locale ?? DEFAULT_LOCALE }
  },
  head: ({ loaderData }) => ({ meta: [{ title: `${getDictionary(loaderData?.locale ?? DEFAULT_LOCALE).ui.signIn} · ${APP_NAME}` }] }),
  component: LoginPage,
})

/** account_not_linked: the email already has a password account, which Better Auth won't link without proof. */
function oauthErrorMessage(t: Dictionary, code: string | undefined): string {
  if (!code) return ''
  return code === 'account_not_linked' ? t.ui.googleExists : t.ui.googleFailed
}

function LoginPage() {
  const { t } = useLocale()
  const { googleEnabled } = useRootData()
  const { error: oauthError, step = 1 } = Route.useSearch()
  const router = useRouter()
  const navigate = useNavigate()
  const [mode, setMode] = useState<'in' | 'up'>('in')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<AuthErrorKey | null>(null)
  const [busy, setBusy] = useState(false)

  /** Both errors go: the form's own, and the one a failed Google sign-in left in the address. */
  function clearErrors() {
    setError(null)
    if (oauthError) void navigate({ to: '/login', search: { step }, replace: true })
  }

  function switchMode() {
    clearErrors()
    setMode(mode === 'up' ? 'in' : 'up')
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (busy) return
    setBusy(true)
    clearErrors()
    try {
      const res = mode === 'up'
        ? await signUp.email({ email, password, name: email.split('@')[0] ?? email })
        : await signIn.email({ email, password })
      if (res.error) { setError(authErrorKey(res.error)); return }
      await router.invalidate({ sync: true })
      await navigate({ to: '/', search: { step } })
    } catch (cause) {
      // The request never got an answer: offline, or the server is gone.
      console.error('[login] the sign-in request failed', cause)
      setError('authUnavailable')
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="page">
      <HeaderBar stepper={{ step }} />
      <section className="stage stage--narrow">
        <Link to="/" search={{ step }} className="prose__back"><span aria-hidden="true">←</span>{t.ui.backToKit}</Link>
        <div className="step-head">
          <h1 className="stage__title">{mode === 'up' ? t.ui.signUp : t.ui.signIn}</h1>
          <p className="step-head__intro">{t.ui.signInWhy}</p>
        </div>
        {googleEnabled && (
          <>
            <GoogleButton label={t.ui.continueGoogle} step={step} />
            <div className="or" role="separator"><span>{t.ui.orDivider}</span></div>
          </>
        )}
        <form className="form" onSubmit={submit}>
          <label className="field"><span className="field__label">{t.ui.email}</span><input className="in" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></label>
          <label className="field"><span className="field__label">{t.ui.password}</span><input className="in" type="password" autoComplete={mode === 'up' ? 'new-password' : 'current-password'} minLength={8} required value={password} onChange={(e) => setPassword(e.target.value)} /></label>
          <p className="form__note muted">{mode === 'up' ? t.ui.quotesNeedGoogle : withEmailLink(t.ui.recoverAccess)}</p>
          {(error || oauthError) && <div className="error" role="alert">{error ? t.ui[error] : oauthErrorMessage(t, oauthError)}</div>}
          {/* aria-disabled, not disabled: a disabled button would drop the focus while the request runs. */}
          <button type="submit" className="btn btn--primary" aria-disabled={busy} aria-busy={busy}>{mode === 'up' ? t.ui.signUp : t.ui.signIn}</button>
          <button type="button" className="chip" onClick={switchMode}>{mode === 'up' ? t.ui.haveAccount : t.ui.noAccount}</button>
        </form>
        <LegalLinks />
      </section>
    </main>
  )
}
