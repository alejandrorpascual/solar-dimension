import { House } from 'lucide-react'
import { useId, type ReactNode } from 'react'
import type { QuickEdit } from '../hooks/useQuickEdit'
import { useLocale } from '../hooks/useLocale'
import type { OversizeNote } from '../lib/oversize'
import type { Project, Store } from '../lib/schema'
import type { SizingResult } from '../lib/sizing'
import { patchCurrent, setDutyIn, setHoursIn, setQtyIn } from '../lib/store'
import { KitQuickEditBar, KitQuickEditPanel } from './KitQuickEdit'
import { KitSummary } from './KitSummary'
import { KitScene } from './kit-scene/KitScene'
import { QuotesCard } from './quotes/QuotesCard'

interface Props {
  store: Store
  commit: (s: Store) => void
  project: Project
  result: SizingResult
  oversize: OversizeNote | null
  isSaving: boolean
  quickEdit: QuickEdit
  /** Opens the house assistant on this kit. */
  onHouse: () => void
  onAllAppliances: () => void
  onPanels: () => void
  onChangeVoltage: () => void
  /** Kept by the page, so the list is still open on coming back from the appliances step. */
  isListOpen: boolean
  onListOpen: (isOpen: boolean) => void
  /** The kit's figures, for screens with no rail beside the step: they sit under the edits, over the parts. */
  rail: ReactNode
}

/** Step 4: the kit, edited in place. */
export function KitStep({ store, commit, project, result, oversize, isSaving, quickEdit, onHouse, onAllAppliances, onPanels, onChangeVoltage, isListOpen, onListOpen, rail }: Props) {
  const { t } = useLocale()
  const panelId = useId()
  return (
    <>
      <button type="button" className="chip hchange" onClick={onHouse}><House size={18} aria-hidden="true" />{t.house.change}</button>
      <KitScene result={result} />
      <KitQuickEditBar
        project={project} isDirty={quickEdit.isDirty} isOpen={isListOpen} panelId={panelId}
        onToggle={() => onListOpen(!isListOpen)}
        onHours={(hours) => quickEdit.commit(setHoursIn(store, project.id, hours))}
        onPanels={onPanels}
        onUndo={quickEdit.undo}
      />
      {isListOpen && (
        <KitQuickEditPanel
          id={panelId} project={project} result={result}
          onQty={(itemId, n) => quickEdit.commit(setQtyIn(store, project.id, itemId, n))}
          onDuty={(itemId, duty) => quickEdit.commit(setDutyIn(store, project.id, itemId, duty))}
          onAllAppliances={onAllAppliances}
        />
      )}
      {rail}
      <KitSummary result={result} oversize={oversize} onBatteryUnit={(id) => commit(patchCurrent(store, { batteryUnit: id }))} onChangeVoltage={onChangeVoltage} />
      <QuotesCard project={project} isSaving={isSaving} />
    </>
  )
}
