import { hasOwnLoads, isFreshHouse, nextQuestion, startingPending, type Applied, type Pending, type TypicalLoad } from './apply-turn'
import type { Project } from '../schema'
import type { Locale } from '../../i18n'
import { saysSomething, type HouseRefusal, type HouseState, type HouseTurn } from './turn'

/** `kit` opens on the kit the project already has; `ask` opens by asking what stays on. */
export const HOUSE_ENTRIES = ['ask', 'kit'] as const
export type HouseEntry = (typeof HOUSE_ENTRIES)[number]
export const parseEntry = (v: unknown): HouseEntry | undefined => HOUSE_ENTRIES.find((e) => e === v)

export type HouseNote =
  | { kind: 'unsized'; names: string[] } | { kind: 'said'; text: string } | { kind: 'nothing' } | { kind: 'table' }
  | { kind: 'needs_use' } | { kind: 'typical'; loads: TypicalLoad[] }
  | { kind: 'capped'; tons: number } | { kind: 'volts'; volts: number }
  | { kind: HouseRefusal } | { kind: 'mic_blocked' } | { kind: 'mic_failed' } | { kind: 'mic_paused' } | { kind: 'mic_full' }

/** What the sheet shows. A message on its way is not a phase: the sheet stays where it was, so a failure returns to it. */
export type HousePhase =
  | { name: 'ask' } | { name: 'question' } | { name: 'confirm'; turn: HouseTurn } | { name: 'fitted' } | { name: 'kit' }
export interface HouseFlow { phase: HousePhase; pending: Pending; notes: HouseNote[]; hasSeenKit: boolean }

export function startFlow(p: Project, entry: HouseEntry): HouseFlow {
  const pending = startingPending(p)
  const isKit = entry === 'kit' && !isFreshHouse(p)
  return { phase: { name: isKit ? 'kit' : 'ask' }, pending, notes: [], hasSeenKit: !isFreshHouse(p) }
}

/**
 * What the model is told of the house. The example's own appliances are left out: told they are on already, it does not
 * report the ones a first message names, and the example is cleared by that same message, so they would be lost.
 */
export function stateToSend(p: Project, { phase, pending }: HouseFlow, locale: Locale): HouseState {
  const isTheirs = hasOwnLoads(p, pending)
  return {
    qty: isTheirs ? Object.fromEntries(Object.entries(p.qty).filter(([, n]) => n > 0)) : {},
    custom: isTheirs ? p.custom.map((c) => ({ name: c.name, watts: c.watts, qty: p.qty[c.id] ?? 0 })) : [],
    hours: p.hours, hasPanels: p.solar !== null, asked: phase.name === 'question' ? nextQuestion(pending) : null, locale,
  }
}

/** Figures read off a picture or a table are shown to the person before they size anything: a misread digit is a wrong kit. */
export function hearTurn(flow: HouseFlow, turn: HouseTurn, hasFile: boolean): HouseFlow {
  const notes: HouseNote[] = turn.notUsed?.trim() ? [{ kind: 'said', text: turn.notUsed.trim() }] : []
  if (!saysSomething(turn)) return { ...flow, notes: notes.length > 0 ? notes : [{ kind: 'nothing' }] }
  return hasFile ? { ...flow, phase: { name: 'confirm', turn }, notes } : { ...flow, notes }
}

const placeOf = (project: Project, { pending, hasSeenKit }: HouseFlow): HousePhase => {
  if (!hasOwnLoads(project, pending) && pending.acs.length === 0 && !pending.held) return { name: 'ask' }
  if (nextQuestion(pending)) return { name: 'question' }
  return { name: hasSeenKit ? 'kit' : 'fitted' }
}

/** Where the sheet goes once a message has changed the house: the next question, or the kit when nothing is left to ask. */
export function settle(flow: HouseFlow, { project, pending, unsized, typical, needsUse, cappedTons, assumedVolts }: Applied): HouseFlow {
  const notes: HouseNote[] = [
    ...flow.notes,
    ...(unsized.length > 0 ? [{ kind: 'unsized' as const, names: unsized }] : []),
    ...(typical.length > 0 ? [{ kind: 'typical' as const, loads: typical }] : []),
    ...(needsUse ? [{ kind: 'needs_use' as const }] : []),
    ...(cappedTons !== null ? [{ kind: 'capped' as const, tons: cappedTons }] : []),
    ...(assumedVolts !== null && unsized.length === 0 ? [{ kind: 'volts' as const, volts: assumedVolts }] : []),
  ]
  const next = { ...flow, pending, notes }
  return { ...next, phase: placeOf(project, next) }
}

/** After a change by hand the sheet stays where it is, unless that emptied the house and left no kit to show. */
export function settleEdit(flow: HouseFlow, project: Project): HouseFlow {
  const isEmptied = (flow.phase.name === 'kit' || flow.phase.name === 'fitted') && !hasOwnLoads(project, flow.pending)
  return { ...flow, notes: [], phase: isEmptied ? { name: 'ask' } : flow.phase }
}

/** The whole home is let go of, to name what stays on instead. */
export const dropHeld = (flow: HouseFlow): HouseFlow => ({ ...flow, notes: [], pending: { ...flow.pending, held: null }, phase: { name: 'ask' } })

/** Figures the person says are misread are dropped, and the sheet goes back to what it was on. */
export const rejectTurn = (flow: HouseFlow, project: Project): HouseFlow => ({ ...flow, notes: [], phase: placeOf(project, flow) })
