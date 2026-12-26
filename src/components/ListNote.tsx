import { useRef, useState } from 'react'
import { useLocale } from '../hooks/useLocale'
import { useRootData } from '../hooks/useRootData'
import type { Store } from '../lib/schema'
import { currentProject, isBlank, startOver } from '../lib/store'

interface Props {
  store: Store
  /** Puts another project's contents in place of this one's, in a way Undo can take back. */
  onReplace: (next: Store) => void
  /** Brings back what was replaced; null once there is nothing to bring back. */
  onUndo: (() => void) | null
}

/** The line above the list: where the project is kept, and the ways to start it over or take that back. Nothing until something is chosen. */
export function ListNote({ store, onReplace, onUndo }: Props) {
  const { t } = useLocale()
  const { session } = useRootData()
  const resetRef = useRef<HTMLButtonElement>(null)
  // Once Undo was pressed the line stays, whatever it brought back, so the focus it hands over has somewhere to be.
  const [hasUndone, setHasUndone] = useState(false)
  const isFresh = isBlank(currentProject(store))
  if (isFresh && !onUndo && !hasUndone) return null
  const undo = (bringBack: () => void) => {
    setHasUndone(true)
    resetRef.current?.focus()
    bringBack()
  }
  return (
    <div className="listnote">
      {session.status === 'signed-out' && !isFresh && <p className="hint">{t.ui.keptHere}</p>}
      {/* aria-disabled, not disabled: the button turns itself off when pressed, and a disabled one would drop the focus. */}
      <button ref={resetRef} type="button" className="chip chip--sm" aria-disabled={isFresh} onClick={() => { if (!isFresh) onReplace(startOver(store)) }}>{t.ui.startOver}</button>
      {onUndo && <button type="button" className="chip chip--sm" onClick={() => undo(onUndo)}>{t.ui.undo}</button>}
    </div>
  )
}
