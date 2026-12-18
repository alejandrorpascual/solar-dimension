import { useRef } from 'react'
import { useLocale } from '../hooks/useLocale'
import type { Store } from '../lib/schema'
import { clearAppliances, currentProject, isSampleList, restoreExample } from '../lib/store'

interface Props {
  store: Store
  /** Puts another list in place of this one, in a way Undo can take back. */
  onReplace: (next: Store) => void
  /** Brings back the list that was replaced; null once there is none to bring back. */
  onUndo: (() => void) | null
}

/** The line above the list: where it came from, and the ways to empty it, start over from the example, or take that back. */
export function ListNote({ store, onReplace, onUndo }: Props) {
  const { t } = useLocale()
  const project = currentProject(store)
  const firstRef = useRef<HTMLButtonElement>(null)
  const isEmpty = !Object.values(project.qty).some((n) => n > 0)
  const isExample = isSampleList(project)
  const undo = (bringBack: () => void) => {
    firstRef.current?.focus()
    bringBack()
  }
  return (
    <div className="listnote">
      {isExample && <p className="hint">{t.ui.sampleNote}</p>}
      {/* aria-disabled, not disabled: each button turns itself off when pressed, and a disabled one would drop the focus. */}
      <button ref={firstRef} type="button" className="chip chip--sm" aria-disabled={isEmpty} onClick={() => { if (!isEmpty) onReplace(clearAppliances(store)) }}>{t.ui.clearAll}</button>
      {/* With nothing to restore a phone leaves it out, but never while Undo shows: it may be what was just pressed. */}
      <button type="button" className={`chip chip--sm${isExample && !onUndo ? ' listnote__idle' : ''}`} aria-disabled={isExample} onClick={() => { if (!isExample) onReplace(restoreExample(store)) }}>{t.ui.restoreExample}</button>
      {onUndo && <button type="button" className="chip chip--sm" onClick={() => undo(onUndo)}>{t.ui.undo}</button>}
    </div>
  )
}
