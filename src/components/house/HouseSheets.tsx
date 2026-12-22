import { Mic } from 'lucide-react'
import type { Ref } from 'react'
import { useCatalog } from '../../hooks/useCatalog'
import type { House } from '../../hooks/useHouse'
import { useLocale } from '../../hooks/useLocale'
import { applianceName, hoursText, trh } from '../../i18n'
import { heardLines } from '../../lib/house/heard-lines'
import type { HouseTurn } from '../../lib/house/turn'
import { coversAsked, runtimeHours, runtimeVerdict } from '../../lib/runtime-text'
import { hasPanels, type SizingResult } from '../../lib/sizing'
import { clampQty } from '../../lib/store'
import { HOURS_MAX } from '../../lib/schema'
import { keepUnits } from '../keep-units'
import { KitScene } from '../kit-scene/KitScene'
import { RuntimeFigure } from '../RuntimeMeter'
import { AttachButton, TalkControls, TypeBar, type HouseDraft } from './HouseComposer'
import { HouseGate, useCanTalk } from './HouseGate'
import { HouseOptions, useAsked } from './HouseQuestion'
import { nextQuestion } from '../../lib/house/apply-turn'

export interface SheetProps {
  house: House
  draft: HouseDraft
  result: SizingResult
  /** Focused when the sheet changes, so a screen reader announces it. */
  headingRef: Ref<HTMLHeadingElement>
}

export function AskSheet({ house, draft, headingRef, isEmpty, onByHand }: SheetProps & { isEmpty: boolean; onByHand: () => void }) {
  const { t } = useLocale()
  const canTalk = useCanTalk()
  const isTypeBar = draft.isTyping || !draft.canListen
  return (
    <>
      <div className="hsheet__body">
        <h1 ref={headingRef} tabIndex={-1} className="hsheet__title">{isEmpty ? t.house.askTitle : t.house.askMoreTitle}</h1>
        {!isTypeBar && draft.text ? <p className="hsheet__said">{draft.text}</p> : <p className="hsheet__example">{draft.isListening ? t.house.listening : t.house.askExample}</p>}
      </div>
      <div className="hsheet__foot">
        {!canTalk && <HouseGate onByHand={onByHand} />}
        {canTalk && (isTypeBar ? <TypeBar draft={draft} isBusy={house.isThinking} hasFocus={draft.isTyping} /> : <TalkControls draft={draft} isBusy={house.isThinking} />)}
        {!isEmpty && !draft.isListening && <button type="button" className="linkbtn hsheet__back" onClick={house.showKit}>{t.house.backToKit}</button>}
      </div>
    </>
  )
}

export function QuestionSheet({ house, draft, headingRef }: SheetProps) {
  const { t } = useLocale()
  const canTalk = useCanTalk()
  const question = nextQuestion(house.flow.pending)
  const asked = useAsked(question, house.flow.pending)
  if (!asked) return null
  const photoLabel = question === 'homePeak' ? t.house.peakPhoto : question === 'acSize' || question === 'acType' ? t.house.labelPhoto : null
  return (
    <>
      <div className="hsheet__body">
        <h1 ref={headingRef} tabIndex={-1} className="hsheet__title hsheet__title--sm">{asked.title}</h1>
        {asked.hint && <p className="muted">{asked.hint}</p>}
        <HouseOptions options={asked.options} house={house} />
        {question === 'homePeak' && <button type="button" className="linkbtn hsheet__back" disabled={house.isThinking} onClick={house.nameInstead}>{t.house.nameInstead}</button>}
        {photoLabel && canTalk && <AttachButton draft={draft} isBusy={house.isThinking} className="btn hsheet__photo" label={photoLabel} />}
      </div>
      {canTalk && <div className="hsheet__foot"><TypeBar draft={draft} isBusy={house.isThinking} /></div>}
    </>
  )
}

export function ConfirmSheet({ house, draft, headingRef, turn }: SheetProps & { turn: HouseTurn }) {
  const { t, locale } = useLocale()
  const items = useCatalog()
  return (
    <>
      <div className="hsheet__body">
        <h1 ref={headingRef} tabIndex={-1} className="hsheet__title hsheet__title--sm">{t.house.confirmTitle}</h1>
        <dl className="hheard">
          {heardLines(turn, items, t, locale).map((l, i) => <div key={`${l.name} ${i}`}><dt>{l.name}</dt><dd>{keepUnits(l.figure)}</dd></div>)}
        </dl>
        <p className="muted">{t.house.confirmHint}</p>
      </div>
      <div className="hsheet__foot hsheet__foot--row">
        <button type="button" className="btn btn--primary" onClick={house.confirm}>{t.house.confirmYes}</button>
        <button type="button" className="btn" onClick={() => { house.reject(); draft.restore() }}>{t.house.confirmNo}</button>
      </div>
    </>
  )
}

export function FittedSheet({ house, result, headingRef }: SheetProps) {
  const { t } = useLocale()
  const hours = hoursText(t, result.hours)
  const runs = runtimeHours(result)
  const text = runs === null || !coversAsked(runs, result.hours) ? 'fittedShort' : hasPanels(result) ? 'fittedPanels' : 'fittedNoPanels'
  return (
    <>
      <div className="hsheet__body">
        <h1 ref={headingRef} tabIndex={-1} className="hsheet__title">{t.house.fittedTitle}</h1>
        <p className="hsheet__line">{keepUnits(trh(t, text, { hours }))}</p>
      </div>
      <div className="hsheet__foot"><button type="button" className="btn btn--primary" onClick={house.showKit}>{t.house.showKit}</button></div>
    </>
  )
}

const HOURS_STEP = 2

/** The answer: how long it runs, the kit drawn as it will stand, and the changes most worth trying. */
export function KitSheet({ house, draft, result, headingRef, onFullKit }: SheetProps & { onFullKit: () => void }) {
  const { t } = useLocale()
  const catalog = useCatalog()
  const canTalk = useCanTalk()
  const { project } = house
  const runs = runtimeHours(result)
  // The one that weighs most in the kit: the AC when there is one, else whatever draws the most.
  const heaviest = [...result.items].sort((a, b) => Number(Boolean(b.acType)) - Number(Boolean(a.acType)) || b.totalWatts - a.totalWatts)[0]
  const longer = project.hours + HOURS_STEP
  return (
    <>
      <div className="hsheet__body hsheet__body--kit">
        <h1 ref={headingRef} tabIndex={-1} className="hsheet__answer">
          {runs !== null && <RuntimeFigure hours={runs} />}
          <span className="hsheet__line">{runs === null ? t.ui.noLoadTitle : keepUnits(runtimeVerdict(t, runs, result.hours))}</span>
        </h1>
        <KitScene result={result} />
        <div className="hs">
          {longer <= HOURS_MAX && <button type="button" className="chip hlime" onClick={() => house.edit({ ...project, hours: longer })}>{trh(t, 'makeItHours', { hours: hoursText(t, longer) })}</button>}
          {heaviest && result.items.length > 1 && (
            <button type="button" className="chip hlime" onClick={() => house.edit({ ...project, qty: { ...project.qty, [heaviest.id]: clampQty(0) } })}>
              {trh(t, 'leaveOut', { name: heaviest.acType ? t.house.pillAc : applianceName(t, catalog.find((c) => c.id === heaviest.id) ?? heaviest) })}
            </button>
          )}
        </div>
      </div>
      <div className="hsheet__foot hsheet__foot--row">
        <button type="button" className="btn btn--primary hsheet__main" onClick={onFullKit}>{t.house.fullKit}</button>
        <button
          type="button" className="btn hlime hsheet__mic" aria-label={t.house.sayChange}
          onClick={() => {
            house.askMore()
            if (canTalk && draft.canListen) draft.listen()
          }}
        ><Mic size={22} aria-hidden="true" /></button>
      </div>
    </>
  )
}
