import { EMPTY_TURN, type HouseTurn } from '../../lib/house/turn'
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
  if (photo) return { ...EMPTY_TURN, labelled: [{ name: 'Water pump', watts: 750, volts: null, amps: null, qty: 1 }] }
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
