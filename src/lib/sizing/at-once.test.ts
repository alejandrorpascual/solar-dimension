import { describe, expect, test } from 'vitest'
import { mostAtOnce, type UnitRun } from './at-once'

const run = (watts: number, shares: number | readonly number[], count = 1, isCooking = false): UnitRun =>
  ({ watts, count, shares: typeof shares === 'number' ? [shares] : shares, isCooking, mayStayOn: false })

/** The smallest total passed at most once in a thousand moments, by going through every on/off combination. */
function byHand(units: readonly { watts: number; p: number }[]): number {
  const states = units.reduce<{ w: number; p: number }[]>(
    (all, u) => all.flatMap((s) => [{ w: s.w, p: s.p * (1 - u.p) }, { w: s.w + u.watts, p: s.p * u.p }]), [{ w: 0, p: 1 }])
  const totals = [...new Set(states.map((s) => s.w))].sort((a, b) => a - b)
  return totals.find((w) => states.filter((s) => s.w > w).reduce((sum, s) => sum + s.p, 0) <= 0.001)!
}

describe('mostAtOnce', () => {
  test('nothing on draws nothing, and what never stops always counts in full', () => {
    expect(mostAtOnce([])).toBe(0)
    expect(mostAtOnce([run(150, 1), run(90, 1, 4)])).toBe(510)
  })

  test('one appliance counts whole, however rarely it is used', () => {
    expect(mostAtOnce([run(6600, 0.01), run(150, 1)])).toBe(6750)
  })

  test('a short list that is often on together counts in full', () => {
    expect(mostAtOnce([run(1000, 0.5), run(500, 0.5), run(250, 0.5)])).toBe(1750)
  })

  test('a long list gives what adding up every combination gives', () => {
    const units = [[3000, 0.1], [1500, 0.2], [1200, 0.02], [900, 0.3], [600, 0.05], [500, 0.5], [400, 0.01], [100, 0.4]] as const
    const expected = byHand(units.map(([watts, p]) => ({ watts, p })))
    expect(expected).toBeLessThan(8200)
    expect(mostAtOnce(units.map(([watts, p]) => run(watts, p)))).toBe(expected)
  })

  test('the busiest hour of the day decides, not the average one', () => {
    const evening = Array.from({ length: 24 }, (_, h) => (h === 19 ? 0.9 : 0))
    const morning = Array.from({ length: 24 }, (_, h) => (h === 7 ? 0.9 : 0))
    expect(mostAtOnce([run(1000, evening), run(1000, evening)])).toBe(2000)
    expect(mostAtOnce([run(1000, evening), run(1000, morning)])).toBe(1000)
  })

  test('what is used to cook is likelier to be on together than the same appliances used on their own', () => {
    const kitchen = (isCooking: boolean) => mostAtOnce([1000, 1000, 1000, 1000].map((w) => run(w, 0.03, 1, isCooking)))
    expect(kitchen(true)).toBeGreaterThan(kitchen(false))
  })

  test('what the heat may keep on all day counts in full, however many there are', () => {
    expect(mostAtOnce([{ ...run(1000, 0.35, 12), mayStayOn: true }, run(200, 0.01)])).toBe(12_200)
  })

  test('never above the sum of the list', () => {
    expect(mostAtOnce([run(333, 0.9), run(7, 0.9)])).toBe(340)
  })
})
