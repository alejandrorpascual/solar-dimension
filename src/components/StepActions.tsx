import { Download } from 'lucide-react'
import { useLocale } from '../hooks/useLocale'
import type { Dictionary } from '../i18n'
import type { Step } from '../lib/steps'

export interface StepActionsProps {
  step: Step
  /** True while later steps wait for an appliance; the button then says so. */
  isLocked: boolean
  onBack: () => void
  onNext: () => void
  /** The kit step's main action: opens the download options. */
  onDownload: () => void
  /** The step was opened from the kit: the main action goes back there. */
  onBackToKit?: () => void
  /** The kit step has no appliances, so nothing to download yet: the main action goes to add some. */
  onAddAppliances?: () => void
}

const nextLabel = (step: Step, t: Dictionary): string => (step === 1 ? t.ui.next : step === 2 ? t.ui.nextSolar : t.ui.buildKit)

/** Back and the step's one main action. The rail holds them beside the page, the bar at the foot of a narrower screen. */
export function StepActions({ step, isLocked, onBack, onNext, onDownload, onBackToKit, onAddAppliances }: StepActionsProps) {
  const { t } = useLocale()
  return (
    <div className="actions">
      {step > 1 && <button type="button" className="btn btn--onlime" onClick={onBack}>{t.ui.back}</button>}
      {step < 4 && (
        <button type="button" className="btn btn--primary" data-step-next disabled={isLocked} title={isLocked ? t.ui.stepLocked : undefined} onClick={onBackToKit ?? onNext}>
          {onBackToKit ? t.ui.backToKit : nextLabel(step, t)}
        </button>
      )}
      {step === 4 && onAddAppliances && <button type="button" className="btn btn--primary" onClick={onAddAppliances}>{t.ui.addAppliances}</button>}
      {step === 4 && !onAddAppliances && (
        <button type="button" className="btn btn--primary" onClick={onDownload}><Download size={18} aria-hidden="true" />{t.ui.downloadKit}</button>
      )}
    </div>
  )
}
