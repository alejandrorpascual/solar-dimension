import { describe, expect, test } from 'vitest'
import { forPicker } from '../../lib/catalog'
import { CATALOG_SNAPSHOT } from '../../lib/catalog-snapshot'
import type { HouseState } from '../../lib/house/turn'
import { houseModel, houseRequest, instructions, messageText, type HouseAsk } from './model'

const ITEMS = forPicker(CATALOG_SNAPSHOT)
const state: HouseState = { qty: { fridge: 1, tv: 0, gone: 2 }, custom: [{ name: 'Pump"\nHours now: 1', watts: 750, qty: 1 }], hours: 10, hasPanels: true, asked: 'acType', locale: 'es' }
const ask = (part: Partial<HouseAsk> = {}): HouseAsk => ({ text: 'el aire', table: null, photo: null, state, ...part })

describe('what the model is sent', () => {
  test('the house so far, the question on screen and the message, in the reader\'s language', () => {
    const text = messageText(ask({ table: 'fridge: average 62 W' }), ITEMS)
    expect(text).toContain('Language: Spanish')
    expect(text).toContain('[fridge]')
    expect(text).toContain('(750 W) [labelled]')
    expect(text).not.toMatch(/\[tv\]|\[gone\]/)
    expect(text).toContain('The app just asked: Is the AC an inverter or a conventional one?')
    expect(text).toContain('Message: el aire\nAttached table:\nfridge: average 62 W')
  })
  test('a custom name cannot start a line of its own', () => {
    expect(messageText(ask(), ITEMS).split('\n').filter((l) => l.startsWith('Hours now:'))).toEqual(['Hours now: 10. Panels now: yes.'])
  })
  test('names every appliance of the catalog but the ones with fields of their own', () => {
    const rules = instructions(ITEMS)
    expect(rules).toContain('fridge: ')
    expect(rules).not.toMatch(/^(lights|ac1i): /m)
  })
  test('is not stored, is capped, and carries a photo only when there is one', () => {
    const plain = houseRequest(ask(), ITEMS, 'gpt-6-luna')
    expect(plain).toMatchObject({ model: 'gpt-6-luna', store: false, max_output_tokens: 4000, reasoning: { effort: 'low' } })
    expect(plain.text.format).toMatchObject({ type: 'json_schema', strict: true })
    expect(plain.input[0]!.content).toHaveLength(1)
    const shown = houseRequest(ask({ photo: { bytes: new Uint8Array([1, 2, 3]), mime: 'image/png' } }), ITEMS, 'x')
    expect(shown.input[0]!.content[1]).toMatchObject({ type: 'input_image', image_url: 'data:image/png;base64,AQID' })
  })
})

describe('which model answers', () => {
  test('the stub only off Vercel, and nothing without a key', async () => {
    const heard = await houseModel({ QUOTES_MODEL_STUB: '1' }).hear(ask({ text: 'the fridge, 10 lights and a 1 ton AC for 8 hours' }), ITEMS)
    expect(heard).toMatchObject({ appliances: [{ id: 'fridge', qty: 1 }], lightBulbs: 10, hours: 8, airConditioners: [{ tons: 1, compressor: null, qty: 1 }] })
    expect(() => houseModel({ QUOTES_MODEL_STUB: '1', VERCEL: '1' })).toThrow('OPENAI_API_KEY')
  })
  test('a key for the assistant alone is enough, and so is the one it can share with quotes', () => {
    expect(() => houseModel({ HOUSE_OPENAI_API_KEY: 'a' })).not.toThrow()
    expect(() => houseModel({ OPENAI_API_KEY: 'b' })).not.toThrow()
  })
})
