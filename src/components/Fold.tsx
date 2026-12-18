import { ChevronDown } from 'lucide-react'
import { useId, type ReactNode } from 'react'

interface Props {
  title: string
  /** The values in effect, said under the name so the fold need not be opened to read them. */
  values?: ReactNode
  /** Extra classes beside `fold`, the box every fold in the builder shares. */
  className?: string
  /** For a fold the page also opens itself; left out, the reader alone opens and closes it. */
  isOpen?: boolean
  onToggle?: (isOpen: boolean) => void
  children: ReactNode
}

/**
 * The builder's one closed box: a line with its name, the values in effect and a chevron, opening to what it holds.
 * The name is plain text named onto the box (aria-labelledby): a heading inside <summary> is flattened by its button
 * role in VoiceOver and Safari, so it never reached heading navigation anyway.
 */
export function Fold({ title, values, className, isOpen, onToggle, children }: Props) {
  const titleId = useId()
  return (
    <details className={className ? `fold ${className}` : 'fold'} aria-labelledby={titleId} open={isOpen} onToggle={(e) => onToggle?.(e.currentTarget.open)}>
      <summary className="fold__line">
        <span className="fold__text">
          <span className="fold__title" id={titleId}>{title}</span>
          {values !== undefined && <span className="fold__values">{values}</span>}
        </span>
        <ChevronDown size={20} aria-hidden="true" className="fold__chev" />
      </summary>
      <div className="fold__body">{children}</div>
    </details>
  )
}
