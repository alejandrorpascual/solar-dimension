import { useLocale } from '../hooks/useLocale'
import type { Dictionary } from '../i18n'
import { CATEGORIES, type Category } from '../lib/catalog'

/** What the list shows: everything on it, or one part of the catalog. */
export type Room = 'list' | Category
const ROOMS: readonly Room[] = ['list', ...CATEGORIES]

export const roomName = (t: Dictionary, room: Room): string => (room === 'list' ? t.ui.yourList : t.categories[room])

interface Props {
  /** null while a search looks through every room. */
  room: Room | null
  /** How many appliances of each room are on the list. */
  counts: Readonly<Record<Room, number>>
  onPick: (room: Room) => void
}

/** The rooms as a column, each with how much of it is on the list. RoomSelect stands in where the step has no width for it (appliances.css). */
export function RoomNav({ room, counts, onPick }: Props) {
  const { t } = useLocale()
  return (
    <nav className="rooms" aria-label={t.ui.rooms}>
      {ROOMS.map((r) => (
        <button key={r} type="button" className={`room${r === room ? ' room--on' : ''}`} aria-pressed={r === room} onClick={() => onPick(r)}>
          <span>{roomName(t, r)}</span>
          {counts[r] > 0 && <span className="room__n">{counts[r]}</span>}
        </button>
      ))}
    </nav>
  )
}

/** The same rooms in one select, beside the search. */
export function RoomSelect({ room, counts, onPick }: Props) {
  const { t } = useLocale()
  const withCount = (r: Room) => (counts[r] > 0 ? `${roomName(t, r)} (${counts[r]})` : roomName(t, r))
  return (
    <select className="in rooms-select" aria-label={t.ui.categoryFilter} value={room ?? ''} onChange={(e) => onPick(e.target.value as Room)}>
      {room === null && <option value="" disabled>{t.ui.searchResults}</option>}
      {ROOMS.map((r) => <option key={r} value={r}>{withCount(r)}</option>)}
    </select>
  )
}
