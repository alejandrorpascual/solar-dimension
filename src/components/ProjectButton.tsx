import { ChevronDown } from 'lucide-react'
import { useLocale } from '../hooks/useLocale'
import { tr } from '../i18n'

/** Names the open project in the header and opens every saved one in the side panel. */
export function ProjectButton({ name, count, onOpen }: { name: string; count: number; onOpen: () => void }) {
  const { t } = useLocale()
  return (
    <button type="button" className="chip project-open" aria-haspopup="dialog" aria-label={tr(t, 'openProjects', { name, count })} onClick={onOpen}>
      <span className="project-open__name">{name}</span>
      <ChevronDown size={14} aria-hidden="true" className="project-open__chev" />
    </button>
  )
}
