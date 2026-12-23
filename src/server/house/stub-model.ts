import { EMPTY_TURN, EMPTY_USE, type HouseTurn } from '../../lib/house/turn'
import type { HouseAsk } from './model'

const WORDS: readonly [RegExp, string][] = [
  [/fridge|nevera|refri/i, 'fridge'], [/\btv\b|tele/i, 'tv'], [/wi-?fi|router/i, 'router'], [/laptop/i, 'laptop'], [/freezer|congelador/i, 'freezer'],
]
const DELAY_MS = 200
const numberBefore = (text: string, word: RegExp): number | null => {
  const hit = new RegExp(`(\\d+)\\s*(?:${word.source})`, 'i').exec(text)
  return hit ? Number(hit[1]) : null
}

/** What the model would report for the few sentences the tests say. "boom" fails, as an unreachable model does. */
export async function stubTurn({ text, photo, table }: HouseAsk): Promise<HouseTurn> {
  await new Promise((resolve) => setTimeout(resolve, DELAY_MS))
  if (text.includes('boom')) throw new Error('The stub was asked to fail')
  if (photo && /history/i.test(text)) {
    return { ...EMPTY_TURN, homeUse: { ...EMPTY_USE, averageKwh: 4.7, busiestKwh: 6.6, outageKwh: 3.5, byHour: [{ from: 0, to: 6, kwh: 5.8 }, { from: 6, to: 12, kwh: 3.1 }, { from: 12, to: 18, kwh: 4.5 }, { from: 18, to: 24, kwh: 5.9 }] } }
  }
  if (photo) return { ...EMPTY_TURN, labelled: [{ name: 'Water pump', watts: 750, volts: null, amps: null, typicalWatts: null, hoursPerDay: null, qty: 1 }] }
  if (table) return { ...EMPTY_TURN, measured: [{ id: 'fridge', name: 'Fridge', averageWatts: 62, peakWatts: null, kwh: null, days: null }] }
  const hasAc = /\bAC\b|aire/i.test(text)
  return {
    ...EMPTY_TURN,
    appliances: WORDS.filter(([word]) => word.test(text)).map(([, id]) => ({ id, qty: /leave out|without|sin/i.test(text) ? 0 : 1 })),
    airConditioners: hasAc ? [{ tons: 1, compressor: null, qty: 1 }] : [],
    lightBulbs: numberBefore(text, /lights?|luces/),
    hours: numberBefore(text, /hours?|horas?/),
    notUsed: /bill|recibo/i.test(text) ? 'A bill does not say what runs at the same time.' : null,
  }
}
