import { useState } from 'react'
import { parseQuantity } from '../lib/space'

interface Props {
  id: string
  /** The amount as it reads while nobody is typing in it. */
  value: string
  onAmount: (amount: number) => void
  /** Called when the field is emptied, where that means something. */
  onClear?: () => void
  /** A name of its own, for a field with no label beside it. */
  label?: string
  describedBy?: string
  /** How the text is read, for a field that is never in the thousands. */
  parse?: (text: string) => number | null
  className?: string
}

/** A number typed freely ("1,000", "80.5"). What was typed stays as typed until the field is left; text that is no number changes nothing. */
export function AmountInput({ id, value, onAmount, onClear, label, describedBy, parse = parseQuantity, className = '' }: Props) {
  const [draft, setDraft] = useState<string | null>(null)
  const change = (text: string) => {
    setDraft(text)
    if (text.trim() === '') return onClear?.()
    const amount = parse(text)
    if (amount !== null) onAmount(amount)
  }
  return (
    <input
      id={id} className={`in ${className}`} inputMode="decimal" autoComplete="off" aria-label={label} aria-describedby={describedBy}
      value={draft ?? value} onChange={(e) => change(e.target.value)} onBlur={() => setDraft(null)}
    />
  )
}
