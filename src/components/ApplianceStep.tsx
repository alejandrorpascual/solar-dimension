import { Mic } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useCatalog } from '../hooks/useCatalog'
import { useHeightProperty } from '../hooks/useHeightProperty'
import { useLocale } from '../hooks/useLocale'
import { loadCount, tr, type Dictionary } from '../i18n'
import { fmtW } from '../i18n/format'
import { rowsOf, type GridEntry } from '../lib/appliance-groups'
import { matchesQuery, searchTexts } from '../lib/appliance-search'
import { CATEGORIES, forPicker, type CatalogItem, type Category, type CompressorType } from '../lib/catalog'
import { isWholeHome } from '../lib/home-use'
import { dutyHint } from '../lib/load-kinds'
import type { Project, Store } from '../lib/schema'
import { catalog } from '../lib/sizing'
import { selectItems } from '../lib/sizing/loads'
import { currentProject, hasSameLoads, removeCustom, setDutyIn, setQty, takeBack } from '../lib/store'
import { ApplianceCard } from './ApplianceCard'
import { CustomApplianceForm } from './CustomApplianceForm'
import { Fold } from './Fold'
import { HomeReadingFold } from './HomeReadingFold'
import { ListNote } from './ListNote'
import { RoomNav, roomName, RoomSelect, type Room } from './RoomNav'
import { UnreadCustomNote } from './UnreadCustomNote'

/** Read by appliances.css, which keeps focus clear of the search row stuck to the top; it wraps, so its height varies. */
const FIND_HEIGHT_PROPERTY = '--find-h'

const AC_HEADERS: Record<CompressorType, { title: 'acInverter' | 'acConventional'; help: 'acInverterHelp' | 'acConventionalHelp' }> = {
  inverter: { title: 'acInverter', help: 'acInverterHelp' },
  conventional: { title: 'acConventional', help: 'acConventionalHelp' },
}

function AcHeader({ acType, t }: { acType: CompressorType; t: Dictionary }) {
  const keys = AC_HEADERS[acType]
  return (
    <li className="list__group">
      <h3 className="list__group-title">{t.ui[keys.title]}</h3>
      <p className="hint">{t.ui[keys.help]}</p>
    </li>
  )
}

/** Inside an AC group the header names the compressor type, so the row only needs the size. */
const acSizeTitle = (t: Dictionary, tons: number) => tr(t, tons === 1 ? 'acSizeOne' : 'acSizeMany', { tons, btu: tons * 12 })

const NO_IDS: ReadonlySet<string> = new Set()

interface Props { store: Store; commit: (s: Store) => void; onAnnounce: (message: string) => void; onHouse: () => void }

/** Step 1: the list, the rooms to add from, a search over all of them, and a form for what none of them has. */
export function ApplianceStep({ store, commit, onAnnounce, onHouse }: Props) {
  const { t, locale } = useLocale()
  const appliances = useCatalog()
  const project = currentProject(store)
  const [room, setRoom] = useState<Room>('list')
  const [query, setQuery] = useState('')
  const [isCustomOpen, setCustomOpen] = useState(false)
  const allItems = catalog(forPicker(appliances), project.custom)
  const isAdded = (a: CatalogItem) => (project.qty[a.id] ?? 0) > 0
  const added = allItems.filter(isAdded)
  // A row taken off the list stays in it, at none, until another room is opened: a slip is one press to put right.
  const [kept, setKept] = useState<ReadonlySet<string>>(NO_IDS)
  // The project before it was started over or its list replaced, and the one that took its place: Undo lasts until the next edit.
  const [swap, setSwap] = useState<{ before: Project; after: Project } | null>(null)
  const replaceList = (next: Store) => {
    setSwap({ before: project, after: currentProject(next) })
    setKept(NO_IDS)
    commit(next)
  }
  const undoSwap = swap && hasSameLoads(swap.after, project) ? () => {
    setSwap(null)
    setKept(NO_IDS)
    commit(takeBack(store, swap.before))
  } : null
  const setCount = (id: string, n: number) => {
    if (n <= 0) setKept(new Set([...kept, id]))
    commit(setQty(store, id, n))
  }
  // A room picked over a typed word replaces it: the two never narrow each other unseen.
  const pickRoom = (next: Room) => {
    setKept(NO_IDS)
    setRoom(next)
    setQuery('')
  }
  const needle = query.trim()
  const isSearch = needle !== ''
  // A typed word looks through every room; clearing it brings the open one back.
  const inRoom = (a: CatalogItem) => isSearch || (room === 'list' ? isAdded(a) || kept.has(a.id) : a.cat === room)
  const items = allItems.filter((a) => inRoom(a) && matchesQuery(needle, searchTexts(t, a)))
  // The added appliances as the engine sizes them, for their duty in effect and the watts they add up to.
  const selected = selectItems(allItems, project.qty, project.hours, project.dutyOverrides)
  const selectedById = new Map(selected.map((i) => [i.id, i]))
  const shown = items.flatMap((a) => selectedById.get(a.id) ?? [])
  const countIn = (cat: Category) => added.filter((a) => a.cat === cat).length
  const counts = { list: added.length, ...Object.fromEntries(CATEGORIES.map((c) => [c, countIn(c)])) } as Record<Room, number>

  // The list can shrink under a search row stuck to the top of the screen: its results start right under that row.
  const findRef = useRef<HTMLDivElement>(null)
  const listRef = useRef<HTMLDivElement>(null)
  useHeightProperty(findRef, FIND_HEIGHT_PROPERTY)
  useEffect(() => {
    const top = listRef.current?.getBoundingClientRect().top ?? 0
    const find = findRef.current
    const rowHeight = find && getComputedStyle(find).position === 'sticky' ? find.offsetHeight : 0
    if (top < rowHeight) window.scrollBy(0, top - rowHeight)
  }, [room, needle])
  const isEmpty = items.length === 0
  const emptyText = isSearch ? t.ui.nothingMatches : room === 'Custom' ? t.ui.customEmpty : t.ui.emptyListTitle
  useEffect(() => {
    if (isEmpty) onAnnounce(emptyText)
  }, [isEmpty, emptyText, onAnnounce])
  const openCustom = () => {
    setCustomOpen(true)
    requestAnimationFrame(() => document.querySelector<HTMLElement>('.custom input')?.focus())
  }

  const renderEntry = (entry: GridEntry) => {
    if (entry.kind === 'acHeader') return <AcHeader key={`h-${entry.acType}`} acType={entry.acType} t={t} />
    const { item } = entry
    const qty = project.qty[item.id] ?? 0
    return (
      <ApplianceCard
        key={item.id}
        item={item}
        title={entry.isGrouped && item.tons ? acSizeTitle(t, item.tons) : undefined}
        qty={qty}
        onInc={() => setCount(item.id, qty + 1)}
        onSet={(n) => setCount(item.id, n)}
        onRemove={item.isCustom || isWholeHome(item) ? () => commit(removeCustom(store, item.id)) : undefined}
        duty={dutyHint(item, project.dutyOverrides, selectedById.get(item.id))}
        selected={selectedById.get(item.id)}
        onDuty={(d) => commit(setDutyIn(store, project.id, item.id, d))}
      />
    )
  }

  return (
    <div className="appliances">
      <div className={`hentry${added.length === 0 ? ' hentry--calls' : ''}`}>
        <span className="hentry__icon" aria-hidden="true"><Mic size={22} /></span>
        <p className="hentry__text"><strong>{t.house.entryTitle}</strong> {t.house.entryText}</p>
        <button type="button" className="btn btn--primary" onClick={onHouse}>
          <span className="hentry__long">{t.house.entryButton}</span>
          <span className="hentry__short"><Mic size={18} aria-hidden="true" />{t.house.entryShort}</span>
        </button>
      </div>
      <UnreadCustomNote store={store} commit={commit} />
      <HomeReadingFold store={store} onUse={(next, name) => { pickRoom('list'); replaceList(next); onAnnounce(tr(t, 'measureUsed', { name })) }} />
      <ListNote store={store} onReplace={replaceList} onUndo={undoSwap} />
      <div className="picker">
        <RoomNav room={isSearch ? null : room} counts={counts} onPick={pickRoom} />
        <div className="picker__main">
          <div ref={findRef} className="find">
            <RoomSelect room={isSearch ? null : room} counts={counts} onPick={pickRoom} />
            <input className="in" type="search" aria-label={t.ui.search} placeholder={t.ui.search} value={query} onChange={(e) => setQuery(e.target.value)} />
          </div>
          <div ref={listRef} className="list">
            <div className="list__head">
              <h2 className="list__title">{isSearch ? t.ui.searchResults : roomName(t, room)}</h2>
              {shown.length > 0 && (
                <span className="list__sum">
                  {tr(t, 'listSum', { appliances: loadCount(t, shown), w: fmtW(shown.reduce((n, i) => n + i.totalWatts, 0), locale) })}
                </span>
              )}
            </div>
            {added.length > 0 && <button type="button" className="btn skip-link" onClick={skipToNext}>{t.ui.skipList}</button>}
            {!isEmpty && <ul className="list__rows">{rowsOf(items, isSearch || room === 'list').map(renderEntry)}</ul>}
            {isEmpty && (
              <div className="tile-card">
                <p className="list__empty">{emptyText}</p>
                {!isSearch && room === 'list'
                  ? <p className="muted">{t.ui.emptyListText}</p>
                  : <button type="button" className="linkbtn" onClick={openCustom}>{t.ui.customAddLink}</button>}
              </div>
            )}
          </div>
          <Fold className="custom-fold" title={t.ui.customTitle} values={t.ui.customHelp} isOpen={isCustomOpen} onToggle={setCustomOpen}>
            <CustomApplianceForm store={store} commit={commit} onAdded={(name) => onAnnounce(tr(t, 'customAdded', { name }))} />
          </Fold>
        </div>
      </div>
    </div>
  )
}

/** The way on is in the rail or in the bar at the foot of the screen, whichever this width shows. */
function skipToNext(): void {
  const next = [...document.querySelectorAll<HTMLElement>('[data-step-next]')].find((el) => el.offsetParent !== null)
  next?.focus()
}
