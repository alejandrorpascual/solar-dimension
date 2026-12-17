import { useRef } from 'react'
import { useHeightProperty } from '../hooks/useHeightProperty'
import { useLocale } from '../hooks/useLocale'
import { coversAsked, runtimeHours, runtimeVerdict } from '../lib/runtime-text'
import type { SizingResult } from '../lib/sizing'
import { keepUnits } from './keep-units'
import { RuntimeFigure } from './RuntimeMeter'
import { StepActions, type StepActionsProps } from './StepActions'

/**
 * Read by shell.css and quotes.css, which leave that much room under the page and above the bar for it. It is not a
 * constant: the line wraps on a narrow phone and makes the bar taller. Zero where the rail takes the bar's place.
 */
const FOOTER_HEIGHT_PROPERTY = '--footer-h'

/** The rail's short form on screens too narrow to keep it beside the page: the runtime, and the way on. */
export function WizardFooter({ result, ...actions }: StepActionsProps & { result: SizingResult }) {
  const { t } = useLocale()
  const element = useRef<HTMLElement>(null)
  useHeightProperty(element, FOOTER_HEIGHT_PROPERTY)
  const hours = runtimeHours(result)
  return (
    <footer className="footer" ref={element}>
      <div className="footer__line">
        {hours === null
          ? <span className="footer__note">{t.ui.stepLocked}</span>
          : (
            <>
              <RuntimeFigure hours={hours} />
              <span className={`footer__note${coversAsked(hours, result.hours) ? '' : ' footer__note--short'}`}>{keepUnits(runtimeVerdict(t, hours, result.hours))}</span>
            </>
          )}
      </div>
      <StepActions {...actions} />
    </footer>
  )
}
