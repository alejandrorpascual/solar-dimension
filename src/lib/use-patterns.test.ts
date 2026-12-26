import { describe, expect, test } from 'vitest'
import { CATALOG_SNAPSHOT } from './catalog-snapshot'
import { compute, type SizingInput } from './sizing'
import { hourlyShares, usePatternOf } from './use-patterns'

const kit = (qty: Record<string, number>, rest: Partial<SizingInput> = {}) =>
  compute({ qty, hours: 24, volts: 48, chemistry: 'lifepo4', ...rest }, CATALOG_SNAPSHOT)
const wh = (qty: Record<string, number>, id: string, rest: Partial<SizingInput> = {}) => kit(qty, rest).items.find((i) => i.id === id)!.wh
const wattsOf = (id: string) => CATALOG_SNAPSHOT.find((i) => i.id === id)!.watts

const known = CATALOG_SNAPSHOT.filter((i) => usePatternOf(i.id))

describe('how a home uses its appliances', () => {
  test.each(known.map((i) => i.id))('%s: the hours of the day add up to its hours of use', (id) => {
    const pattern = usePatternOf(id)!
    expect(pattern.shape).toHaveLength(24)
    expect(hourlyShares(pattern).reduce((a, b) => a + b, 0)).toBeCloseTo(pattern.hoursPerDay, 0)
  })

  test('an appliance the list does not know has no pattern, whatever its name', () => {
    expect(usePatternOf('fridge')).toBeNull()
    expect(usePatternOf('toString')).toBeNull()
  })

  test('a microwave takes minutes of a day, not two hours', () => {
    const perDay = wh({ micro: 1 }, 'micro') / wattsOf('micro')
    expect(perDay).toBeGreaterThan(0.2)
    expect(perDay).toBeLessThan(0.4)
  })

  test('one TV stays on the whole power cut; the rest are watched as on any day', () => {
    const watts = wattsOf('tv')
    expect(wh({ tv: 1 }, 'tv', { hours: 10 })).toBe(watts * 10)
    const four = wh({ tv: 4 }, 'tv')
    expect(four).toBeGreaterThan(watts * (24 + 3 * 4.5))
    expect(four).toBeLessThan(watts * (24 + 3 * 5.5))
  })

  test('of two TV sizes only the larger stays on', () => {
    const tv = CATALOG_SNAPSHOT.find((i) => i.id === 'tv')!
    const { items } = compute({ qty: { tv32: 1, tv85: 1 }, hours: 24, volts: 48, chemistry: 'lifepo4' }, [{ ...tv, id: 'tv32', watts: 50 }, { ...tv, id: 'tv85', watts: 250 }])
    expect(items.map((i) => [i.id, i.typicalDuty >= 1])).toEqual(expect.arrayContaining([['tv32', false], ['tv85', true]]))
  })

  test('adding a second one never moves an appliance to another group of the list', () => {
    for (const id of ['tv', 'lights', 'laptop']) expect(kit({ [id]: 1 }).items[0]!.kind).toBe(kit({ [id]: 2 }).items[0]!.kind)
  })

  test('a short power cut is sized for the evening, so it averages more than a whole day', () => {
    expect(kit({ tv: 4, lights: 4 }, { hours: 4 }).averageW).toBeGreaterThan(kit({ tv: 4, lights: 4 }).averageW)
  })

  test('the battery is read over one stretch of the day for the whole list, not each appliance at its own worst hours', () => {
    // Laundry is a morning thing and extra TVs an evening one, so together they take less than the two apart.
    const alone = kit({ washer: 2 }, { hours: 4 }).loadWh + kit({ tv: 8 }, { hours: 4 }).loadWh
    expect(kit({ washer: 2, tv: 8 }, { hours: 4 }).loadWh).toBeLessThan(alone)
  })

  test('what the person says about an appliance stands over the usual figure', () => {
    expect(wh({ micro: 1 }, 'micro', { dutyOverrides: { micro: 0.5 } })).toBe(wattsOf('micro') * 12)
  })

  test('on a hard day every TV and light is left on, unless the person said otherwise', () => {
    const runtime = (rest: Partial<SizingInput> = {}) => kit({ tv: 4, lights: 4 }, rest).battery!.runtime
    const worst = runtime().worst / runtime().typical
    const said = runtime({ dutyOverrides: { tv: 0.5, lights: 0.5 } })
    expect(worst).toBeLessThan(said.worst / said.typical)
  })

  test('panels answer to the whole day, so a shorter power cut does not change what they must make', () => {
    const use = (hours: number) => kit({ tv: 4, lights: 4, fridge: 1 }, { hours, solar: { roofM2: 60, panels: null, sunHours: 5 } }).solar!.dailyUseWh
    expect(use(4)).toBeGreaterThan(0)
    expect(use(4)).toBe(use(24))
  })
})
