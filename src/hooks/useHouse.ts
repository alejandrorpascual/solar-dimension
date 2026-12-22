import { useCallback, useEffect, useRef, useState } from 'react'
import { prepareQuoteFile } from '../client/prepare-quote-file'
import { signedInUser } from '../lib/account-session'
import { applyTurn, nextQuestion } from '../lib/house/apply-turn'
import { dropHeld, hearTurn, rejectTurn, settle, settleEdit, startFlow, type HouseEntry, type HouseFlow, type HouseNote } from '../lib/house/flow'
import { readTable } from '../lib/house/table'
import { EMPTY_TURN, HOUSE_LIMITS, saysSomething, type HouseState, type HouseTurn } from '../lib/house/turn'
import { checkBasics } from '../lib/quote-limits'
import type { Project, Store } from '../lib/schema'
import { currentProject, patchProject } from '../lib/store'
import { askHouse } from '../server/house/api'
import { useCatalog } from './useCatalog'
import { useLocale } from './useLocale'
import { useRootData } from './useRootData'

/** One change: the house before and after it, and what the sheet was on. */
interface Moment { before: Project; after: Project; flow: HouseFlow }
const isTable = (f: File) => /\.(csv|tsv|txt)$/i.test(f.name) || f.type === 'text/csv'
/** A table past this is not one a browser should add up on a phone. */
const TABLE_MAX_BYTES = 20 * 1024 * 1024

/** The file last sent, to be seen beside what was made of it. It never leaves the browser this way. */
export interface Upload { name: string; url: string; isPhoto: boolean }

type Attachment = { ok: true; photo: File | null; table: string } | { ok: false; note: HouseNote }
async function readAttachment(file: File | null): Promise<Attachment> {
  if (!file) return { ok: true, photo: null, table: '' }
  if (isTable(file)) {
    const table = file.size > TABLE_MAX_BYTES ? null : readTable(await file.text())
    return table === null ? { ok: false, note: { kind: 'table' } } : { ok: true, photo: null, table }
  }
  const photo = await prepareQuoteFile(file)
  return !photo.type.startsWith('image/') || checkBasics(photo) ? { ok: false, note: { kind: 'file' } } : { ok: true, photo, table: '' }
}

/** The parts of a project the assistant edits, for an edit or for the Undo that takes it back. */
const editedParts = ({ qty, custom, hours, dutyOverrides, solar }: Project) => ({ qty, custom, hours, dutyOverrides, solar })

/** What taking a change back sets: only the parts it changed, and none that something else has changed since. */
function undoneParts({ before, after }: Moment, now: Project): Partial<ReturnType<typeof editedParts>> {
  const [was, wrote, is] = [editedParts(before), editedParts(after), editedParts(now)]
  const isSame = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)
  return Object.fromEntries(Object.entries(was).filter(([key, value]) => {
    const k = key as keyof typeof was
    return !isSame(value, wrote[k]) && isSame(is[k], wrote[k])
  }))
}

/** The assistant's conversation. Every change goes into the open project as it is made, and Undo steps back one at a time. */
export function useHouse(store: Store, commit: (s: Store) => void, entry: HouseEntry) {
  const catalog = useCatalog()
  const { locale } = useLocale()
  const account = signedInUser(useRootData().session)?.id
  const project = currentProject(store)
  const [flow, setFlow] = useState<HouseFlow>(() => startFlow(project, entry))
  // The saved project can load after the house opens. Until something happens here, it starts over on what loaded.
  const [start, setStart] = useState({ project, flow })
  if (flow === start.flow && project !== start.project) {
    const again = startFlow(project, entry)
    setStart({ project, flow: again })
    setFlow(again)
  }
  const [history, setHistory] = useState<readonly Moment[]>([])
  const [isThinking, setThinking] = useState(false)
  const [upload, setUpload] = useState<Upload | null>(null)
  useEffect(() => () => { if (upload) URL.revokeObjectURL(upload.url) }, [upload])
  // A reply lands on the house as it is by then, not as it was when the message left.
  const latest = useRef({ store, flow, commit })
  latest.current = { store, flow, commit }
  const isOpen = useRef(true)
  useEffect(() => {
    isOpen.current = true
    return () => { isOpen.current = false }
  }, [])

  const write = useCallback((next: Project, nextFlow: HouseFlow) => {
    const { store: s, flow: f, commit: save } = latest.current
    setHistory((h) => [...h, { before: currentProject(s), after: next, flow: f }])
    setFlow(nextFlow)
    save(patchProject(s, next.id, editedParts(next)))
  }, [])

  const take = useCallback((turn: HouseTurn, from: HouseFlow) => {
    const applied = applyTurn(currentProject(latest.current.store), catalog, turn, from.pending)
    write(applied.project, settle(from, applied))
  }, [catalog, write])

  /** Sends words, a photo or a table. True when it was heard, so the caller can clear what was typed. */
  const send = async (text: string, file: File | null): Promise<boolean> => {
    if (isThinking) return false
    setThinking(true)
    setUpload(file && { name: file.name, url: URL.createObjectURL(file), isPhoto: !isTable(file) })
    setFlow({ ...flow, notes: [] })
    const refuse = (note: HouseNote) => {
      if (isOpen.current) setFlow({ ...latest.current.flow, notes: [note] })
      return false
    }
    try {
      const attached = await readAttachment(file)
      if (!attached.ok) return refuse(attached.note)
      const state: HouseState = {
        qty: Object.fromEntries(Object.entries(project.qty).filter(([, n]) => n > 0)),
        custom: project.custom.map((c) => ({ name: c.name, watts: c.watts, qty: project.qty[c.id] ?? 0 })),
        hours: project.hours, hasPanels: project.solar !== null, asked: flow.phase.name === 'question' ? nextQuestion(flow.pending) : null, locale,
      }
      const form = new FormData()
      if (account) form.set('account', account)
      form.set('text', text.trim().slice(0, HOUSE_LIMITS.textMax))
      form.set('state', JSON.stringify(state))
      if (attached.table) form.set('table', attached.table)
      if (attached.photo) form.set('photo', attached.photo)
      const reply = await askHouse({ data: form })
      if (!isOpen.current) return false
      if (!reply.ok) return refuse({ kind: reply.reason })
      const heard = hearTurn(latest.current.flow, reply.turn, file !== null)
      if (heard.phase.name === 'confirm' || !saysSomething(reply.turn)) setFlow(heard)
      else take(reply.turn, heard)
      return true
    } catch (error) {
      console.error('[house] sending a message failed', { error })
      return refuse({ kind: 'busy' })
    } finally {
      if (isOpen.current) setThinking(false)
    }
  }

  const undo = () => {
    const last = history[history.length - 1]
    if (!last) return
    setHistory(history.slice(0, -1))
    setUpload(null)
    setFlow({ ...last.flow, notes: [] })
    commit(patchProject(store, project.id, undoneParts(last, project)))
  }

  return {
    project, flow, isThinking, upload, send, undo,
    canUndo: history.length > 0 && !isThinking,
    /** An answer the app understands by itself, so it costs no message. */
    answer: (turn: Partial<HouseTurn>) => take({ ...EMPTY_TURN, ...turn }, { ...flow, notes: [] }),
    confirm: () => { if (flow.phase.name === 'confirm') take(flow.phase.turn, flow) },
    reject: () => {
      setUpload(null)
      setFlow(rejectTurn(flow, project))
    },
    /** The whole home's figures are let go of, to name what stays on instead. */
    nameInstead: () => {
      setUpload(null)
      setFlow(dropHeld(flow))
    },
    askMore: () => setFlow({ ...flow, phase: { name: 'ask' }, notes: [] }),
    showKit: () => setFlow({ ...flow, phase: { name: 'kit' }, hasSeenKit: true }),
    edit: (next: Project) => write(next, settleEdit(flow, next)),
    note: (note: HouseNote) => setFlow({ ...latest.current.flow, notes: [note] }),
    clearNotes: () => { if (flow.notes.length > 0) setFlow({ ...flow, notes: [] }) },
  }
}
export type House = ReturnType<typeof useHouse>
