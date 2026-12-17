import { useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from 'react'
import { Dialog, Modal, ModalOverlay } from 'react-aria-components'
import { printPages, type PrintPage } from '../client/export-file'
import { useLocale } from '../hooks/useLocale'
import { tr } from '../i18n'
import { DialogHead } from './DialogHead'
import { SHEET_WIDTH } from './KitSheet'

/** Below this the sheet's small print is unreadable; a narrower screen scrolls the pages sideways instead. */
const MIN_READABLE_SCALE = 0.7

interface Props {
  isOpen: boolean
  onOpenChange: (open: boolean) => void
  /** PNG is one long image; PDF and CSV show the sheet the way the PDF prints it. */
  isImage: boolean
  /** The panel's sheet, already laid out: pages are cut where the PDF cuts it. */
  source: RefObject<HTMLDivElement | null>
  /** The same sheet without a ref, drawn once per page. */
  children: ReactNode
}

interface Layout { pages: PrintPage[]; pageHeight: number }

function layoutOf(node: HTMLDivElement | null, isImage: boolean): Layout {
  if (!node) return { pages: [], pageHeight: 0 }
  if (isImage) return { pages: [{ start: 0, end: node.offsetHeight, top: 0 }], pageHeight: node.offsetHeight }
  return printPages(node)
}

/** The sheet at reading size, page by page as it will print (or as the one image it will be shared as). */
export function SheetPreview({ isOpen, onOpenChange, isImage, source, children }: Props) {
  const { t } = useLocale()
  return (
    <ModalOverlay className="qdialog__overlay" isOpen={isOpen} onOpenChange={onOpenChange} isDismissable>
      <Modal className="qdialog pvw">
        <Dialog className="qdialog__body">
          {({ close }) => (
            <>
              <DialogHead title={t.ui.previewTitle} closeLabel={t.ui.close} onClose={close} />
              <Pages layout={layoutOf(source.current, isImage)} isImage={isImage}>{children}</Pages>
            </>
          )}
        </Dialog>
      </Modal>
    </ModalOverlay>
  )
}

/** Each page draws the whole sheet shifted to its slice, with white above and below the slice, as the PDF does. */
function Pages({ layout, isImage, children }: { layout: Layout; isImage: boolean; children: ReactNode }) {
  const { t } = useLocale()
  const boxRef = useRef<HTMLDivElement>(null)
  const [scale, setScale] = useState(1)
  const [isOverflowing, setOverflowing] = useState(false)
  // Before paint, so the dialog never shows a frame at the wrong size.
  useLayoutEffect(() => {
    const box = boxRef.current
    if (!box || typeof ResizeObserver === 'undefined') return
    const measure = () => {
      const fit = box.clientWidth / SHEET_WIDTH
      setScale(Math.max(MIN_READABLE_SCALE, Math.min(1, fit)))
      setOverflowing(fit < MIN_READABLE_SCALE)
    }
    const observer = new ResizeObserver(measure)
    observer.observe(box)
    measure()
    return () => observer.disconnect()
  }, [])

  const count = layout.pages.length
  return (
    <>
      {/* The pages are pictures of the sheet, hidden from assistive tech; this copy gives it its headings and tables once. */}
      <div className="visually-hidden">{children}</div>
      {/* Wider than the dialog, the pages scroll sideways: as a focusable region the arrow keys reach all of them. */}
      <div ref={boxRef} className="pvw__pages" {...(isOverflowing ? { tabIndex: 0, role: 'region', 'aria-label': t.ui.previewTitle } : {})}>
        {layout.pages.map((page, i) => (
          <figure key={page.start} className="pvw__item">
            <div className="pvw__page" style={{ width: SHEET_WIDTH * scale, height: layout.pageHeight * scale }} aria-hidden="true">
              <div className="pvw__frame" style={{ height: layout.pageHeight, transform: `scale(${scale})` }}>
                <div className="pvw__sheet" style={{ top: page.top - page.start }}>{children}</div>
                <div className="pvw__mask" style={{ top: 0, height: page.top }} />
                <div className="pvw__mask" style={{ top: page.top + page.end - page.start, bottom: 0 }} />
              </div>
            </div>
            <figcaption className="pvw__caption">{isImage ? t.ui.previewImage : tr(t, 'previewPage', { page: i + 1, pages: count })}</figcaption>
          </figure>
        ))}
      </div>
    </>
  )
}
