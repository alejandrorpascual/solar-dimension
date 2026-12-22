import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react'
import type { Locale } from '../i18n'
import { joinSpeech } from '../lib/house/transcript'

interface SpeechResult { readonly 0?: { transcript: string } }
interface Recognition {
  lang: string; continuous: boolean; interimResults: boolean
  onresult: ((e: { results: ArrayLike<SpeechResult> }) => void) | null
  onerror: ((e: { error: string }) => void) | null
  onend: (() => void) | null
  start: () => void; stop: () => void; abort: () => void
}
type RecognitionClass = new () => Recognition

function recognitionClass(): RecognitionClass | null {
  if (typeof window === 'undefined') return null
  const w = window as { SpeechRecognition?: RecognitionClass; webkitSpeechRecognition?: RecognitionClass }
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null
}

const neverChanges = () => () => {}
const hasRecognition = () => recognitionClass() !== null
/** The server cannot ask the browser, and nearly every one can listen: guessing no flashed the text field on every load. */
const expectsRecognition = () => true

const DEFAULT_TAGS: Record<Locale, string> = { en: 'en-US', es: 'es-MX' }
/** The device's own variety of the app's language, so a Venezuelan phone is heard as one. */
const speechTag = (locale: Locale): string => navigator.languages.find((l) => l.toLowerCase().startsWith(`${locale}-`)) ?? DEFAULT_TAGS[locale]

export type SpeechFailure = 'mic_blocked' | 'mic_failed'
const BLOCKED = new Set(['not-allowed', 'service-not-allowed'])
/** Endings that are not failures: stopped by the page, or a silence. */
const QUIET = new Set(['aborted', 'no-speech'])

interface Options { locale: Locale; onText: (text: string) => void; onFail: (why: SpeechFailure) => void }

/**
 * The browser's own dictation: it costs the app nothing and shows the words as they are said. A browser may stop on its
 * own after a silence, so `isListening` says whether it still is.
 */
export function useSpeech({ locale, onText, onFail }: Options) {
  const isSupported = useSyncExternalStore(neverChanges, hasRecognition, expectsRecognition)
  const [isListening, setListening] = useState(false)
  const current = useRef<Recognition | null>(null)
  const handlers = useRef({ onText, onFail })
  handlers.current = { onText, onFail }
  useEffect(() => () => { current.current?.abort(); current.current = null }, [])

  const start = useCallback(() => {
    const Recognizer = recognitionClass()
    if (!Recognizer || current.current) return
    const speech = new Recognizer()
    Object.assign(speech, { lang: speechTag(locale), continuous: true, interimResults: true })
    const isCurrent = () => current.current === speech
    speech.onresult = (e) => {
      if (isCurrent()) handlers.current.onText(joinSpeech(Array.from(e.results, (r) => r[0]?.transcript ?? '')))
    }
    speech.onerror = ({ error }) => {
      if (!isCurrent() || QUIET.has(error)) return
      console.error('[house] speech recognition failed', { error })
      handlers.current.onFail(BLOCKED.has(error) ? 'mic_blocked' : 'mic_failed')
    }
    speech.onend = () => {
      if (!isCurrent()) return
      current.current = null
      setListening(false)
    }
    current.current = speech
    try {
      speech.start()
      setListening(true)
    } catch (error) {
      current.current = null
      console.error('[house] speech recognition did not start', { error })
      handlers.current.onFail('mic_failed')
    }
  }, [locale])

  /** Stops at once and hears no more: what was sent must not come back as a late result. */
  const stop = useCallback(() => {
    const speech = current.current
    current.current = null
    speech?.abort()
    setListening(false)
  }, [])

  return { isSupported, isListening, start, stop }
}
