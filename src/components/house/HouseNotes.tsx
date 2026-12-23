import { useLocale } from '../../hooks/useLocale'
import { trh, type Dictionary, type HouseKey, type Locale } from '../../i18n'
import { fmtList } from '../../i18n/format'
import type { HouseNote } from '../../lib/house/flow'
import { acSizeText, typicalText } from '../../lib/house/heard-lines'

const PLAIN: Record<Exclude<HouseNote['kind'], 'unsized' | 'typical' | 'said' | 'capped' | 'volts' | 'unverified'>, HouseKey> = {
  nothing: 'noteNothing', needs_use: 'noteNeedsUse', table: 'noteTable', your_limit: 'noteYourLimit', too_fast: 'noteTooFast', daily_limit: 'noteDailyLimit', file: 'noteFile', busy: 'noteBusy',
  mic_blocked: 'noteMicBlocked', mic_failed: 'noteMicFailed', mic_paused: 'noteMicPaused', mic_full: 'noteMicFull',
}

function noteText(note: HouseNote, t: Dictionary, locale: Locale): string {
  if (note.kind === 'unsized') return trh(t, 'noteUnsized', { names: fmtList(note.names, locale) })
  if (note.kind === 'typical') return trh(t, 'noteTypical', { list: note.loads.map((l) => `${l.name}, ${typicalText(t, l, locale)}`).join('; ') })
  if (note.kind === 'said') return note.text
  if (note.kind === 'capped') return trh(t, 'noteCapped', { size: acSizeText(t, note.tons, locale) })
  if (note.kind === 'volts') return trh(t, 'noteVolts', { volts: note.volts })
  if (note.kind === 'unverified') return t.house.verifyTitle
  return t.house[PLAIN[note.kind]]
}

/** What the last message left undone, and why. In a region of its own that is always there, so it is read out. */
export function HouseNotes({ notes }: { notes: readonly HouseNote[] }) {
  const { t, locale } = useLocale()
  return (
    <div className="hnotes" role="status">
      {notes.map((note, i) => <p key={`${note.kind} ${i}`} className="warn">{noteText(note, t, locale)}</p>)}
    </div>
  )
}
