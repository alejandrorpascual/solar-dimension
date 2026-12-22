import { Undo2, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useHouse } from '../../hooks/useHouse'
import { useLocale } from '../../hooks/useLocale'
import { hasOwnLoads, nextQuestion } from '../../lib/house/apply-turn'
import type { HouseEntry } from '../../lib/house/flow'
import { houseSpots } from '../../lib/house/spots'
import { runtimeStatus } from '../../lib/runtime-text'
import type { Store } from '../../lib/schema'
import { hasPanels, type SizingResult } from '../../lib/sizing'
import { setQtyIn, currentProject } from '../../lib/store'
import { useHouseDraft } from './HouseComposer'
import { HouseItems } from './HouseItems'
import { HouseNotes } from './HouseNotes'
import { HouseScene } from './HouseScene'
import { HouseUpload } from './HouseUpload'
import { AskSheet, ConfirmSheet, FittedSheet, KitSheet, QuestionSheet, type SheetProps } from './HouseSheets'

interface Props {
  store: Store
  commit: (s: Store) => void
  result: SizingResult
  entry: HouseEntry
  /** Opened by a press, not by loading the page: focus follows it in. */
  takesFocus: boolean
  onClose: () => void
  onByHand: () => void
  onFullKit: () => void
}

const NO_SPOTS = { spots: [], others: [] }

/**
 * The house with the power out: what the person says to keep on lights up in it, the app asks what is missing one thing
 * at a time, then the kit goes in and is drawn. It edits the open project itself, so closing it loses nothing.
 */
export function HouseAssistant({ store, commit, result, entry, takesFocus, onClose, onByHand, onFullKit }: Props) {
  const { t, locale } = useLocale()
  const house = useHouse(store, commit, entry)
  const draft = useHouseDraft(house)
  const { flow, project } = house
  // The pills that were pressed, while the list of what is on is open.
  const [opened, setOpened] = useState<string[] | null>(null)
  const hasLoads = hasOwnLoads(project, flow.pending)
  // Emptied from the list itself: the next thing named must not open it again.
  if (opened !== null && !hasLoads) setOpened(null)
  const isListOpen = opened !== null && hasLoads
  const { phase } = flow
  const shown = isListOpen ? 'items' : phase.name
  const isKitIn = (phase.name === 'fitted' || phase.name === 'kit') && !result.empty
  const question = nextQuestion(flow.pending)

  const headingRef = useRef<HTMLHeadingElement>(null)
  const place = shown === 'question' ? `question ${question}` : shown
  const lastPlace = useRef(takesFocus ? '' : place)
  useEffect(() => {
    if (lastPlace.current === place) return
    lastPlace.current = place
    headingRef.current?.focus()
  }, [place])

  // These sheets have no microphone to show that it is still on.
  const { stop } = draft
  const hasMicrophone = shown === 'ask' || shown === 'question'
  useEffect(() => { if (!hasMicrophone) stop() }, [hasMicrophone, stop])

  const close = () => {
    draft.stop()
    onClose()
  }
  const props: SheetProps = { house, draft, result, headingRef }
  return (
    <div className={`house house--${shown}${isKitIn && !isListOpen ? ' house--lime' : ''}`}>
      <header className="house__head">
        <button type="button" className="house__b" aria-label={t.house.close} onClick={close}><X size={20} aria-hidden="true" /></button>
        <p className="house__name">{t.house.title}</p>
        <button type="button" className="house__b" aria-label={t.house.undo} disabled={!house.canUndo} onClick={house.undo}><Undo2 size={20} aria-hidden="true" /></button>
      </header>
      <section className="house__night" aria-label={t.house.title}>
        <HouseScene
          spots={hasLoads ? houseSpots(result.items, t, locale) : NO_SPOTS} isAskingAc={flow.pending.acs.length > 0}
          kit={isKitIn ? { panels: hasPanels(result) ? (result.solar?.panels ?? 0) : 0 } : null} onOpen={setOpened}
        />
      </section>
      <main className="hsheet" aria-busy={house.isThinking}>
        <HouseNotes notes={flow.notes} />
        {house.upload && (shown === 'ask' || shown === 'question' || shown === 'confirm') && <HouseUpload upload={house.upload} />}
        {isListOpen && (
          <>
            <div className="hsheet__body">
              <h1 ref={headingRef} tabIndex={-1} className="hsheet__title hsheet__title--sm">{t.house.itemsTitle}</h1>
              <HouseItems key={opened.join()} items={result.items} first={opened} onQty={(id, n) => house.edit(currentProject(setQtyIn(store, project.id, id, n)))} />
            </div>
            <div className="hsheet__foot"><button type="button" className="btn btn--primary" onClick={() => setOpened(null)}>{t.house.done}</button></div>
          </>
        )}
        {shown === 'ask' && <AskSheet {...props} isEmpty={!hasLoads} onByHand={onByHand} />}
        {shown === 'question' && <QuestionSheet {...props} />}
        {!isListOpen && phase.name === 'confirm' && <ConfirmSheet {...props} turn={phase.turn} />}
        {shown === 'fitted' && <FittedSheet {...props} />}
        {shown === 'kit' && <KitSheet {...props} onFullKit={onFullKit} />}
        <p className={house.isThinking ? 'hsheet__thinking' : 'visually-hidden'} role="status">
          {house.isThinking ? t.house.thinking : shown === 'kit' ? runtimeStatus(t, result, locale) : ''}
        </p>
      </main>
    </div>
  )
}
