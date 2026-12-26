import { describe, expect, test } from 'vitest'
import { CATALOG_SNAPSHOT } from '../catalog-snapshot'
import { computeProject } from '../project-summary'
import type { Project } from '../schema'
import { currentProject, EXAMPLE_QTY, initialStore } from '../store'
import { applyTurn, averageWattsOf, nextQuestion, NOTHING_PENDING, soldTons, startingPending, type Pending } from './apply-turn'
import { EMPTY_TURN, houseTurnSchema, nameableAppliances, saysSomething, type HouseTurn } from './turn'

const sample = { ...currentProject(initialStore()), qty: { ...EXAMPLE_QTY } }
const own: Project = { ...sample, qty: { fridge: 1, tv: 1 } }
const say = (project: Project, turn: Partial<HouseTurn>, waiting: Pending = NOTHING_PENDING) =>
  applyTurn(project, CATALOG_SNAPSHOT, { ...EMPTY_TURN, ...turn }, waiting)
const on = (p: Project) => Object.fromEntries(Object.entries(p.qty).filter(([, n]) => n > 0))
const oneAc = { tons: 1, compressor: null, qty: 1 }

describe('a first message', () => {
  test('replaces the example list and asks for the AC type, then the hours it left out, then the panels', () => {
    const first = say(sample, { appliances: [{ id: 'fridge', qty: 1 }, { id: 'router', qty: 1 }], lightBulbs: 10, airConditioners: [oneAc] }, startingPending(sample))
    expect(on(first.project)).toEqual({ fridge: 1, router: 1, lights: 1 })
    expect(nextQuestion(first.pending)).toBe('acType')

    const typed = say(first.project, { airConditioners: [{ tons: null, compressor: 'inverter', qty: 1 }] }, first.pending)
    expect(on(typed.project)).toEqual({ fridge: 1, router: 1, lights: 1, ac1i: 1 })
    expect(nextQuestion(typed.pending)).toBe('hours')

    const timed = say(typed.project, { hours: 10 }, typed.pending)
    expect(nextQuestion(timed.pending)).toBe('solar')
    const placed = say(timed.project, { solar: 'roof', solarSpaceM2: 30 }, timed.pending)
    expect(nextQuestion(placed.pending)).toBeNull()
    expect(placed.project).toMatchObject({ hours: 10, solar: { roofM2: 30, place: 'roof', panels: null } })
  })

  test('sizes the kit the design was drawn from: 10.8 hours on one 13.4 kWh battery with 8 panels', () => {
    const { project } = say(sample, {
      appliances: [{ id: 'tv', qty: 1 }, { id: 'router', qty: 1 }], lightBulbs: 10, airConditioners: [{ tons: 1, compressor: 'inverter', qty: 1 }],
      measured: [{ id: 'fridge', name: 'Fridge', averageWatts: 62, peakWatts: null, kwh: null, days: null }], hours: 10, solar: 'roof', solarSpaceM2: 30,
    }, startingPending(sample))
    const kit = computeProject(project, CATALOG_SNAPSHOT)
    expect(kit.battery?.hoursActual).toBeCloseTo(10.8, 1)
    expect(kit.battery?.bankWh).toBe(13440)
    expect(kit.solar?.panels).toBe(8)
  })

  test('that only gives the hours keeps the list as it is', () => {
    expect(on(say(sample, { hours: 6 }).project)).toEqual(on(sample))
  })
})

describe('changing a house', () => {
  test('adds to an own list, and takes off what is set to none', () => {
    expect(on(say(own, { appliances: [{ id: 'freezer', qty: 2 }, { id: 'tv', qty: 0 }] }).project)).toEqual({ fridge: 1, freezer: 2 })
  })
  test('"leave out the AC" takes off every size, and drops a question about one', () => {
    const cooled = { ...own, qty: { fridge: 1, ac1i: 1, ac2c: 1 } }
    const out = say(cooled, { airConditioners: [{ tons: null, compressor: null, qty: 0 }] }, { ...NOTHING_PENDING, acs: [oneAc] })
    expect(on(out.project)).toEqual({ fridge: 1 })
    expect(out.pending.acs).toEqual([])
  })
  test('correcting the type of the only AC replaces it, and a second one with its own size is added', () => {
    const cooled = { ...own, qty: { ac1i: 1 } }
    expect(on(say(cooled, { airConditioners: [{ tons: null, compressor: 'conventional', qty: 1 }] }).project)).toEqual({ ac1c: 1 })
    expect(on(say(cooled, { airConditioners: [{ tons: 2, compressor: 'inverter', qty: 1 }] }).project)).toEqual({ ac1i: 1, ac2i: 1 })
  })
  test('two ACs of one kind named apart count as two', () => {
    const ac = { tons: 1, compressor: 'inverter' as const, qty: 1 }
    expect(on(say(own, { airConditioners: [ac, ac] }).project).ac1i).toBe(2)
  })
  test('an AC with no size asks the size before the type, and a size not sold takes the next one up', () => {
    expect(nextQuestion(say(own, { airConditioners: [{ tons: null, compressor: null, qty: 1 }] }).pending)).toBe('acSize')
    expect([0.75, 1.2, 9].map((t) => soldTons(CATALOG_SNAPSHOT, t))).toEqual([1, 1.5, 5])
  })
  test('counts bulbs in tens: 10 are one item, 11 are two, none takes them off', () => {
    expect([10, 11, 4, 0].map((n) => say(own, { lightBulbs: n }).project.qty.lights)).toEqual([1, 2, 1, 0])
  })
  test('"no panels" takes them off, and a figure out of range is held to it', () => {
    const withPanels = say(own, { solar: 'land' }).project
    expect(withPanels.solar?.place).toBe('land')
    expect(say(withPanels, { solar: 'none' }).project.solar).toBeNull()
    expect(say(own, { hours: 500 }).project.hours).toBe(72)
  })
  test('leaves the project it was given as it was', () => {
    const before = structuredClone(own)
    say(own, { appliances: [{ id: 'tv', qty: 0 }], hours: 3, labelled: [{ name: 'Pump', watts: 750, volts: null, amps: null, typicalWatts: null, hoursPerDay: null, qty: 1 }] })
    expect(own).toEqual(before)
  })
})

describe('figures read off a label or a meter', () => {
  const measured = (m: Partial<HouseTurn['measured'][number]>) => ({ id: null, name: 'Pool pump', averageWatts: null, peakWatts: null, kwh: null, days: null, ...m })

  test('a measured average sets how much of the hour an appliance runs, not its running watts', () => {
    const { project } = say(own, { measured: [measured({ id: 'fridge', kwh: 10.08, days: 7 })] })
    expect(project.dutyOverrides.fridge).toBeCloseTo(0.4)
    expect(on(project).fridge).toBe(1)
  })
  test('a load the catalog has not got needs its highest reading; without it, it is said, not guessed', () => {
    expect(say(own, { measured: [measured({ averageWatts: 200 })] })).toMatchObject({ unsized: ['Pool pump'], project: { custom: [] } })
    const { project } = say(own, { measured: [measured({ averageWatts: 200, peakWatts: 800 })] })
    expect(project.custom).toEqual([{ id: 'custom1', name: 'Pool pump', watts: 800, surge: 800, note: '', duty: 0.25 }])
  })
  test('an average above the rated watts is taken from its highest reading, keeping the start-up surge', () => {
    const { project } = say(own, { measured: [measured({ id: 'fridge', name: 'Big fridge', averageWatts: 200, peakWatts: 400 })] })
    expect(on(project)).toEqual({ tv: 1, custom1: 1 })
    expect(project.custom[0]).toMatchObject({ watts: 400, surge: 1200, duty: 0.5 })
  })
  test('a label gives watts or volts and amps; the same name again corrects it, and none takes it off', () => {
    const pump = { name: 'Pump', watts: null, volts: 120, amps: 6.25, typicalWatts: null, hoursPerDay: null, qty: 1 }
    const first = say(own, { labelled: [pump] }).project
    expect(first.custom).toMatchObject([{ name: 'Pump', watts: 750 }])
    const fixed = say(first, { labelled: [{ ...pump, name: 'pump', watts: 900 }] }).project
    expect(fixed.custom).toMatchObject([{ id: first.custom[0]!.id, name: 'Pump', watts: 900 }])
    expect(say(fixed, { labelled: [{ ...pump, qty: 0 }] }).project.custom).toEqual([])
  })
  test.each([0, -5, 40_000, Number.NaN])('a label of %s watts sizes nothing', (watts) => {
    expect(say(own, { labelled: [{ name: 'Oven', watts, volts: null, amps: null, typicalWatts: null, hoursPerDay: null, qty: 1 }] })).toMatchObject({ unsized: ['Oven'], project: { custom: [] } })
  })
  test('a thing with no watts is counted at its usual ones, and says so; what is said later replaces them', () => {
    const bare = { watts: null, volts: null, amps: null, typicalWatts: null, hoursPerDay: null, qty: 1 }
    const first = say(own, { labelled: [{ ...bare, name: 'Mini PC', typicalWatts: 15, hoursPerDay: 24 }, { ...bare, name: 'Pump', watts: 500, hoursPerDay: 6 }] })
    expect(first.project.custom).toMatchObject([{ watts: 15 }, { watts: 500, duty: 0.25 }])
    expect(first.project.custom[0]).not.toHaveProperty('duty')
    expect(first).toMatchObject({ unsized: [], typical: [{ name: 'Mini PC', watts: 15, hoursPerDay: null }, { name: 'Pump', watts: 500, hoursPerDay: 6 }] })

    const louder = say(first.project, { labelled: [{ ...bare, name: 'pump', watts: 800 }] })
    expect(louder.project.custom.find((c) => c.name === 'Pump')).toMatchObject({ watts: 800, duty: 0.25 })
    const nonstop = say(louder.project, { labelled: [{ ...bare, name: 'pump', hoursPerDay: 24, qty: 2 }] })
    expect(nonstop.project.custom.find((c) => c.name === 'Pump')).toMatchObject({ watts: 800 })
    expect(nonstop.project.custom.find((c) => c.name === 'Pump')).not.toHaveProperty('duty')
    expect(nonstop.typical).toEqual([])
  })
  test('a named house comes out near what its meter logged: 3 to 3.6 kW, not 4.9', () => {
    const bare = { watts: null, volts: null, amps: null, typicalWatts: null, hoursPerDay: 24, qty: 1 }
    const { project } = say(sample, {
      appliances: [['tv', 4], ['fridge', 1], ['micro', 1], ['laptop', 1], ['cctv', 2], ['nvr16', 1], ['router', 1]].map(([id, qty]) => ({ id: String(id), qty: Number(qty) })),
      airConditioners: [{ tons: 3, compressor: 'conventional', qty: 1 }, { tons: 2, compressor: 'conventional', qty: 1 }], lightBulbs: 30, hours: 10, solar: 'none',
      labelled: [{ ...bare, name: 'Heater', typicalWatts: 1500, hoursPerDay: 2 }, { ...bare, name: 'Pump', watts: 500, hoursPerDay: 1 }, { ...bare, name: 'Mini PC', typicalWatts: 15 }, { ...bare, name: 'Switch', typicalWatts: 10 }],
    }, startingPending(sample))
    const kit = computeProject(project, CATALOG_SNAPSHOT)
    const average = kit.items.reduce((sum, i) => sum + i.wh, 0) / project.hours
    expect(average).toBeGreaterThan(3000)
    expect(average).toBeLessThan(3600)
    expect(kit.battery?.bankWh).toBe(53_760)
  })
  test('amps read at the panel stand in place of the list; an impossible reading changes nothing', () => {
    const read = say(own, { homeAmps: { volts: 240, amps1: 20, amps2: 10, startAmps: null } }).project
    expect(read.custom).toMatchObject([{ watts: 3600, reading: { volts: 240, amps: [20, 10] } }])
    expect(Object.keys(on(read))).toEqual([read.custom[0]!.id])
    expect(say(own, { homeAmps: { volts: 12, amps1: 20, amps2: null, startAmps: null } })).toMatchObject({ project: own, unsized: ['20 A'] })
  })
  test.each([[{ averageWatts: 62 }, 62], [{ kwh: 2.4, days: 1 }, 100], [{ kwh: 2.4 }, null], [{ averageWatts: 0 }, null]] as const)('%o averages %s W', (m, watts) => {
    expect(averageWattsOf(measured(m))).toBe(watts)
  })
})

describe('what the model may report', () => {
  const nameable = nameableAppliances(CATALOG_SNAPSHOT)
  const schema = houseTurnSchema(nameable.map((i) => i.id))
  test('names only appliances of the catalog, with lights and air conditioners in fields of their own', () => {
    expect(schema.safeParse({ ...EMPTY_TURN, appliances: [{ id: 'fridge', qty: 1 }] }).success).toBe(true)
    for (const id of ['spaceship', 'lights', 'ac1i']) expect(schema.safeParse({ ...EMPTY_TURN, appliances: [{ id, qty: 1 }] }).success).toBe(false)
  })
  test('an answer with nothing in it, or only a remark, says nothing about the house', () => {
    expect(saysSomething(EMPTY_TURN)).toBe(false)
    expect(saysSomething({ ...EMPTY_TURN, notUsed: 'The weather' })).toBe(false)
    expect(saysSomething({ ...EMPTY_TURN, hours: 10 })).toBe(true)
  })
})

describe('several air conditioners', () => {
  const heardAc = (tons: number | null, compressor: 'inverter' | 'conventional' | null, qty = 1) => ({ tons, compressor, qty })
  test('each one named without its type is asked about in turn, and none is dropped', () => {
    const first = say(own, { airConditioners: [heardAc(1, null), heardAc(2, null)] })
    expect(first.pending.acs.map((a) => a.tons)).toEqual([1, 2])
    const second = say(first.project, { airConditioners: [heardAc(null, 'inverter')] }, first.pending)
    expect(nextQuestion(second.pending)).toBe('acType')
    const done = say(second.project, { airConditioners: [heardAc(null, 'conventional')] }, second.pending)
    expect(on(done.project)).toEqual({ fridge: 1, tv: 1, ac1i: 1, ac2c: 1 })
    expect(done.pending.acs).toEqual([])
  })
  test('one that is known goes on the list while another is still open, in either order', () => {
    for (const heard of [[heardAc(1, null), heardAc(2, 'inverter')], [heardAc(2, 'inverter'), heardAc(1, null)]]) {
      const { project, pending } = say(own, { airConditioners: heard })
      expect(on(project)).toEqual({ fridge: 1, tv: 1, ac2i: 1 })
      expect(pending.acs).toEqual([heardAc(1, null)])
    }
  })
  test('two of one size named apart are both counted once their type is known', () => {
    const { project, pending } = say(own, { airConditioners: [heardAc(1, null), heardAc(1, null)] })
    expect(on(say(project, { airConditioners: [heardAc(null, 'inverter')] }, pending).project)).toMatchObject({ ac1i: 2 })
  })
  test('"only one AC" lowers the count, and "it is conventional" keeps it', () => {
    const two = { ...own, qty: { ac1i: 2 } }
    expect(on(say(two, { airConditioners: [heardAc(null, null)] }).project)).toEqual({ ac1i: 1 })
    expect(on(say(two, { airConditioners: [heardAc(null, 'conventional')] }).project)).toEqual({ ac1c: 2 })
  })
  test('says when one is larger than any sold', () => {
    expect(say(own, { airConditioners: [heardAc(9, 'inverter')] }).cappedTons).toBe(soldTons(CATALOG_SNAPSHOT, 9))
    expect(say(own, { airConditioners: [heardAc(1, 'inverter')] }).cappedTons).toBeNull()
  })
})

test('a saved list that loads after the house opened on the example is added to, never replaced', () => {
  const { project } = say(own, { appliances: [{ id: 'laptop', qty: 1 }] }, startingPending(sample))
  expect(on(project)).toEqual({ fridge: 1, tv: 1, laptop: 1 })
})

test('says which voltage it took for amps given without one', () => {
  const amps = { volts: null, amps1: 10, amps2: null, startAmps: null }
  expect(say(own, { homeAmps: amps }).assumedVolts).toBe(120)
  expect(say(own, { homeAmps: { ...amps, volts: 220 } }).assumedVolts).toBeNull()
})
