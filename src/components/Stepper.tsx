import { Check } from 'lucide-react'
import { useLocale } from '../hooks/useLocale'
import { tr } from '../i18n'
import { stepStates, type Step, type StepState } from '../lib/steps'

export type { Step } from '../lib/steps'

/** Shows where you are and nothing else: no step can be clicked (the sign-in page). */
interface DisplayOnlyProps {
  step: Step
  onGo?: undefined
  hasAppliances?: undefined
}

/** Moves between steps. */
interface NavigableProps {
  step: Step
  onGo: (step: Step) => void
  /** Steps after the appliances need at least one. Required with `onGo`, so forgetting it is a type error and not four open steps. */
  hasAppliances: boolean
}

export type StepperProps = DisplayOnlyProps | NavigableProps

/** Locked has a look of its own, so a step that is only there to be read (the sign-in page) does not take it. */
const pillClass = ({ isCurrent, isDone, isLocked }: StepState): string =>
  `stepper__btn${isCurrent ? ' stepper__btn--cur' : isDone ? ' stepper__btn--done' : isLocked ? ' stepper__btn--locked' : ''}`

export function Stepper(props: StepperProps) {
  const { t } = useLocale()
  const labels: Record<Step, string> = { 1: t.ui.step1, 2: t.ui.step2, 3: t.ui.step3, 4: t.ui.step4 }
  const { onGo } = props
  // Display only: no step can be clicked, so none is drawn as locked.
  const hasAppliances = props.onGo ? props.hasAppliances : true
  return (
    <nav aria-label={t.ui.steps}>
      <ol className="stepper">
        {stepStates(props.step, hasAppliances).map((state) => {
          const { step, isCurrent, isDone, isLocked } = state
          return (
            <li key={step}>
              <button
                type="button"
                className={pillClass(state)}
                aria-current={isCurrent ? 'step' : undefined}
                aria-label={tr(t, 'stepGo', { n: step, label: labels[step] })}
                title={isLocked ? t.ui.stepLocked : undefined}
                disabled={isLocked || !onGo}
                onClick={() => { if (!isCurrent) onGo?.(step) }}
              >
                <span className="stepper__n" aria-hidden="true">{isDone ? <Check size={14} strokeWidth={3} /> : step}</span>
                <span className="stepper__label" aria-hidden="true">{labels[step]}</span>
              </button>
            </li>
          )
        })}
      </ol>
    </nav>
  )
}
