import { describe, expect, test } from 'vitest'
import { CATALOG_SNAPSHOT } from '../catalog-snapshot'
import { computeProject } from '../project-summary'
import { ProjectSchema, type Project } from '../schema'
import { currentProject, EXAMPLE_QTY, initialStore } from '../store'
import { applyTurn, nextQuestion, NOTHING_PENDING, startingPending, type Pending } from './apply-turn'
import { EMPTY_TURN, EMPTY_USE, type HeardUse, type HouseTurn } from './turn'

const sample = { ...currentProject(initialStore()), qty: { ...EXAMPLE_QTY } }
const own: Project = { ...sample, qty: { fridge: 1, tv: 1 }, hours: 10 }
const say = (project: Project, turn: Partial<HouseTurn>, waiting: Pending = NOTHING_PENDING) =>
  applyTurn(project, CATALOG_SNAPSHOT, { ...EMPTY_TURN, ...turn }, waiting)
const home = (part: Partial<HeardUse>): Partial<HouseTurn> => ({ homeUse: { ...EMPTY_USE, ...part } })
/** The figures of a real energy dashboard. */
const HISTORY = {
  averageKwh: 4.7, busiestKwh: 6.6, outageKwh: 3.5,
  byHour: [{ from: 0, to: 6, kwh: 5.8 }, { from: 6, to: 12, kwh: 3.1 }, { from: 12, to: 18, kwh: 4.5 }, { from: 18, to: 24, kwh: 5.9 }],
}
const load = (p: Project) => p.custom.find((c) => c.use)

describe('a home history', () => {
  test('asks which use to carry, then the highest power, and leaves the list alone until both are known', () => {
    const shown = say(own, home(HISTORY))
    expect(shown.project).toBe(own)
    expect(nextQuestion(shown.pending)).toBe('homeScope')
    const scoped = say(shown.project, home({ runs: 'whole' }), shown.pending)
    expect(nextQuestion(scoped.pending)).toBe('homePeak')
    const { project, pending } = say(scoped.project, home({ peakUnknown: true }), scoped.pending)
    expect(nextQuestion(pending)).toBeNull()
    expect(project.qty).toEqual({ [load(project)!.id]: 1 })
    expect(load(project)).toMatchObject({ name: 'Whole home, up to 6.6 kW', watts: 6600, use: { isPeakGuessed: true } })
    expect(computeProject(project, CATALOG_SNAPSHOT).items[0]!.wh).toBe(58600)
    expect(ProjectSchema.parse(project).custom).toEqual(project.custom)
  })

  test('sized for what a power cut already runs, takes that figure for every hour', () => {
    const { project } = say(own, home({ ...HISTORY, runs: 'outage', peakKw: 5 }))
    expect(load(project)).toMatchObject({ watts: 5000, use: { hourlyWatts: [3500], isPeakGuessed: false } })
  })

  test('from a first message still asks the hours and the panels', () => {
    const asked = say(sample, { ...home({ dayKwh: 48 }), solar: 'roof' }, startingPending(sample))
    const sized = say(asked.project, home({ peakKw: 6 }), asked.pending)
    expect(load(sized.project)).toMatchObject({ watts: 6000, use: { hourlyWatts: [2000] } })
    expect(sized.project.solar).toMatchObject({ place: 'roof' })
    expect(nextQuestion(sized.pending)).toBe('hours')
  })

  test('keeps what else was named while it waited, on top of the home', () => {
    const asked = say(own, { ...home({ averageKwh: 2 }), appliances: [{ id: 'laptop', qty: 1 }] })
    const { project } = say(asked.project, { ...home({ peakKw: 6 }), hours: 5 }, asked.pending)
    expect(project.qty).toEqual({ [load(project)!.id]: 1, laptop: 1 })
    expect(project.hours).toBe(5)
  })

  test('does not count again the appliances measured inside it', () => {
    const { project } = say(own, { ...home({ averageKwh: 2, peakKw: 6 }), measured: [{ id: 'fridge', name: 'Fridge', averageWatts: 60, peakWatts: null, kwh: null, days: null }] })
    expect(Object.keys(project.qty)).toEqual([load(project)!.id])
  })
})

describe('a highest power given in amps', () => {
  const asked = say(own, home({ ...HISTORY, runs: 'whole' }))
  test('is worked out from the volts said with it', () => {
    const { project, assumedVolts } = say(asked.project, home({ peakAmps: 60, peakVolts: 220 }), asked.pending)
    expect(load(project)).toMatchObject({ watts: 13200, use: { isPeakGuessed: false } })
    expect(assumedVolts).toBeNull()
  })
  test('takes 240 V when none are said, and says so', () => {
    const answer = say(asked.project, home({ peakAmps: 50 }), asked.pending)
    expect(load(answer.project)).toMatchObject({ watts: 12000 })
    expect(answer.assumedVolts).toBe(240)
  })
  test.each([[60, null, 13200], [60, 40, 11000]])('is the answer even when heard as a panel reading: %s and %s A', (amps1, amps2, watts) => {
    const { project } = say(asked.project, { homeAmps: { volts: 220, amps1, amps2, startAmps: null } }, asked.pending)
    expect(load(project)).toMatchObject({ watts })
  })
  test('corrects a home already sized', () => {
    const sized = say(asked.project, home({ peakKw: 9 }), asked.pending).project
    expect(load(say(sized, home({ peakAmps: 60, peakVolts: 220 })).project)).toMatchObject({ watts: 13200 })
  })
})

test('the highest power said later corrects the home already sized, and keeps what stands beside it', () => {
  const sized = say(own, home({ ...HISTORY, runs: 'whole', peakUnknown: true })).project
  const beside = { ...sized, qty: { ...sized.qty, laptop: 1 } }
  const { project } = say(beside, home({ peakKw: 9 }))
  expect(load(project)).toMatchObject({ id: load(sized)!.id, watts: 9000, use: { hourlyWatts: load(sized)!.use!.hourlyWatts, isPeakGuessed: false } })
  expect(project.qty).toEqual(beside.qty)
})

test('a highest power below what the home averages in an hour is not taken', () => {
  expect(load(say(own, home({ averageKwh: 4, peakKw: 1 })).project)).toMatchObject({ watts: 4000 })
})

test.each([
  ['a highest power alone', { peakKw: 9 }],
  ['an average with no busiest hour or highest power', { averageKwh: 4, peakUnknown: true }],
  ['more than one load may draw', { averageKwh: 4, peakKw: 45 }],
])('%s cannot be sized, and the list stays', (_name, part) => {
  expect(say(own, home(part))).toMatchObject({ project: own, needsUse: true, pending: { held: null } })
})

test('hours that go past midnight and hours left out are both filled', () => {
  const { project } = say(own, home({ averageKwh: 1, peakKw: 5, byHour: [{ from: 22, to: 6, kwh: 3 }] }))
  const hourly = load(project)!.use!.hourlyWatts
  expect([hourly[21], hourly[22], hourly[23], hourly[0], hourly[5], hourly[6]]).toEqual([1000, 3000, 3000, 3000, 3000, 1000])
})
