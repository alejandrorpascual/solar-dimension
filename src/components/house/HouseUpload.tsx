import { FileSpreadsheet, X } from 'lucide-react'
import { useRef } from 'react'
import type { Upload } from '../../hooks/useHouse'
import { useLocale } from '../../hooks/useLocale'

/** The photo or table last sent, small beside what was made of it. A photo opens large, to check its figures by. */
export function HouseUpload({ upload }: { upload: Upload }) {
  const { t } = useLocale()
  const large = useRef<HTMLDialogElement>(null)
  if (!upload.isPhoto) return <p className="hupload"><FileSpreadsheet size={20} aria-hidden="true" /><span className="hupload__name">{upload.name}</span></p>
  return (
    <>
      <button type="button" className="hupload" onClick={() => large.current?.showModal()}>
        <img className="hupload__img" src={upload.url} alt="" />
        <span className="hupload__name">{t.house.seePhoto}</span>
      </button>
      <dialog ref={large} className="hphoto" aria-label={t.house.yourPhoto}>
        <button type="button" className="house__b hphoto__close" aria-label={t.house.closePhoto} onClick={() => large.current?.close()}><X size={20} aria-hidden="true" /></button>
        <img src={upload.url} alt={t.house.yourPhoto} />
      </dialog>
    </>
  )
}
