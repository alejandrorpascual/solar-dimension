import { Check } from 'lucide-react'
import { keepUnits } from './keep-units'

interface Props {
  title: string
  hint?: string
  isOn: boolean
  onPick: () => void
}

/** One choice of a few: what it is and what it means. The picked one carries a ring and a filled check. */
export function OptionCard({ title, hint, isOn, onPick }: Props) {
  return (
    <button type="button" className={`opt${isOn ? ' opt--on' : ''}`} aria-pressed={isOn} onClick={onPick}>
      <span className="opt__t">{title}</span>
      {hint && <span className="opt__h">{keepUnits(hint)}</span>}
      <span className="opt__check" aria-hidden="true"><Check size={14} strokeWidth={3} /></span>
    </button>
  )
}
