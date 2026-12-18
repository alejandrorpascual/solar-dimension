import { Link } from '@tanstack/react-router'
import { ChevronDown, Link2, LogIn, LogOut } from 'lucide-react'
import { Button, Header, Menu, MenuItem, MenuSection, MenuTrigger, Popover, type Key } from 'react-aria-components'
import type { ConnectGoogle } from '../hooks/useConnectGoogle'
import { useLocale } from '../hooks/useLocale'
import { tr } from '../i18n'
import type { AccountSession } from '../lib/account-session'
import type { Step } from '../lib/steps'
import type { SessionUser } from '../server/session'

interface Props {
  session: AccountSession
  /** True while projects are still syncing or saving; signing out then would lose the in-flight write. */
  busy?: boolean
  /** From useSignOut: the page that holds the menu says when signing out failed, since the header has no room. */
  onSignOut: () => Promise<void>
  /** From useConnectGoogle: the page says when connecting failed too, under the header for the same reason. */
  google: Pick<ConnectGoogle, 'canConnect' | 'connect'>
  /** The kit step the page is on: the sign-in link carries it, so signing in comes back to it. */
  step?: Step
}

/** One letter for the avatar: the name's first letter, else the email's. */
function initialOf(user: SessionUser): string {
  return (user.name.trim() || user.email).charAt(0).toUpperCase()
}

export function AccountMenu({ session, busy = false, onSignOut, google, step }: Props) {
  const { t } = useLocale()
  // Someone may be signed in, and nobody can tell who: the page's notice says so, and offering Sign in would contradict it.
  if (session.status === 'unreachable') return null
  if (session.status === 'signed-out') {
    return (
      <Link to="/login" search={{ step }} className="chip">
        <LogIn size={16} strokeWidth={2} aria-hidden="true" />
        <span className="header__word">{t.ui.signIn}</span>
      </Link>
    )
  }
  const { user } = session
  const signedInAs = tr(t, 'signedInAs', { email: user.email })
  const canLinkGoogle = google.canConnect
  async function act(key: Key) {
    if (key === 'google') return google.connect()
    if (key === 'signout') return onSignOut()
  }
  return (
    <MenuTrigger>
      <Button className="chip hmenu__trigger hmenu__trigger--avatar" aria-label={signedInAs}>
        <span className="avatar" aria-hidden="true">{initialOf(user)}</span>
        <ChevronDown size={14} strokeWidth={2} className="hmenu__chev" aria-hidden="true" />
      </Button>
      <Popover className="hmenu__pop" placement="bottom end" offset={6}>
        <Menu className="hmenu__list" aria-label={signedInAs} onAction={act} disabledKeys={busy ? ['google', 'signout'] : []}>
          <MenuSection>
            <Header className="hmenu__who">
              <span className="avatar avatar--lg" aria-hidden="true">{initialOf(user)}</span>
              <span className="hmenu__email" title={user.email}>{signedInAs}</span>
            </Header>
            {canLinkGoogle && (
              <MenuItem id="google" className="hmenu__item" textValue={t.ui.connectGoogle}>
                <Link2 size={16} strokeWidth={2} aria-hidden="true" />
                <span className="hmenu__label">{t.ui.connectGoogle}</span>
              </MenuItem>
            )}
            <MenuItem id="signout" className="hmenu__item" textValue={t.ui.signOut}>
              <LogOut size={16} strokeWidth={2} aria-hidden="true" />
              <span className="hmenu__label">{t.ui.signOut}</span>
            </MenuItem>
          </MenuSection>
        </Menu>
      </Popover>
    </MenuTrigger>
  )
}
