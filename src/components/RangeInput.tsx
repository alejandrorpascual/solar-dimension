import type { CSSProperties } from 'react'

interface Props {
  id: string
  min: number
  max: number
  step: number
  value: number
  onValue: (value: number) => void
  /** The value in words, for a screen reader, where the number alone does not say it. */
  valueText?: string
  /** Its name, where no label points at it. */
  label?: string
}

/** A slider. `--at` is how far along it stands, 0 to 1: Chromium and Safari have no part of their own for the filled track. */
export function RangeInput({ id, min, max, step, value, onValue, valueText, label }: Props) {
  const at = Math.min(1, Math.max(0, (value - min) / (max - min)))
  return (
    <input
      id={id} type="range" className="range" min={min} max={max} step={step} value={value} aria-label={label} aria-valuetext={valueText}
      style={{ '--at': at } as CSSProperties} onChange={(e) => onValue(Number(e.target.value))}
    />
  )
}
