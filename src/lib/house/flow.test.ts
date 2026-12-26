import { expect, test } from 'vitest'
import { getDictionary } from '../../i18n'
import { CATALOG_SNAPSHOT } from '../catalog-snapshot'
import type { Project } from '../schema'
import { compute } from '../sizing'
import { currentProject, EXAMPLE_QTY, initialStore } from '../store'
import { applyTurn } from './apply-turn'
import { dropHeld, hearTurn, parseEntry, rejectTurn, settle, settleEdit, startFlow, type HouseFlow, stateToSend } from './flow'
import { heardLines } from './heard-lines'
import { houseSpots } from './spots'
import { EMPTY_TURN, EMPTY_USE, type HouseTurn } from './turn'

const EXAMPLE: Project = { ...currentProject(initialStore()), qty: { ...EXAMPLE_QTY } }
const turn = (part: Partial<HouseTurn>): HouseTurn => ({ ...EMPTY_TURN, ...part })
const say = (project: Project, flow: HouseFlow, part: Partial<HouseTurn>) => {
  const applied = applyTurn(project, CATALOG_SNAPSHOT, turn(part), flow.pending)
  return { project: applied.project, flow: settle(flow, applied) }
}
const spotsOf = (p: Project) => houseSpots(compute({ qty: p.qty, custom: p.custom, hours: p.hours, volts: 48, chemistry: 'lifepo4', solar: null, dutyOverrides: p.dutyOverrides }, CATALOG_SNAPSHOT).items, getDictionary('en'), 'en')

test('a first conversation asks the AC, the hours and the panels, then puts the kit in, then goes straight to it', () => {
  const start = startFlow(EXAMPLE, 'ask')
  const named = say(EXAMPLE, start, { appliances: [{ id: 'fridge', qty: 1 }], airConditioners: [{ tons: 1, compressor: null, qty: 1 }] })
  const cooled = say(named.project, named.flow, { airConditioners: [{ tons: null, compressor: 'inverter', qty: 1 }] })
  const timed = say(cooled.project, cooled.flow, { hours: 10 })
  const done = say(timed.project, timed.flow, { solar: 'roof' })
  expect([start, named.flow, cooled.flow, timed.flow, done.flow].map((f) => f.phase.name)).toEqual(['ask', 'question', 'question', 'question', 'kit'])
  expect(done.project.qty).toEqual({ fridge: 1, 'ac1i': 1 })
  expect(say(done.project, done.flow, { hours: 12 }).flow.phase).toEqual({ name: 'kit' })
})

test('the example list is nobody\'s house: hours alone leave it dark, and the kit entry starts by asking', () => {
  expect(startFlow(EXAMPLE, 'kit').phase).toEqual({ name: 'ask' })
  const timed = say(EXAMPLE, startFlow(EXAMPLE, 'ask'), { hours: 10 })
  expect(timed.flow.phase).toEqual({ name: 'ask' })
  expect(timed.flow.pending).toMatchObject({ isExample: true, needsHours: false })
})

test('a house that happens to match the example is kept by the next message', () => {
  const asExample = Object.entries(EXAMPLE.qty).filter(([, n]) => n > 0)
  const acs = asExample.filter(([id]) => CATALOG_SNAPSHOT.find((i) => i.id === id)?.acType)
  const own = { ...startFlow(EXAMPLE, 'ask'), pending: { held: null, acs: [], needsHours: false, needsSolar: false, isExample: false } }
  const next = say(EXAMPLE, own, { appliances: [{ id: 'laptop', qty: 3 }] })
  expect(next.project.qty).toMatchObject({ ...Object.fromEntries(asExample), laptop: 3 })
  expect(acs.length).toBeLessThanOrEqual(asExample.length)
})

test('letting go of the whole home goes back to naming things, and too little of it says what is missing', () => {
  const own = { ...EXAMPLE, qty: { tv: 1 } }
  const asked = say(own, startFlow(own, 'kit'), { homeUse: { ...EMPTY_USE, averageKwh: 4.7 } })
  expect(asked.flow.phase).toEqual({ name: 'question' })
  expect(asked.project).toBe(own)
  expect(dropHeld(asked.flow)).toMatchObject({ phase: { name: 'ask' }, pending: { held: null } })

  const unknown = say(own, asked.flow, { homeUse: { ...EMPTY_USE, peakUnknown: true } })
  expect(unknown.flow).toMatchObject({ phase: { name: 'kit' }, notes: [{ kind: 'needs_use' }] })
  expect(unknown.project.qty).toEqual({ tv: 1 })
})

test('every whole-home figure read off a picture is shown before it is used', () => {
  const lines = heardLines(turn({ homeUse: { ...EMPTY_USE, averageKwh: 4.7, byHour: [{ from: 0, to: 6, kwh: 5.8 }], busiestKwh: 6.6, outageKwh: 3.5, peakKw: 9 } }), CATALOG_SNAPSHOT, getDictionary('en'), 'en')
  expect(lines.map((l) => `${l.name}: ${l.figure.replace(/\s/g, ' ')}`)).toEqual([
    'On average: 4.7 kWh an hour', '00:00–06:00: 5.8 kWh an hour', 'Busiest hours: 6.6 kWh an hour', 'In a power cut: 3.5 kWh an hour', 'Highest power: 9,000 W',
  ])
})

test('figures from a file wait for a yes, and a no goes back to where it was', () => {
  const flow = startFlow(EXAMPLE, 'ask')
  const read = turn({ labelled: [{ name: 'Pump', watts: 750, volts: null, amps: null, typicalWatts: null, hoursPerDay: null, qty: 1 }] })
  expect(hearTurn(flow, read, true).phase).toEqual({ name: 'confirm', turn: read })
  expect(hearTurn(flow, read, false).phase).toEqual({ name: 'ask' })
  expect(rejectTurn(hearTurn(flow, read, true), EXAMPLE).phase).toEqual({ name: 'ask' })
})

test('a message with nothing in it says so, or says why it was not used', () => {
  const flow = startFlow(EXAMPLE, 'ask')
  expect(hearTurn(flow, EMPTY_TURN, false).notes).toEqual([{ kind: 'nothing' }])
  expect(hearTurn(flow, turn({ notUsed: ' A bill. ' }), true)).toMatchObject({ notes: [{ kind: 'said', text: 'A bill.' }], phase: { name: 'ask' } })
})

test('a usual figure is marked as one before and after it is used', () => {
  const heard = turn({ labelled: [
    { name: 'Mini PC', watts: null, volts: null, amps: null, typicalWatts: 15, hoursPerDay: 24, qty: 1 }, { name: 'Pump', watts: 500, volts: null, amps: null, typicalWatts: null, hoursPerDay: 1, qty: 1 },
  ] })
  expect(heardLines(heard, CATALOG_SNAPSHOT, getDictionary('en'), 'en').map((l) => l.figure)).toEqual(['usually 15 W', '500 W · 1 hour a day'])
  const mine = { ...EXAMPLE, qty: { tv: 1 } }
  expect(say(mine, startFlow(mine, 'kit'), heard).flow.notes).toEqual([{ kind: 'typical', loads: [{ name: 'Mini PC', watts: 15, hoursPerDay: null }, { name: 'Pump', watts: 500, hoursPerDay: 1 }] }])
})

test('the model is not told the example is on, and is told their own list', () => {
  expect(stateToSend(EXAMPLE, startFlow(EXAMPLE, 'ask'), 'en')).toMatchObject({ qty: {}, custom: [], asked: null })
  const mine = { ...EXAMPLE, qty: { tv: 1, fridge: 0, custom1: 2 }, custom: [{ id: 'custom1', name: 'Pump', watts: 500, surge: 500, note: '' }] }
  expect(stateToSend(mine, startFlow(mine, 'kit'), 'en')).toMatchObject({ qty: { tv: 1, custom1: 2 }, custom: [{ name: 'Pump', watts: 500, qty: 2 }] })
})

test('taking the last thing off by hand goes back to asking', () => {
  const mine = { ...EXAMPLE, qty: { tv: 1 } }
  const flow = startFlow(mine, 'kit')
  expect(flow.phase).toEqual({ name: 'kit' })
  expect(settleEdit(flow, mine).phase).toEqual({ name: 'kit' })
  expect(settleEdit(flow, { ...mine, qty: { tv: 0 } }).phase).toEqual({ name: 'ask' })
})

test('reads only the two entries the address may carry', () => {
  expect([parseEntry('ask'), parseEntry('kit'), parseEntry('x'), parseEntry(undefined)]).toEqual(['ask', 'kit', undefined, undefined])
})

test('lights up each appliance in its place and counts the rest', () => {
  const { spots, others } = spotsOf({ ...EXAMPLE, qty: { fridge: 1, freezer: 1, tv: 2, router: 1, lights: 2, 'ac1i': 1, laptop: 1 } })
  expect(spots.map((s) => [s.id, s.label])).toEqual([['ac', 'AC'], ['screen', '2 × TV, Wi-Fi'], ['cold', 'Fridge'], ['lights', '20 lights']])
  expect(others.map((i) => i.id).sort()).toEqual(['freezer', 'laptop'])
})

test('lists every figure read off a file, so none is applied unseen', () => {
  const lines = heardLines(turn({
    appliances: [{ id: 'tv', qty: 2 }, { id: 'router', qty: 0 }], airConditioners: [{ tons: 2, compressor: 'conventional', qty: 1 }], lightBulbs: 12,
    measured: [
      { id: 'fridge', name: 'Fridge', averageWatts: 62, peakWatts: 180, kwh: null, days: null }, { id: null, name: 'Pump', averageWatts: null, peakWatts: null, kwh: 14, days: 7 },
      { id: null, name: 'Gate', averageWatts: null, peakWatts: null, kwh: null, days: null },
    ],
    labelled: [{ name: 'Heater', watts: null, volts: 120, amps: 6.5, typicalWatts: null, hoursPerDay: null, qty: 1 }], homeAmps: { volts: 120, amps1: 12, amps2: 9, startAmps: 40 },
    hours: 8, solar: 'land', solarSpaceM2: 30,
  }), CATALOG_SNAPSHOT, getDictionary('en'), 'en')
  const figures = lines.map((l) => l.figure)
  expect(lines).toHaveLength(12)
  expect(lines[1]).toMatchObject({ figure: '', name: expect.stringMatching(/^Take off: /) })
  expect(figures).toEqual(['× 2', '', '2 tons · Conventional', '', '62 W on average · up to 180 W', '14.0 kWh over 7 days', 'no figure', '120 V × 6.5 A', '120 V · 12 A + 9 A · starts at 40 A', '8 hours', 'on the ground', '30 m²'])
})
