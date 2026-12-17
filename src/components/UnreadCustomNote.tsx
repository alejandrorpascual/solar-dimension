import { useLocale } from '../hooks/useLocale'
import { tr } from '../i18n'
import type { Store } from '../lib/schema'
import { currentProject, removeUnreadCustom, unreadCustomCount } from '../lib/store'

/** Says how many saved custom appliances did not load, until they are removed. It stands outside the form's fold, so it is read with the form closed. */
export function UnreadCustomNote({ store, commit }: { store: Store; commit: (s: Store) => void }) {
  const { t } = useLocale()
  const unread = unreadCustomCount(currentProject(store))
  if (unread === 0) return null
  return (
    <div className="warn custom__unread" role="status">
      <span>{tr(t, unread === 1 ? 'customUnreadOne' : 'customUnreadMany', { count: unread })}</span>
      <button type="button" className="btn btn--plain custom__unread-clear" onClick={() => commit(removeUnreadCustom(store))}>
        {unread === 1 ? t.ui.customUnreadClearOne : t.ui.customUnreadClearMany}
      </button>
    </div>
  )
}
