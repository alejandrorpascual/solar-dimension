import { useId, type ReactNode, type Ref } from 'react'

interface Props {
  label: string
  /** For a caller that brings the group into view. */
  ref?: Ref<HTMLDivElement>
  children: ReactNode
}

/** A named set of option cards. */
export function OptionGroup({ label, ref, children }: Props) {
  const labelId = useId()
  return (
    <div ref={ref} className="opts" role="group" aria-labelledby={labelId}>
      <p id={labelId} className="lab">{label}</p>
      <div className="opt-grid">{children}</div>
    </div>
  )
}
