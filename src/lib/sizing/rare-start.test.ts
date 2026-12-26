import { describe, expect, test } from 'vitest'
import { CATALOG_SNAPSHOT } from '../catalog-snapshot'
import { compute, type SizingInput } from '../sizing'

const load = (id: string, watts: number, surge: number, duty: number) => ({ id, name: id, watts, surge, note: '', duty })
const kit = (custom: ReturnType<typeof load>[], qty: Record<string, number>, rest: Partial<SizingInput> = {}) =>
  compute({ qty, custom, hours: 10, volts: 48, chemistry: 'lifepo4', ...rest }, CATALOG_SNAPSHOT)

describe('a motor that is seldom on', () => {
  test('starts with its own running watts counted, though the likely load leaves it out', () => {
    const r = kit([load('a', 4000, 4000, 0.05), load('b', 3000, 3000, 0.05), load('pump', 1000, 3000, 0.05)], { a: 1, b: 1, pump: 1 })
    expect(r.runningW).toBe(7000)
    expect(r.surgeW).toBe(10_000)
    expect(r.surgeProfile.runningW).toBe(8000)
  })

  test('five that start all at once draw five full starts', () => {
    const r = kit([load('pump', 1000, 3000, 0.05)], { pump: 5 }, { simultaneousStarts: 'all' })
    expect(r.runningW).toBeLessThan(5000)
    expect(r.surgeW).toBe(15_000)
  })
})

describe('the share a person gave for the one TV', () => {
  test('stands over keeping it on, and can be set back', () => {
    const tv = (dutyOverrides: Record<string, number>) => kit([], { tv: 1 }, { dutyOverrides }).items[0]!
    expect(tv({ tv: 0.3 })).toMatchObject({ overridden: true, kind: 'cycling', effectiveDuty: 0.3, typicalDuty: 1 })
    expect(tv({})).toMatchObject({ overridden: false, kind: 'cycling', effectiveDuty: 1 })
  })
})
