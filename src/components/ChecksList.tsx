import { Check, Info, TriangleAlert } from 'lucide-react'
import { tr, type Dictionary } from '../i18n'
import type { CheckStatus, KitCheck } from '../lib/kit-checks'
import { CHECKS_ID } from './ChecksAttention'
import { Fold } from './Fold'
import { keepUnits } from './keep-units'
import type { VoltageAdvice } from './voltage-advice'

/** A pass or attention mark that always carries its own word for screen readers. */
export function CheckMark({ status, t }: { status: CheckStatus; t: Dictionary }) {
  const Icon = status === 'pass' ? Check : TriangleAlert
  return (
    <span className={`cmark cmark--${status}`} role="img" aria-label={status === 'pass' ? t.ui.checkPass : t.ui.checkWarn}>
      <Icon size={13} strokeWidth={3} aria-hidden="true" />
    </span>
  )
}

function CheckRows({ checks, t }: { checks: readonly KitCheck[]; t: Dictionary }) {
  return (
    <ul className="checks__list">
      {checks.map((c) => (
        <li key={c.id} className={`check check--${c.status}`}>
          <CheckMark status={c.status} t={t} />
          <div className="check__body">
            <span className="check__name">{c.name}</span>
            {c.lines.map((line, i) => <span key={`${c.id}-${i}`} className="check__line">{keepUnits(line)}</span>)}
          </div>
        </li>
      ))}
    </ul>
  )
}

/** A warning no check owns, ready to print. */
export interface KitNote { key: string; text: string }

/** What no check covers but a buyer should still read. Its mark is not a failing check's, which the rail counts. */
function NoteRows({ notes, t }: { notes: readonly KitNote[]; t: Dictionary }) {
  return (
    <div className="checks__notes" role="status">
      <h2 className="list__title">{t.ui.sheetNotes}</h2>
      <ul className="checks__list">
        {notes.map((n) => (
          <li key={n.key} className="check check--note">
            <span className="cmark cmark--note" role="img" aria-label={t.ui.checkNote}><Info size={18} aria-hidden="true" /></span>
            <span className="check__line">{keepUnits(n.text)}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}

interface Props {
  checks: readonly KitCheck[]
  notes?: readonly KitNote[]
  t: Dictionary
  /** The way to the battery voltage, right under the lines that advise changing it; given only while one does. */
  voltage?: { from: VoltageAdvice; onChange: () => void }
}

/**
 * The engineering checks under the parts list, then the notes. When every check passes they fold to one line that
 * opens; when any needs an installer's eye the whole list stays out, so nothing that needs attention is a press away.
 * The notes are never folded, for the same reason.
 */
export function ChecksList({ checks, notes = [], t, voltage }: Props) {
  const hasNotes = notes.length > 0
  if (checks.length === 0 && !hasNotes) return null
  const isAllPass = checks.every((c) => c.status === 'pass')
  const voltageButton = voltage && <button type="button" className="btn btn--plain" onClick={voltage.onChange}>{t.ui.changeVoltage}</button>
  return (
    <section className="checks" aria-label={t.ui.checks} id={CHECKS_ID} tabIndex={-1}>
      {isAllPass && checks.length > 0 && (
        <Fold title={t.ui.checks} values={tr(t, 'checksAllPass', { count: checks.length })}>
          <CheckRows checks={checks} t={t} />
        </Fold>
      )}
      {(!isAllPass || hasNotes) && (
        <div className="tile-card">
          {!isAllPass && (
            <>
              <h2 className="list__title">{t.ui.checks}</h2>
              <CheckRows checks={checks} t={t} />
              {voltage?.from === 'check' && voltageButton}
            </>
          )}
          {hasNotes && <NoteRows notes={notes} t={t} />}
          {voltage?.from === 'note' && voltageButton}
        </div>
      )}
    </section>
  )
}
