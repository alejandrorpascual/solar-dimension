import { computeProject } from '../lib/project-summary'
import type { Project, Store } from '../lib/schema'
import type { SizingResult } from '../lib/sizing'
import { hasSameLoads, restoreProject } from '../lib/store'
import { useCatalog } from './useCatalog'
import { useUndoSnapshot } from './useUndoSnapshot'

export interface QuickEdit {
  /** The kit before the edits, for how far each figure moved; null while nothing changed. */
  baseline: SizingResult | null
  isDirty: boolean
  commit: (next: Store) => void
  undo: () => void
}

/**
 * The kit step's edits in place. They remember the project as it was before the first one; the page owns them because
 * the rail, outside the step, shows how far the figures moved. Leaving the step, or the project, forgets them.
 */
export function useQuickEdit(store: Store, project: Project, isKitStep: boolean, commit: (next: Store) => void): QuickEdit {
  const appliances = useCatalog()
  const { snapshot, remember, clear } = useUndoSnapshot(project, `${project.id} ${isKitStep}`)
  const before = snapshot !== null && !hasSameLoads(snapshot, project) ? snapshot : null
  return {
    baseline: before && computeProject(before, appliances),
    isDirty: before !== null,
    commit: (next) => {
      remember()
      commit(next)
    },
    undo: () => {
      if (snapshot) commit(restoreProject(store, snapshot))
      clear()
    },
  }
}
