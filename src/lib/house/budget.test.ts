import { expect, test } from 'vitest'
import { alertTurn, dailyTurns } from './budget'

test('reads the daily total, and falls back to 500 on anything but a whole number', () => {
  expect([undefined, '', '0', ' 40 ', '-1', '1.5', 'many'].map(dailyTurns)).toEqual([500, 500, 0, 40, 500, 500, 500])
})
test('warns at four fifths of the day, on a message that is always reached', () => {
  expect([500, 40, 3, 1].map(alertTurn)).toEqual([400, 32, 3, 1])
})
