import { Link } from '@tanstack/react-router'
import { useConnectGoogle } from '../../hooks/useConnectGoogle'
import { useLocale } from '../../hooks/useLocale'
import { useRootData } from '../../hooks/useRootData'
import { signedInUser } from '../../lib/account-session'

/** Whether this visitor may send messages: they are paid for, so it takes the same confirmed account as a quote read. */
export function useCanTalk(): boolean {
  return signedInUser(useRootData().session)?.canUseQuotes ?? false
}

/** What stands where the microphone would be, for someone who may not send yet: the one thing to do about it. */
export function HouseGate({ onByHand }: { onByHand: () => void }) {
  const { t } = useLocale()
  const { session } = useRootData()
  const google = useConnectGoogle(signedInUser(session))
  const byHand = <button type="button" className="btn" onClick={onByHand}>{t.house.byHand}</button>
  if (session.status === 'unreachable') return <div className="hgate"><p className="warn">{t.ui.accountUnreachable}</p>{byHand}</div>
  if (session.status === 'signed-out') {
    return (
      <div className="hgate">
        <p className="hgate__title">{t.house.signInTitle}</p>
        <p className="muted">{t.house.signInText}</p>
        <Link className="btn btn--primary" to="/login" search={{ step: 1 }}>{t.house.signIn}</Link>
        {byHand}
      </div>
    )
  }
  return (
    <div className="hgate">
      <p className="hgate__title">{google.canConnect ? t.house.verifyTitle : t.house.lockedTitle}</p>
      <p className="muted">{google.canConnect ? t.house.verifyText : t.house.lockedText}</p>
      {google.canConnect && <button type="button" className="btn btn--primary" onClick={() => void google.connect()}>{t.house.connect}</button>}
      {google.hasFailed && <p className="error" role="alert">{t.house.connectFailed}</p>}
      {byHand}
    </div>
  )
}
