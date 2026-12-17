import { useId, type ReactNode } from 'react'

/** A named set of option cards. */
export function OptionGroup({ label, children }: { label: string; children: ReactNode }) {
  const labelId = useId()
  return (
    <div className="opts" role="group" aria-labelledby={labelId}>
      <p id={labelId} className="lab">{label}</p>
      <div className="opt-grid">{children}</div>
    </div>
  )
}
