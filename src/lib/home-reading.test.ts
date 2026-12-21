import { describe, expect, test } from 'vitest'
import { getDictionary, loadCount } from '../i18n'
import { CATALOG_SNAPSHOT } from './catalog-snapshot'
import { EMPTY_READING, formOf, readingLoad, type ReadingForm } from './home-reading'
import { csvFor } from './kit-csv'
import { kitNotes } from './kit-checks'
import { buildParts } from './kit-parts'
import { computeProject } from './project-summary'
import { ProjectSchema, type CustomLoad, type Project } from './schema'
import { clearAppliances, currentProject, hasSameLoads, initialStore, restoreExample, restoreProject, setReading } from './store'

const HOME: ReadingForm = { ...EMPTY_READING, amps: ['80', '80'] }
const ONE_WIRE: ReadingForm = { ...EMPTY_READING, wires: 1, volts: '120', amps: ['20', ''] }

function load(form: ReadingForm): CustomLoad {
  const r = readingLoad(form, 'custom1')
  if (!r.ok) throw new Error(r.error)
  return r.item
}
const projectWith = (form: ReadingForm, keepsList = false): Project => currentProject(setReading(initialStore(), load(form), keepsList))
const kit = (form: ReadingForm, keepsList = false) => computeProject(projectWith(form, keepsList), CATALOG_SNAPSHOT)

describe('readingLoad', () => {
  test('80 A on each of two wires at 240 V is 19,200 W; 40 A on each is half of that', () => {
    expect(load(HOME)).toMatchObject({ id: 'custom1', watts: 19_200, surge: 19_200, reading: { volts: 240, amps: [80, 80] } })
    expect(load({ ...HOME, amps: ['40', '40'] }).watts).toBe(9_600)
    expect(load({ ...HOME, amps: ['50', '10'] }).watts).toBe(7_200)
  })

  test('one wire is volts times amps, and a second wire typed before the switch does not count', () => {
    expect(load(ONE_WIRE)).toMatchObject({ watts: 2_400, reading: { volts: 120, amps: [20] } })
    expect(load({ ...ONE_WIRE, amps: ['20', '80'] }).watts).toBe(2_400)
  })

  test('two wires 208 V apart are at 120 V each, and start-up amps count the same way', () => {
    expect(load({ ...HOME, volts: '208', startAmps: '100' })).toMatchObject({ watts: 19_214, surge: 24_018 })
    expect(load({ ...HOME, volts: '220' }).watts).toBe(17_600)
  })

  test('the average share is the duty, and start-up amps are the surge', () => {
    expect(load(HOME)).not.toHaveProperty('duty')
    expect(load({ ...HOME, share: '0.5', startAmps: '100' })).toMatchObject({ duty: 0.5, watts: 19_200, surge: 24_000 })
  })

  test('each mistake names the field it is about', () => {
    const fail = (patch: Partial<ReadingForm>) => readingLoad({ ...HOME, ...patch }, 'custom1')
    expect(fail({ volts: '120' })).toEqual({ ok: false, error: 'errReadVolts', field: 'volts' })
    expect(fail({ amps: ['', '80'] })).toEqual({ ok: false, error: 'errReadAmps', field: 'amps1' })
    expect(fail({ amps: ['80', ''] })).toEqual({ ok: false, error: 'errReadAmps', field: 'amps2' })
    expect(fail({ amps: ['0', '0'] })).toEqual({ ok: false, error: 'errReadAmps', field: 'amps1' })
    expect(fail({ amps: ['200', '200'] })).toEqual({ ok: false, error: 'errReadBig', field: 'amps1' })
    expect(fail({ startAmps: '60' })).toEqual({ ok: false, error: 'errReadStart', field: 'startAmps' })
  })

  test('a saved reading opens in the form as it was typed', () => {
    const form = { ...HOME, amps: ['70.5', '40'] as const, share: '0.5', startAmps: '100' }
    expect(formOf(load(form))).toEqual(form)
    const exact = { ...HOME, amps: ['62.34', '40.1'] as const, startAmps: '62.34' }
    expect(formOf(load(exact))).toEqual(exact)
    expect(formOf(load(ONE_WIRE))).toEqual(ONE_WIRE)
  })
})

describe('a reading in the project', () => {
  test('it survives a save, and one a project was saved without reads as before', () => {
    const p = projectWith(HOME)
    expect(ProjectSchema.parse(JSON.parse(JSON.stringify(p)))).toEqual(p)
  })

  test('it takes the list off unless the user keeps it, and undo brings the list back', () => {
    const before = currentProject(initialStore())
    const store = setReading(initialStore(), load(HOME), false)
    expect(currentProject(store).qty).toEqual({ custom1: 1 })
    expect(projectWith(HOME, true).qty).toEqual({ ...before.qty, custom1: 1 })
    expect(currentProject(restoreProject(store, before))).toMatchObject({ qty: before.qty, custom: [] })
  })

  test('a second reading takes the place of the first, and counts as a change', () => {
    const first = setReading(initialStore(), load(HOME), false)
    const second = setReading(first, load({ ...HOME, amps: ['40', '40'] }), true)
    expect(currentProject(second).custom.map((c) => c.watts)).toEqual([9_600])
    expect(hasSameLoads(currentProject(first), currentProject(second))).toBe(false)
  })

  test('emptying the list or going back to the example drops it', () => {
    const store = setReading(initialStore(), load(HOME), false)
    expect(currentProject(clearAppliances(store)).custom).toEqual([])
    expect(currentProject(restoreExample(store)).custom).toEqual([])
  })
})

describe('a reading in the kit', () => {
  const en = getDictionary('en')
  const es = getDictionary('es')
  const inverterSpec = (form: ReadingForm) => buildParts(kit(form), en, 'en').find((p) => p.id === 'inverter')!.spec

  test('it is the running load, its share sets the energy, and the inverter has headroom over it', () => {
    const r = kit({ ...HOME, share: '0.5' })
    expect(r).toMatchObject({ runningW: 19_200, surgeW: 19_200, loadWh: 96_000, averageW: 9_600 })
    expect(r.inverter).toMatchObject({ w: 24_000, count: 2, headroomOk: true })
  })

  test('two wires ask for split-phase output; one wire never does, even above 3,000 W', () => {
    expect(inverterSpec(HOME)).toContain('split-phase output')
    expect(inverterSpec({ ...ONE_WIRE, amps: ['40', ''] })).not.toContain('split-phase')
  })

  test('one note says what the reading leaves out, in place of the notes for an appliance', () => {
    expect(kit(HOME).warnings.filter((w) => ['dominantLoad', 'splitPhase', 'lockedRotor'].includes(w.code))).toEqual([])
    expect(kitNotes(en, kit(HOME))).toEqual([
      'Measured home load: 80 A + 80 A at 240 V. It is one moment on a meter: anything that was off is not counted. No start-up amps were given, so a motor starting may need a bigger inverter.',
    ])
    expect(kitNotes(es, kit({ ...HOME, startAmps: '80' }))).toEqual([
      'Consumo medido en casa: 80 A + 80 A a 240 V. Es un solo momento en el medidor: lo que estaba apagado no cuenta.',
    ])
  })

  test('it says when one wire needs more than half the inverter', () => {
    const r = kit({ ...HOME, amps: ['80', '10'], startAmps: '90' })
    expect(r).toMatchObject({ runningW: 10_800, inverter: { w: 16_000 } })
    expect(kitNotes(en, r)[0]).toContain('One wire needs 9,600 W, more than half of the 16,000 W inverter')
  })

  test('the CSV names the reading with its figures', () => {
    const r = kit({ ...HOME, share: '0.5' })
    const csv = csvFor(r, [], { appliances: true, parts: false }, en, { projectName: 'Home', date: 'x', delimiter: ',' })
    expect(csv).toContain('Measured home load: 80 A + 80 A at 240 V,Measured,1,19200,19200,9600,96000')
  })

  test('it is counted as a measured load, not as an appliance', () => {
    expect(loadCount(en, kit(HOME).items)).toBe('a measured home load')
    expect(loadCount(es, kit(HOME, true).items)).toBe('un consumo medido + 6 aparatos (7 unidades)')
    expect(loadCount(en, kit(HOME, true).items.filter((i) => !i.reading))).toBe('6 appliances (7 units)')
  })
})
