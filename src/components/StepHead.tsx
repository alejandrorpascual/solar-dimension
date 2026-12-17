import type { Ref } from 'react'
import type { StepCopy } from '../lib/step-copy'
import { keepUnits } from './keep-units'

/** The top of a step. The question takes focus when the step changes, so a screen reader announces where it is. */
export function StepHead({ copy, headingRef }: { copy: StepCopy; headingRef: Ref<HTMLHeadingElement> }) {
  return (
    <div className="step-head">
      <p className="lab">{copy.eyebrow}</p>
      <h1 ref={headingRef} tabIndex={-1} className="stage__title">{copy.title}</h1>
      <p className="step-head__intro">{keepUnits(copy.intro)}</p>
    </div>
  )
}
