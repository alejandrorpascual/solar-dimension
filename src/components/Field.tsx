import type { ReactNode } from 'react'

interface FieldProps {
  id: string
  label: string
  error: ReactNode
  /** The whole row at any width. */
  isWide?: boolean
  /** The whole row while the form is narrow: its placeholder is a sentence. */
  isLong?: boolean
  children: ReactNode
}

/** A label over its input, and under it what is wrong with it. */
export function Field({ id, label, error, isWide = false, isLong = false, children }: FieldProps) {
  return (
    <div className={`field${isWide ? ' field--grow' : ''}${isLong ? ' field--long' : ''}`}>
      <label className="field__label" htmlFor={id}>{label}</label>
      {children}
      {error}
    </div>
  )
}
