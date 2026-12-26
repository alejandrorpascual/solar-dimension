import { ArrowUp, Camera, Check, Keyboard, Mic } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import type { House } from '../../hooks/useHouse'
import { useLocale } from '../../hooks/useLocale'
import { useSpeech } from '../../hooks/useSpeech'
import { HOUSE_LIMITS } from '../../lib/house/turn'
import { joinSpeech } from '../../lib/house/transcript'

const ACCEPT = 'image/jpeg,image/png,image/webp,.csv,.tsv,.txt'

/** The words on their way out: typed, or heard by the browser. Kept until a message goes through. */
export function useHouseDraft(house: House) {
  const { locale } = useLocale()
  const [text, setText] = useState('')
  const [isTyping, setTyping] = useState(false)
  // What was there before the microphone opened: what is heard goes after it.
  const before = useRef('')
  const speech = useSpeech({
    locale, onFail: (kind) => house.note({ kind }),
    onText: (heard) => {
      const all = joinSpeech([before.current, heard])
      setText(all.slice(0, HOUSE_LIMITS.textMax))
      if (all.length <= HOUSE_LIMITS.textMax) return
      speech.stop()
      house.note({ kind: 'mic_full' })
    },
  })
  // The words last sent, for when what was read from the file sent with them is turned down.
  const sent = useRef('')
  const listen = () => {
    before.current = text
    setTyping(false)
    house.clearNotes()
    speech.start()
  }
  const send = async (file: File | null = null) => {
    speech.stop()
    if (!file && !text.trim()) return
    sent.current = text
    if (await house.send(text, file)) {
      // Not what was typed since, while it was being read.
      setText((now) => (now === text ? '' : now))
      setTyping(false)
    }
  }
  const type = () => {
    speech.stop()
    setTyping(true)
  }
  const restore = () => setText((now) => now || sent.current)
  return { restore, text, setText, isTyping, isListening: speech.isListening, canListen: speech.isSupported, listen, stop: speech.stop, type, send }
}
export type HouseDraft = ReturnType<typeof useHouseDraft>

/** Adds a photo or a table. It goes out at once, with whatever was already said. */
export function AttachButton({ draft, isBusy, className, label }: { draft: HouseDraft; isBusy: boolean; className: string; label?: string }) {
  const { t } = useLocale()
  const input = useRef<HTMLInputElement>(null)
  return (
    <>
      <button type="button" className={className} aria-label={label ? undefined : t.house.attach} disabled={isBusy} onClick={() => input.current?.click()}>
        <Camera size={22} aria-hidden="true" />{label}
      </button>
      <input
        ref={input} type="file" hidden accept={ACCEPT} aria-label={t.house.attach}
        onChange={(e) => {
          const file = e.target.files?.[0]
          e.target.value = ''
          if (file) void draft.send(file)
        }}
      />
    </>
  )
}

/** Moves for as long as the microphone is on, whether or not anything is being said. */
function Waves({ bars = 10 }: { bars?: number }) {
  return <span className="hwaves" aria-hidden="true">{Array.from({ length: bars }, (_, i) => <span key={i} />)}</span>
}

/** The first screen's controls: one big microphone, which sends once there is something to send. */
export function TalkControls({ draft, isBusy }: { draft: HouseDraft; isBusy: boolean }) {
  const { t } = useLocale()
  const canSend = draft.isListening || draft.text.trim() !== ''
  return (
    <div className="htalk">
      {draft.isListening && <Waves />}
      {!draft.isListening && canSend && <button type="button" className="linkbtn" disabled={isBusy} onClick={draft.listen}>{t.house.sayMore}</button>}
      <div className="htalk__row">
        <AttachButton draft={draft} isBusy={isBusy} className="hround" />
        {canSend
          ? <button type="button" className="hround hround--big" aria-label={t.house.send} disabled={isBusy} onClick={() => void draft.send()}><Check size={30} aria-hidden="true" /></button>
          : <button type="button" className="hround hround--big" aria-label={t.house.talk} disabled={isBusy} onClick={draft.listen}><Mic size={30} aria-hidden="true" /></button>}
        <button type="button" className="hround" aria-label={t.house.type} disabled={isBusy} onClick={draft.type}><Keyboard size={22} aria-hidden="true" /></button>
      </div>
    </div>
  )
}

const BAR_WAVES = 4

/** A field to type in, with the photo and the microphone beside it. While it listens, waves that stop it stand in for the photo. */
export function TypeBar({ draft, isBusy, hasFocus = false }: { draft: HouseDraft; isBusy: boolean; hasFocus?: boolean }) {
  const { t } = useLocale()
  const field = useRef<HTMLTextAreaElement>(null)
  const go = useRef<HTMLButtonElement>(null)
  useEffect(() => { if (hasFocus) field.current?.focus() }, [hasFocus])
  const canSend = draft.text.trim() !== '' || draft.isListening
  const isMic = !canSend && draft.canListen
  return (
    <div className={`hbar${draft.isListening ? ' hbar--on' : ''}`}>
      <span className="visually-hidden" role="status">{draft.isListening ? t.house.listening : ''}</span>
      {draft.isListening
        ? <button type="button" className="hbar__b" aria-label={t.house.stopListening} onClick={() => { draft.stop(); go.current?.focus() }}><Waves bars={BAR_WAVES} /></button>
        : <AttachButton draft={draft} isBusy={isBusy} className="hbar__b" />}
      <textarea
        ref={field} className="hbar__field" rows={1} aria-label={t.house.typeLabel} placeholder={draft.isListening ? t.house.listening : t.house.orSay}
        maxLength={HOUSE_LIMITS.textMax} value={draft.text}
        onFocus={() => { if (draft.isListening) draft.stop() }}
        onChange={(e) => draft.setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key !== 'Enter' || e.shiftKey || e.nativeEvent.isComposing) return
          e.preventDefault()
          void draft.send()
        }}
      />
      <button
        ref={go} type="button" className="hbar__b hbar__b--go" aria-label={isMic ? t.house.talk : t.house.send} disabled={isBusy || (!isMic && !canSend)}
        onClick={() => (isMic ? draft.listen() : void draft.send())}
      >
        {isMic ? <Mic size={22} aria-hidden="true" /> : <ArrowUp size={22} aria-hidden="true" />}
      </button>
    </div>
  )
}
