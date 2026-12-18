import { X } from 'lucide-react'
import type { Ref } from 'react'
import { Heading } from 'react-aria-components'

interface Props {
  title: string
  closeLabel: string
  onClose: () => void
  /** For a dialog that moves focus to its title when its content changes. */
  titleRef?: Ref<HTMLHeadingElement>
}

/** A .qdialog's title and Close, pinned over the content while it scrolls, as the projects drawer pins its own. */
export function DialogHead({ title, closeLabel, onClose, titleRef }: Props) {
  return (
    <div className="qdialog__head">
      <Heading slot="title" ref={titleRef} tabIndex={titleRef ? -1 : undefined} className="qdialog__title">{title}</Heading>
      <button type="button" className="qdialog__close" aria-label={closeLabel} onClick={onClose}><X size={16} aria-hidden="true" /></button>
    </div>
  )
}
