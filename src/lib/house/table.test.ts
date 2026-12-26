import { describe, expect, test } from 'vitest'
import { dailyTurns } from './budget'
import { readTable } from './table'
import { joinSpeech } from './transcript'

describe('readTable', () => {
  test('averages a Home Assistant history by how long each reading held, not by how many there are', () => {
    const csv = ['entity_id,state,last_changed',
      'sensor.fridge_power,100,2026-12-01T00:00:00.000Z', 'sensor.fridge_power,0,2026-12-01T06:00:00.000Z',
      'sensor.fridge_power,unavailable,2026-12-01T12:00:00.000Z', 'sensor.tv_power,50,2026-12-01T00:00:00.000Z',
      'sensor.tv_power,50,2026-12-02T00:00:00.000Z'].join('\n')
    expect(readTable(csv)).toBe('sensor.tv_power: average 50, highest 50, over 1 days\nsensor.fridge_power: average 25, highest 100, over 1 days')
  })
  test('adds up a Home Assistant energy export and says how many days it covers', () => {
    const csv = 'entity_id,type,unit,2026-12-01T00:00:00.000Z,2026-12-02T00:00:00.000Z\nsensor.fridge,device_consumption,Wh,1500,1500\nsensor.gas,gas_consumption,m3,4,4\nsensor.ac,device_consumption,kWh,6,\n'
    expect(readTable(csv)).toBe('sensor.ac (device_consumption): 6 kWh over 2 days\nsensor.fridge (device_consumption): 3 kWh over 2 days')
  })
  test('one period says no number of days, since its length is unknown', () => {
    expect(readTable('entity_id,type,unit,2026-12-01T00:00:00.000Z\nsensor.ac,x,kWh,6')).toBe('sensor.ac (x): 6 kWh')
  })
  test('passes a short table through and refuses an empty or a very long one', () => {
    expect(readTable('\uFEFFdevice;watts\r\nfridge;62\r\n')).toBe('device;watts\nfridge;62')
    expect(readTable('  \n')).toBeNull()
    expect(readTable('entity_id,state,last_changed\nlight.hall,on,2026-12-01T00:00:00.000Z')).toBeNull()
    expect(readTable('x'.repeat(8001))).toBeNull()
  })
  test('reads a month of one sensor without stalling', () => {
    const start = Date.parse('2026-11-01T00:00:00Z')
    const rows = Array.from({ length: 60_000 }, (_, i) => `sensor.a,${i % 2 ? 100 : 0},${new Date(start + i * 43_200).toISOString()}`)
    const began = performance.now()
    expect(readTable(['entity_id,state,last_changed', ...rows].join('\n'))).toMatch(/^sensor\.a: average 50, highest 100, over 30 days$/)
    expect(performance.now() - began).toBeLessThan(2000)
  })
})

test.each([[undefined, 500], ['', 500], ['0', 0], ['40', 40], ['-1', 500], ['lots', 500], ['1e9', 500]])('HOUSE_DAILY_TURNS %s allows %s', (raw, limit) => {
  expect(dailyTurns(raw)).toBe(limit)
})

test('speech adds up piece by piece, and a phone that repeats the whole sentence is not doubled', () => {
  expect(joinSpeech(['the fridge', ' and the TV '])).toBe('the fridge and the TV')
  expect(joinSpeech(['the fridge', 'The fridge and', 'the fridge and the TV'])).toBe('the fridge and the TV')
  expect(joinSpeech(['', ' '])).toBe('')
})
