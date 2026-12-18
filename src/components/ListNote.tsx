import { useRef, useState } from 'react'
import { useLocale } from '../hooks/useLocale'
import type { Project, Store } from '../lib/schema'
import { clearAppliances, currentProject, hasSameLoads, isSampleList, restoreExample, restoreProject } from '../lib/store'

interface Props {
  store: Store
  commit: (s: Store) => void
  /** Called when the whole list is replaced, so the rows kept on screen for the old one go. */
  onReplaced: () => void
}

/** The line above the list: where it came from, and the ways to empty it, start over from the example, or take that back. */
export function ListNote({ store, commit, onReplaced }: Props) {
  const { t } = useLocale()
  const project = currentProject(store)
  const firstRef = useRef<HTMLButtonElement>(null)
  // The list before it was emptied or replaced, and the one that took its place: Undo lasts until the next edit.
  const [swap, setSwap] = useState<{ before: Project; after: Project } | null>(null)
  const undoable = swap && hasSameLoads(swap.after, project) ? swap.before : null
  const isEmpty = !Object.values(project.qty).some((n) => n > 0)
  const isExample = isSampleList(project)
  const replace = (next: Store) => {
    setSwap({ before: project, after: currentProject(next) })
    onReplaced()
    commit(next)
  }
  const undo = (before: Project) => {
    firstRef.current?.focus()
    setSwap(null)
    onReplaced()
    commit(restoreProject(store, before))
  }
  return (
    <div className="listnote">
      {isExample && <p className="hint">{t.ui.sampleNote}</p>}
      {/* aria-disabled, not disabled: each button turns itself off when pressed, and a disabled one would drop the focus. */}
      <button ref={firstRef} type="button" className="chip chip--sm" aria-disabled={isEmpty} onClick={() => { if (!isEmpty) replace(clearAppliances(store)) }}>{t.ui.clearAll}</button>
      {/* With nothing to restore a phone leaves it out, but never while Undo shows: it may be what was just pressed. */}
      <button type="button" className={`chip chip--sm${isExample && !undoable ? ' listnote__idle' : ''}`} aria-disabled={isExample} onClick={() => { if (!isExample) replace(restoreExample(store)) }}>{t.ui.restoreExample}</button>
      {undoable && <button type="button" className="chip chip--sm" onClick={() => undo(undoable)}>{t.ui.undo}</button>}
    </div>
  )
}
